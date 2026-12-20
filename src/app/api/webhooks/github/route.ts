import { NextResponse } from "next/server";
import {
  validateGitHubWebhookSignature,
  getGitHubAppAuth,
  getInstallationAccessToken,
  extractOwnerRepo,
} from "@/lib/github";
import { prisma } from "@/lib/prisma";
import { encryptToken } from "@/lib/encryption";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const signature = req.headers.get("x-hub-signature-256") ?? "";
  const deliveryId = req.headers.get("x-github-delivery") ?? "";
  const eventType = req.headers.get("x-github-event") ?? "ping";

  // Idempotency: skip already-processed webhook deliveries
  if (deliveryId) {
    const existing = await prisma.webhookEvent.findUnique({ where: { deliveryId } });
    if (existing?.processed) {
      return NextResponse.json({ status: "already_processed" });
    }
  }

  const rawBody = await req.text();

  // Validate GitHub webhook signature
  if (!validateGitHubWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Record the webhook event (idempotency)
  if (deliveryId) {
    await prisma.webhookEvent.upsert({
      where: { deliveryId },
      update: { event: eventType, processed: false },
      create: { deliveryId, event: eventType, processed: false },
    });
  }

  try {
    switch (eventType) {
      case "ping":
        return NextResponse.json({ msg: "pong" });

      case "installation":
        await handleInstallationEvent(payload);
        break;

      case "installation_repositories":
        await handleInstallationRepositoriesEvent(payload);
        break;

      case "pull_request":
        await handlePullRequestEvent(payload);
        break;

      case "check_run":
        // GitHub check run events (re-requested, etc.)
        break;

      default:
        break;
    }

    if (deliveryId) {
      await prisma.webhookEvent.update({ where: { deliveryId }, data: { processed: true } });
    }

    return NextResponse.json({ status: "accepted" });
  } catch (err) {
    console.error("Webhook handling error:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

async function handleInstallationEvent(payload: any) {
  const { action, installation } = payload;
  if (!installation) return;

  const installationId = installation.id;
  const accountLogin = installation.account.login;

  let accessToken = "";
  let accessTokenExpiresAt: Date | null = null;
  try {
    const token = await getInstallationAccessToken(installationId);
    accessToken = token;
    accessTokenExpiresAt = new Date(Date.now() + 3600 * 1000);
  } catch (err) {
    console.error("Failed to get installation access token:", err);
  }

  if (action === "created" || action === "added") {
    await prisma.githubInstallation.upsert({
      where: { githubInstallationId: installationId },
      update: {
        accessToken: accessToken ? encryptToken(accessToken) : undefined,
        accessTokenExpiresAt,
        isActive: true,
        githubAccountLogin: accountLogin,
        updatedAt: new Date(),
      },
      create: {
        githubInstallationId,
        githubAccountLogin: accountLogin,
        accessToken: accessToken ? encryptToken(accessToken) : "",
        accessTokenExpiresAt,
        isActive: true,
      },
    });
  } else if (action === "deleted" || action === "suspend") {
    await prisma.githubInstallation.update({
      where: { githubInstallationId: installationId },
      data: { isActive: false },
    });
  } else if (action === "unsuspend") {
    await prisma.githubInstallation.update({
      where: { githubInstallationId: installationId },
      data: { isActive: true },
    });
  }
}

async function handleInstallationRepositoriesEvent(payload: any) {
  const installationId = payload.installation.id;
  await prisma.githubInstallation.update({
    where: { githubInstallationId: installationId },
    data: { updatedAt: new Date() },
  });
}

async function handlePullRequestEvent(payload: any) {
  const { action, pull_request, repository, installation } = payload;
  if (!pull_request || !repository || !installation) return;

  const { owner, repo } = extractOwnerRepo(repository.full_name);

  const inst = await prisma.githubInstallation.findUnique({
    where: { githubInstallationId: installation.id },
  });
  if (!inst?.isActive) return;

  const repoRecord = await prisma.githubRepository.findUnique({
    where: { githubRepoId: repository.id },
    include: { protection: { include: { triggers: true } } },
  });
  if (!repoRecord?.protection) return;

  // Determine which trigger matched
  let triggerType: "OPENED" | "READY_FOR_REVIEW" | "SYNCHRONIZE" | "BEFORE_MERGE" | null = null;
  if (action === "opened") triggerType = "OPENED";
  else if (action === "ready_for_review") triggerType = "READY_FOR_REVIEW";
  else if (action === "synchronize") triggerType = "SYNCHRONIZE";

  if (!triggerType) return;

  const trigger = repoRecord.protection.triggers.find((t) => t.type === triggerType && t.isEnabled);
  if (!trigger) return;

  // Upsert PR record
  const pr = await prisma.pullRequest.upsert({
    where: { repositoryId_githubPrNumber: { repositoryId: repoRecord.id, githubPrNumber: pull_request.number } },
    update: {
      title: pull_request.title,
      headSha: pull_request.head.sha,
      baseSha: pull_request.base.sha,
      htmlUrl: pull_request.html_url,
      state: pull_request.state,
      draft: pull_request.draft ?? false,
      readyForReview: pull_request.ready_for_review ?? false,
      updatedAt: new Date(),
    },
    create: {
      githubPrNumber: pull_request.number,
      title: pull_request.title,
      headSha: pull_request.head.sha,
      baseSha: pull_request.base.sha,
      htmlUrl: pull_request.html_url,
      state: pull_request.state,
      draft: pull_request.draft ?? false,
      readyForReview: pull_request.ready_for_review ?? false,
      repositoryId: repoRecord.id,
    },
  });

  // Create review job (idempotent via commit SHA + trigger)
  const idempotencyKey = `${repoRecord.id}:${pr.githubPrNumber}:${triggerType}:${pull_request.head.sha}`;
  const existingJob = await prisma.reviewJob.findFirst({
    where: { prId: pr.id, commitSha: pull_request.head.sha, trigger: triggerType },
    orderBy: { createdAt: "desc" },
  });

  if (existingJob && existingJob.status !== "PENDING" && existingJob.status !== "IN_PROGRESS") {
    return;
  }

  const reviewJob = await prisma.reviewJob.create({
    data: {
      prId: pr.id,
      commitSha: pull_request.head.sha,
      trigger: triggerType,
      status: "PENDING",
      idempotencyKey,
      creditsReserved: 0,
    },
  });

  // Create a pending Check Run
  try {
    const { Octokit } = await import("@octokit/rest");
    const token = await getInstallationAccessToken(installation.id);
    const client = new Octokit({ auth: token });
    const checkRun = await client.rest.checks.create({
      owner,
      repo: repository.name,
      name: "AI Merge Guardian",
      head_sha: pull_request.head.sha,
      status: "in_progress",
      started_at: new Date().toISOString(),
      details_url: `${process.env.NEXTAUTH_URL}/dashboard`,
    });

    await prisma.checkRun.create({
      data: {
        githubCheckRunId: checkRun.data.id,
        repositoryId: repoRecord.id,
        reviewJobId: reviewJob.id,
        commitSha: pull_request.head.sha,
        status: "in_progress",
        conclusion: null,
        name: "AI Merge Guardian",
      },
    });

    await prisma.reviewJob.update({
      where: { id: reviewJob.id },
      data: { status: "IN_PROGRESS", startedAt: new Date() },
    });
  } catch (err) {
    console.error("Failed to create check run:", err);
    await prisma.reviewJob.update({
      where: { id: reviewJob.id },
      data: { status: "FAILED", error: "Failed to create check run", completedAt: new Date() },
    });
  }
}
