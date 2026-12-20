import { NextResponse } from "next/server";
import { requireUser, requireOwner } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  const { user, error, status } = await requireUser();
  if (error) return NextResponse.json({ error }, { status });

  const { isProtected, aiApprovalEnabled, requiredCheckEnabled } = await req.json();

  const repository = await prisma.githubRepository.findUnique({
    where: { id: params.id },
    include: { installation: true },
  });
  if (!repository) {
    return NextResponse.json({ error: "Repository not found" }, { status: 404 });
  }
  if (repository.installation.userId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const updated = await prisma.githubRepository.update({
    where: { id: params.id },
    data: {
      isProtected: isProtected ?? repository.isProtected,
      aiApprovalEnabled: aiApprovalEnabled ?? repository.aiApprovalEnabled,
    },
  });

  if (requiredCheckEnabled !== undefined) {
    await prisma.repositoryProtection.upsert({
      where: { repositoryId: repository.id },
      update: { requiredCheckEnabled },
      create: { repositoryId: repository.id, requiredCheckEnabled },
    });
  }

  return NextResponse.json({ success: true, repository: updated });
}

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  const { user, error, status } = await requireUser();
  if (error) return NextResponse.json({ error }, { status });

  const repository = await prisma.githubRepository.findUnique({
    where: { id: params.id },
    include: { installation: true },
  });
  if (!repository) {
    return NextResponse.json({ error: "Repository not found" }, { status: 404 });
  }
  if (repository.installation.userId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.githubRepository.update({
    where: { id: params.id },
    data: { isConnected: false },
  });

  return NextResponse.json({ success: true });
}
