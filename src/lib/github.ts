import { createHmac, timingSafeEqual } from "crypto";
import { Octokit } from "@octokit/rest";
import { createAppAuth } from "@octokit/auth-app";
import { prisma } from "@/lib/prisma";
import { decryptToken, encryptToken } from "@/lib/encryption";

const GITHUB_APP_ID = process.env.GITHUB_APP_ID;
const GITHUB_CLIENT_ID = process.env.GITHUB_APP_CLIENT_ID || process.env.GITHUB_CLIENT_ID;
const GITHUB_CLIENT_SECRET = process.env.GITHUB_APP_CLIENT_SECRET || process.env.GITHUB_CLIENT_SECRET;
const GITHUB_PRIVATE_KEY = process.env.GITHUB_APP_PRIVATE_KEY;
const GITHUB_WEBHOOK_SECRET = process.env.GITHUB_WEBHOOK_SECRET;

export interface GitHubWebhookPayload {
  action: string;
  installation?: { id: number; account: { login: string } };
  repository?: { id: number; full_name: string; owner: { login: string }; name: string; html_url: string; default_branch: string };
  pull_request?: {
    number: number;
    title: string;
    head: { sha: string };
    base: { sha: string };
    html_url: string;
    state: string;
    draft: boolean;
    ready_for_review?: boolean;
  };
  sender?: { login: string };
}

export function validateGitHubWebhookSignature(payload: string, signature: string): boolean {
  if (!GITHUB_WEBHOOK_SECRET) return false;
  const hmac = createHmac("sha256", GITHUB_WEBHOOK_SECRET);
  const digest = "sha256=" + hmac.update(payload).digest("hex");
  if (!signature || typeof signature !== "string") return false;
  const sigBuffer = Buffer.from(signature, "utf8");
  const digestBuffer = Buffer.from(digest, "utf8");
  if (sigBuffer.length !== digestBuffer.length) return false;
  return timingSafeEqual(sigBuffer, digestBuffer);
}

export function getGitHubAppAuth() {
  if (!GITHUB_APP_ID || !GITHUB_PRIVATE_KEY) {
    throw new Error("GitHub App ID and Private Key are required for App installation flow");
  }
  return createAppAuth({
    appId: GITHUB_APP_ID,
    privateKey: GITHUB_PRIVATE_KEY.replace(/\\n/g, "\n"),
    clientId: GITHUB_CLIENT_ID,
    clientSecret: GITHUB_CLIENT_SECRET,
  });
}

export function getInstallationOctokit(installationId: number): Octokit {
  return new Octokit({
    authStrategy: createAppAuth as any,
    auth: {
      appId: GITHUB_APP_ID,
      privateKey: GITHUB_PRIVATE_KEY!.replace(/\\n/g, "\n"),
      clientId: GITHUB_CLIENT_ID,
      clientSecret: GITHUB_CLIENT_SECRET,
      installationId,
    },
  });
}

export function getUserOctokit(accessTokenEncrypted: string | null): Octokit | null {
  if (!accessTokenEncrypted) return null;
  const token = decryptToken(accessTokenEncrypted);
  if (!token) return null;
  return new Octokit({ auth: token });
}

export async function storeGitHubInstallation({
  installationId,
  accountLogin,
  userId,
  accessToken,
  accessTokenExpiresAt,
}: {
  installationId: number;
  accountLogin?: string;
  userId?: string;
  accessToken: string;
  accessTokenExpiresAt?: Date;
}) {
  return prisma.githubInstallation.upsert({
    where: { githubInstallationId: installationId },
    update: {
      accessToken: encryptToken(accessToken),
      accessTokenExpiresAt,
      isActive: true,
      githubAccountLogin: accountLogin ?? null,
      userId,
      updatedAt: new Date(),
    },
    create: {
      githubInstallationId: installationId,
      githubAccountLogin: accountLogin ?? null,
      accessToken: encryptToken(accessToken),
      accessTokenExpiresAt,
      userId,
      isActive: true,
    },
  });
}


