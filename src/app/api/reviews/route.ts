import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { user, error, status } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status });

  const { searchParams } = new URL(req.url);
  const tab = searchParams.get("tab") ?? "history";

  const installations = await prisma.githubInstallation.findMany({
    where: { userId: user.id },
  });
  const installationIds = installations.map((i: any) => i.id);

  const repositories = await prisma.githubRepository.findMany({
    where: { installationId: { in: installationIds } },
  });
  const repositoryIds = repositories.map((r: any) => r.id);

  const pullRequests = await prisma.pullRequest.findMany({
    where: { repositoryId: { in: repositoryIds } },
  });
  const prIds = pullRequests.map((p: any) => p.id);

  const reviewJobs = await prisma.reviewJob.findMany({
    where: { prId: { in: prIds } },
    include: {
      pullRequest: { include: { repository: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  let reviews: any[] = reviewJobs.map((j: any) => ({
    id: j.id,
    repository: j.pullRequest.repository,
    pullRequest: j.pullRequest,
    commitSha: j.commitSha,
    reviewResult: j.status,
    highRiskFound: false,
    creditsUsed: j.creditsReserved,
    createdAt: j.createdAt,
  }));

  // Enrich with review result details
  const results = await prisma.reviewResultDetail.findMany({
    where: { reviewJobId: { in: reviewJobs.map((j: any) => j.id) } },
    include: { findings: true },
  });
  const resultMap = new Map<string, any>(results.map((r: any) => [r.reviewJobId, r]));
  reviews = reviews.map((r: any) => {
    const res: any = resultMap.get(r.id);
    if (res) {
      r.highRiskFound = res.highRiskFound;
      r.creditsUsed = res.creditsUsed;
    }
    return r;
  });

  if (tab === "problems") {
    const allFindings = await prisma.reviewFinding.findMany({
      where: { resultId: { in: results.map((r: any) => r.id) }, isHighRisk: true },
      include: { result: { include: { reviewJob: { include: { pullRequest: { include: { repository: true } } } } } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json({ reviews: allFindings.map((f: any) => ({
      id: f.id,
      repository: f.result.reviewJob.pullRequest.repository,
      pullRequest: f.result.reviewJob.pullRequest,
      commitSha: f.result.reviewJob.commitSha,
      reviewResult: "FAIL",
      highRiskFound: true,
      creditsUsed: f.result.creditsUsed,
      createdAt: f.createdAt,
      finding: {
        title: f.title,
        severity: f.severity,
        filePath: f.filePath,
        lineStart: f.lineStart,
        simpleExplanation: f.simpleExplanation,
        technicalExplanation: f.technicalExplanation,
        whyMatters: f.whyMatters,
        suggestedCorrection: f.suggestedCorrection,
        confidence: f.confidence,
        isHighRisk: f.isHighRisk,
      },
    })) });
  }

  return NextResponse.json({ reviews });
}
