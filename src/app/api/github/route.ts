import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { decryptToken } from "@/lib/encryption";
import { Octokit } from "@octokit/rest";

export const dynamic = "force-dynamic";

// Link a user's GitHub OAuth token to an installation (connect GitHub authorization)
export async function POST(req: Request) {
  const { user, error, status } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status });

  const { installationId } = await req.json();
  if (!installationId) {
    return NextResponse.json({ error: "installationId required" }, { status: 400 });
  }

  const installation = await prisma.githubInstallation.findUnique({
    where: { githubInstallationId: Number(installationId) },
  });
  if (!installation) {
    return NextResponse.json({ error: "Installation not found" }, { status: 404 });
  }

  // Find the user's GitHub OAuth account
  const account = await prisma.account.findFirst({
    where: { userId: user.id, provider: "github" },
  });
  if (!account) {
    return NextResponse.json({ error: "GitHub account not connected" }, { status: 400 });
  }

  const token = decryptToken(account.access_token);
  if (!token) {
    return NextResponse.json({ error: "Unable to decrypt GitHub token" }, { status: 400 });
  }

  const octokit = new Octokit({ auth: token });

  // Verify the user has access to this installation
  try {
    await octokit.rest.apps.getInstallation({ installation_id: Number(installationId) });
  } catch {
    return NextResponse.json({ error: "No access to this installation" }, { status: 403 });
  }

  await prisma.githubInstallation.update({
    where: { githubInstallationId: Number(installationId) },
    data: { userId: user.id },
  });

  return NextResponse.json({ success: true });
}

// List connected repositories for the user
export async function GET(req: Request) {
  const { user, error, status } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status });

  const installations = await prisma.githubInstallation.findMany({
    where: { userId: user.id, isActive: true },
    include: {
      repositories: { include: { protection: { include: { triggers: true } } } },
    },
  });

  const repos = installations.flatMap((i: any) =>
    i.repositories.map((r: any) => ({
      id: r.id,
      githubRepoId: r.githubRepoId,
      fullName: r.fullName,
      owner: r.owner,
      name: r.name,
      htmlUrl: r.htmlUrl,
      defaultBranch: r.defaultBranch,
      isConnected: r.isConnected,
      isProtected: r.isProtected,
      aiApprovalEnabled: r.aiApprovalEnabled,
      installationId: i.githubInstallationId,
      accountLogin: i.githubAccountLogin,
      protection: r.protection
        ? {
            requiredCheckEnabled: r.protection.requiredCheckEnabled,
            severityThreshold: r.protection.severityThreshold,
            reviewRetentionDays: r.protection.reviewRetentionDays,
            triggers: r.protection.triggers,
          }
        : null,
    }))
  );

  return NextResponse.json({ repositories: repos });
}