export async function connectRepository({
  installationId,
  repo,
  userId,
}: {
  installationId: number;
  repo: { id: number; full_name: string; owner: { login: string }; name: string; html_url: string; default_branch?: string };
  userId: string;
}) {
  const installation = await prisma.githubInstallation.findUnique({
    where: { githubInstallationId: installationId },
  });
  if (!installation) throw new Error("GitHub installation not found");

  const repository = await prisma.githubRepository.upsert({
    where: { githubRepoId: repo.id },
    update: {
      fullName: repo.full_name,
      owner: repo.owner.login,
      name: repo.name,
      htmlUrl: repo.html_url,
      defaultBranch: repo.default_branch ?? null,
      isConnected: true,
      installationId: installation.id,
    },
    create: {
      githubRepoId: repo.id,
      fullName: repo.full_name,
      owner: repo.owner.login,
      name: repo.name,
      htmlUrl: repo.html_url,
      defaultBranch: repo.default_branch ?? null,
      isConnected: true,
      installationId: installation.id,
    },
  });

  await prisma.repositoryProtection.upsert({
    where: { repositoryId: repository.id },
    update: {},
    create: {
      repositoryId: repository.id,
    },
  });

  // Create default review triggers
  await prisma.reviewTrigger.createMany({
    data: [
      { protectionId: repository.id, type: "OPENED", isEnabled: true },
      { protectionId: repository.id, type: "READY_FOR_REVIEW", isEnabled: true },
      { protectionId: repository.id, type: "SYNCHRONIZE", isEnabled: true },
      { protectionId: repository.id, type: "BEFORE_MERGE", isEnabled: false },
    ],
    skipDuplicates: true,
  });

  return repository;
}

export async function listUserRepositories(userId: string) {
  const installations = await prisma.githubInstallation.findMany({
    where: { userId, isActive: true },
    include: { repositories: { include: { protection: true } } },
  });
  return installations.flatMap((i: any) => i.repositories);
}

export async function getInstallationAccessToken(installationId: number): Promise<string> {
  const auth = getGitHubAppAuth();
  const access = await auth({ type: "installation", installationId });
  return access.token;
}

export async function createCheckRun({
  octokit,
  owner,
  repo,
  commitSha,
}: {
  octokit: Octokit;
  owner: string;
  repo: string;
  commitSha: string;
}) {
  return octokit.rest.checks.create({
    owner,
    repo,
    name: "Git Protect",
    head_sha: commitSha,
    status: "in_progress",
    started_at: new Date().toISOString(),
    details_url: `${process.env.NEXTAUTH_URL}/dashboard`,
  });
}

export async function updateCheckRun({
  octokit,
  owner,
  repo,
  checkRunId,
  status,
  conclusion,
  output,
}: {
  octokit: Octokit;
  owner: string;
  repo: string;
  checkRunId: number;
  status?: "queued" | "in_progress" | "completed";
  conclusion?: "success" | "failure" | "neutral" | "cancelled" | "timed_out" | "action_required";
  output?: { title: string; summary: string; text?: string };
}) {
  return octokit.rest.checks.update({
    owner,
    repo,
    check_run_id: checkRunId,
    status,
    conclusion,
    completed_at: status === "completed" ? new Date().toISOString() : undefined,
    output,
  });
}

export async function addReviewComment({
  octokit,
  owner,
  repo,
  prNumber,
  body,
  commitSha,
  path,
}: {
  octokit: Octokit;
  owner: string;
  repo: string;
  prNumber: number;
  body: string;
  commitSha: string;
  path: string;
}) {
  return octokit.rest.pulls.createReviewComment({
    owner,
    repo,
    pull_number: prNumber,
    body,
    path: path,
    commit_id: commitSha,
  });
}

export async function getPullRequestFiles({
  octokit,
  owner,
  repo,
  prNumber,
}: {
  octokit: Octokit;
  owner: string;
  repo: string;
  prNumber: number;
}) {
  const files: any[] = [];
  let page = 1;
  while (true) {
    const res = await octokit.rest.pulls.listFiles({
      owner,
      repo,
      pull_number: prNumber,
      per_page: 100,
      page,
    });
    files.push(...res.data);
    if (res.data.length < 100) break;
    page++;
  }
  return files;
}

export async function getPullRequestDiff({
  octokit,
  owner,
  repo,
  prNumber,
}: {
  octokit: Octokit;
  owner: string;
  repo: string;
  prNumber: number;
}) {
  const res = await octokit.rest.pulls.get({
    owner,
    repo,
    pull_number: prNumber,
    mediaType: { format: "diff" },
  });
  return res.data as unknown as string;
}

export function extractOwnerRepo(fullName: string): { owner: string; repo: string } {
  const [owner, repo] = fullName.split("/");
  return { owner, repo: repo ?? "" };
}
