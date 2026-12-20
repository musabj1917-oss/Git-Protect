import { NextResponse } from "next/server";
import { requireUser, requireOwner } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// GET credit balance for the current user
export async function GET(req: Request) {
  const { user, error, status } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status });

  const creditAccount = await prisma.creditAccount.findUnique({
    where: { userId: user.id },
  });

  const transactions = await prisma.creditTransaction.findMany({
    where: { creditAccountId: creditAccount?.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return NextResponse.json({
    balance: creditAccount?.balance ?? 0,
    transactions,
  });
}

// POST adjust credits (admin only)
export async function POST(req: Request) {
  const { user, error, status } = await requireOwner();
  if (error || !user) return NextResponse.json({ error }, { status });

  const { targetUserId, amount, type, reason, reference } = await req.json();
  if (!targetUserId || !amount || !type || !reason) {
    return NextResponse.json({ error: "targetUserId, amount, type, reason required" }, { status: 400 });
  }

  const adminId = user.id;

  const creditAccount = await prisma.creditAccount.upsert({
    where: { userId: targetUserId },
    update: {},
    create: { userId: targetUserId, balance: 0 },
  });

  const multiplier = type === "CONSUME" ? -1 : type === "REFUND" || type === "ADJUST" ? 1 : 1;
  const delta = type === "CONSUME" ? -Math.abs(amount) : Math.abs(amount);

  await prisma.$transaction([
    prisma.creditTransaction.create({
      data: {
        creditAccountId: creditAccount.id,
        type: type as any,
        amount: delta,
        reference,
        status: "COMPLETED",
      },
    }),
    prisma.creditAccount.update({
      where: { id: creditAccount.id },
      data: { balance: { increment: delta } },
    }),
    prisma.adminAuditLog.create({
      data: {
        actorId: adminId,
        action: "credit_adjust",
        target: targetUserId,
        details: JSON.stringify({ amount: delta, type, reason, reference }),
      },
    }),
  ]);

  return NextResponse.json({ success: true });
}
