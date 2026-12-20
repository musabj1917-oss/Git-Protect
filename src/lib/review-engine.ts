import { prisma } from "@/lib/prisma";
import {
  getProviderAdapter,
  ReviewOutput,
  ReviewFindingInput,
} from "@/lib/ai-provider";
import {
  getUserOctokit,
  getInstallationAccessToken,
  addReviewComment,
  updateCheckRun,
  getPullRequestFiles,
  getPullRequestDiff,
  extractOwnerRepo,
} from "@/lib/github";
import { Octokit } from "@octokit/rest";

export interface ReviewContext {
  reviewJobId: string;
  repositoryId: string;
  commitSha: string;
  providerName: string;
  model?: string;
  creditCost: number;
}

export async function runReview(context: ReviewContext): Promise<void> {
  const job = await prisma.reviewJob.findUnique({
    where: { id: context.reviewJobId },
    include: {
      pullRequest: { include: { repository: { include: { installation: true, protection: true } } } },
    },
  });

  if (!job) throw new Error("Review job not found");
  if (job.status === "COMPLETED" || job.status === "FAILED") return; // idempotency

  const { pullRequest } = job;
  const { repository, installation } = pullRequest.repository;
  const { owner, repo } = extractOwnerRepo(repository.fullName);

  // Get credit cost from config or default
  const creditCost = context.creditCost || 10;

  // Check user has enough credits
  const installationUser = await prisma.user.findFirst({
    where: { githubInstallations: { some: { id: installation.id } } },
    include: { creditAccount: true },
  });
  if (!installationUser || !installationUser.creditAccount) {
    throw new Error("No credit account found for installation user");
  }
  const creditAccount = installationUser.creditAccount;
  if (creditAccount.balance < creditCost) {
    await failJob(job.id, "Insufficient credits to start review");
    throw new Error("Insufficient credits");
  }

  // Reserve credits (pending transaction)
  await prisma.creditTransaction.create({
    data: {
      creditAccountId: creditAccount.id,
      type: "CONSUME",
      amount: -creditCost,
      reference: `review:${job.id}`,
      reviewId: job.id,
      status: "PENDING",
    },
  });

  // Get GitHub client (user token preferred, fallback to installation token)
  let octokit: Octokit | null = null;
  const userToken = installation.userId
    ? (await prisma.account.findFirst({
        where: { userId: installation.userId, provider: "github" },
      }))?.access_token
    : null;
  if (userToken) {
    const { decryptToken } = await import("@/lib/encryption");
    const token = decryptToken(userToken);
    if (token) octokit = new Octokit({ auth: token });
  }
  if (!octokit) {
    const token = await getInstallationAccessToken(installation.githubInstallationId);
    octokit = new Octokit({ auth: token });
  }

  // Fetch PR files and diff
  const [files, diff] = await Promise.all([
    getPullRequestFiles({ octokit, owner, repo, prNumber: pullRequest.githubPrNumber }),
    getPullRequestDiff({ octokit, owner, repo, prNumber: pullRequest.githubPrNumber }),
  ]);

  // Get AI provider config
  const aiConfig = await prisma.aIProviderConfig.findFirst({ where: { isActive: true } });
  const providerName = context.providerName || (aiConfig?.provider ?? "custom");
  const model = context.model || aiConfig?.model || undefined;
  const endpoint = aiConfig?.endpoint ?? undefined;
  const apiKeyEncrypted = aiConfig?.apiKeyEncrypted;
  let apiKey: string | undefined;
  if (apiKeyEncrypted) {
    const { decryptToken } = await import("@/lib/encryption");
    apiKey = decryptToken(apiKeyEncrypted) ?? undefined;
  }

  const adapter = getProviderAdapter(providerName);

  let reviewOutput: ReviewOutput;
  try {
    reviewOutput = await adapter.reviewPullRequest({
      diff,
      files,
      repoContext: { owner, repo, defaultBranch: repository.defaultBranch ?? undefined },
      pr: {
        number: pullRequest.githubPrNumber,
        title: pullRequest.title,
        body: "",
      },
      config: { endpoint, apiKey, model, reviewBehavior: aiConfig?.reviewBehavior ?? undefined },
    });
  } catch (err) {
    console.error("AI review failed:", err);
    await failJob(job.id, err instanceof Error ? err.message : "AI review failed");
    await releaseCredits(creditAccount.id, creditCost, `review:${job.id}`);
    throw err;
  }

  // Save review result and findings
  const result = await prisma.reviewResultDetail.create({
    data: {
      reviewJobId: job.id,
      overallResult: reviewOutput.overallResult,
      summary: reviewOutput.summary,
      highRiskFound: reviewOutput.highRiskFound,
      provider: providerName,
      model: model ?? "unknown",
      creditsUsed: creditCost,
      findings: {
        create: reviewOutput.findings.map((f) => ({
          title: f.title,
          severity: f.severity,
          filePath: f.filePath ?? null,
          lineStart: f.lineStart ?? null,
          lineEnd: f.lineEnd ?? null,
          simpleExplanation: f.simpleExplanation,
          technicalExplanation: f.technicalExplanation,
          whyMatters: f.whyMatters,
          suggestedCorrection: f.suggestedCorrection,
          confidence: f.confidence,
          isHighRisk: f.isHighRisk,
          isDuplicate: false,
        })),
      },
    },
    include: { findings: true },
  });

  // Post review comments to GitHub
  await postReviewComments({ octokit, owner, repo, prNumber: pullRequest.githubPrNumber, commitSha: job.commitSha, result });

  // Update check run: high-risk found => failure, else success
  const checkRun = await prisma.checkRun.findFirst({
    where: { reviewJobId: job.id },
    orderBy: { createdAt: "desc" },
  });

  const hasHighRisk = reviewOutput.highRiskFound || result.findings.some((f: any) => f.isHighRisk);
  const conclusion = hasHighRisk ? "failure" : "success";

  if (checkRun?.githubCheckRunId) {
    try {
      await updateCheckRun({
        octokit,
        owner,
        repo,
        checkRunId: checkRun.githubCheckRunId,
        status: "completed",
        conclusion,
        output: {
          title: "Git Protect Review",
          summary: reviewOutput.summary,
          text: `High-risk findings: ${result.findings.filter((f: any) => f.isHighRisk).length}\nTotal findings: ${result.findings.length}`,
        },
      });
    } catch (err) {
      console.error("Failed to update check run:", err);
    }
  }

  // Complete the job and charge credits
  await prisma.reviewJob.update({
    where: { id: job.id },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
      error: null,
    },
  });

  // Finalize the credit transaction (move from PENDING to COMPLETED)
  await prisma.creditTransaction.updateMany({
    where: { creditAccountId: creditAccount.id, reference: `review:${job.id}`, status: "PENDING" },
    data: { status: "COMPLETED" },
  });

  // Deduct from balance
  await prisma.creditAccount.update({
    where: { id: creditAccount.id },
    data: { balance: { decrement: creditCost } },
  });

  // Create notifications
  const userId = installation.userId;
  if (userId) {
    await prisma.notification.create({
      data: {
        userId,
        type: hasHighRisk ? "HIGH_RISK_ISSUE" : "REVIEW_COMPLETED",
        title: `Review completed for PR #${pullRequest.githubPrNumber}`,
        message: reviewOutput.summary.slice(0, 500),
        relatedUrl: `/dashboard/reviews/${job.id}`,
      },
    });
  }
}

