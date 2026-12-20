import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { runReview } from "@/lib/review-engine";
import { getAIProviderConfig } from "@/lib/ai-config";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { user, error, status } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status });

  const { repositoryId, prNumber, commitSha, trigger = "SYNCHRONIZE" } = await req.json();
  if (!repositoryId || !prNumber || !commitSha) {
    return NextResponse.json({ error: "repositoryId, prNumber, commitSha required" }, { status: 400 });
  }

  const repository = await prisma.githubRepository.findFirst({
    where: { id: repositoryId, installation: { userId: user.id } },
  });
  if (!repository) {
    return NextResponse.json({ error: "Repository not found" }, { status: 404 });
  }

  const pr = await prisma.pullRequest.findFirst({
    where: { repositoryId, githubPrNumber: prNumber },
  });
  if (!pr) {
    return NextResponse.json({ error: "Pull request not found" }, { status: 404 });
  }

  const aiConfig = await getAIProviderConfig();
  if (!aiConfig || !aiConfig.endpoint || !aiConfig.apiKeyEncrypted) {
    return NextResponse.json(
      { error: "AI provider not configured by the owner" },
      { status: 400 }
    );
  }

  const { decryptToken } = await import("@/lib/encryption");
  const apiKey = decryptToken(aiConfig.apiKeyEncrypted);

  const protection = await prisma.repositoryProtection.findUnique({
    where: { repositoryId },
    include: { triggers: true },
  });
  const creditCost = aiConfig.maxReviewsPerDay ? 10 : 10; // default cost; configurable

  const job = await prisma.reviewJob.create({
    data: {
      prId: pr.id,
      commitSha,
      trigger: trigger as any,
      status: "PENDING",
      idempotencyKey: `manual:${repositoryId}:${prNumber}:${commitSha}:${Date.now()}`,
      creditsReserved: creditCost,
    },
  });

  // Run review asynchronously (fire and forget; errors handled inside)
  runReview({
    reviewJobId: job.id,
    repositoryId,
    commitSha,
    providerName: aiConfig.provider,
    model: aiConfig.model ?? undefined,
    creditCost,
  }).catch((err) => {
    console.error("Background review failed:", err);
  });

  return NextResponse.json({ success: true, reviewJobId: job.id });
}