async function failJob(jobId: string, error: string) {
  await prisma.reviewJob.update({
    where: { id: jobId },
    data: { status: "FAILED", error, completedAt: new Date() },
  });
}

async function releaseCredits(creditAccountId: string, amount: number, reference: string) {
  await prisma.creditTransaction.updateMany({
    where: { creditAccountId, reference, status: "PENDING" },
    data: { status: "REVERSED" },
  });
}

async function postReviewComments({
  octokit,
  owner,
  repo,
  prNumber,
  commitSha,
  result,
}: {
  octokit: Octokit;
  owner: string;
  repo: string;
  prNumber: number;
  commitSha: string;
  result: any;
}) {
  const highRiskFindings = result.findings.filter((f: any) => f.isHighRisk);
  const otherFindings = result.findings.filter((f: any) => !f.isHighRisk);

  let body = `## 🛡️ Git Protect Review\n\n${result.summary}\n\n`;

  if (highRiskFindings.length > 0) {
    body += `### ⚠️ High-Risk Findings (${highRiskFindings.length})\n`;
    for (const f of highRiskFindings) {
      body += `- **${f.severity}** ${f.title}\n  ${f.simpleExplanation}\n`;
      if (f.filePath) body += `  File: ${f.filePath}${f.lineStart ? `:${f.lineStart}` : ""}\n`;
    }
    body += `\nMerge is blocked until high-risk issues are resolved.\n`;
  }

  if (otherFindings.length > 0) {
    body += `### Other Findings (${otherFindings.length})\n`;
    for (const f of otherFindings.slice(0, 10)) {
      body += `- **${f.severity}** ${f.title}\n`;
    }
  }

  body += `\n---\n*Review provided by Git Protect. Findings are suggestions only; no code was modified.*`;

  try {
    await addReviewComment({ octokit, owner, repo, prNumber, body, commitSha, path: "" });
  } catch (err) {
    console.error("Failed to post review comment:", err);
  }
}
