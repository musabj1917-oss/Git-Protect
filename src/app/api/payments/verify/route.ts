import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Verify a Telebirr payment via the Telebro Verifier and grant credits on success.
// NEVER trust browser-submitted success; verification is server-side only.
export async function POST(req: Request) {
  const { user, error, status } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status });

  const { purchaseId, code, amount } = await req.json();
  if (!purchaseId || !code) {
    return NextResponse.json({ error: "purchaseId and code required" }, { status: 400 });
  }

  const purchase = await prisma.purchase.findUnique({
    where: { id: purchaseId },
    include: { package: true, paymentAttempts: true },
  });
  if (!purchase) {
    return NextResponse.json({ error: "Purchase not found" }, { status: 404 });
  }
  if (purchase.userId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (purchase.status === "COMPLETED") {
    return NextResponse.json({ error: "Purchase already completed" }, { status: 400 });
  }

  const verifierUrl = process.env.TELEBRO_VERIFIER_URL;
  if (!verifierUrl) {
    return NextResponse.json(
      { error: "Telebro Verifier not configured (TELEBRO_VERIFIER_URL)" },
      { status: 500 }
    );
  }

  const expectedAmount = amount ?? purchase.pricePaid / 100; // amount in birr

  // Record verification attempt (idempotency + replay protection)
  const attempt = await prisma.paymentVerificationAttempt.create({
    data: {
      purchaseId,
      code,
      amount: Math.round(expectedAmount),
      verified: false,
    },
  });

  // Prevent duplicate credit grant: check if a verified attempt already exists for this purchase
  const existingVerified = purchase.paymentAttempts.find((a: any) => a.verified);
  if (existingVerified) {
    return NextResponse.json({ error: "Payment already verified for this purchase" }, { status: 400 });
  }

  // Call Telebro Verifier server-side (never from the browser)
  let verified = false;
  let rawResponse: string | null = null;
  let details: any = null;

  try {
    const url = new URL(`${verifierUrl.replace(/\/$/, "")}/api/verify`);
    url.searchParams.set("code", code);
    if (expectedAmount) url.searchParams.set("amount", String(expectedAmount));

    const res = await fetch(url.toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(30000),
    });

    rawResponse = await res.text();
    if (res.ok) {
      try {
        const body = JSON.parse(rawResponse);
        verified = body.verified === true;
        details = body.details ?? body;
      } catch {
        verified = false;
      }
    }
  } catch (err) {
    console.error("Telebro Verifier request failed:", err);
  }

  // Update attempt with result
  await prisma.paymentVerificationAttempt.update({
    where: { id: attempt.id },
    data: { verified, response: rawResponse ?? null },
  });

  if (!verified) {
    return NextResponse.json(
      { error: "Payment verification failed", details },
      { status: 400 }
    );
  }

  // Grant credits only after genuine verification, in a transaction to prevent double-grant
  const result = await prisma.$transaction(async (tx: any) => {
    // Re-check within transaction (prevent concurrent double-grant)
    const fresh = await tx.purchase.findUnique({ where: { id: purchaseId } });
    if (fresh?.status === "COMPLETED") {
      return { granted: false, reason: "already_completed" };
    }

    const txAttempt = await tx.paymentVerificationAttempt.findUnique({ where: { id: attempt.id } });
    if (!txAttempt?.verified) {
      return { granted: false, reason: "not_verified" };
    }

    // Mark purchase completed
    await tx.purchase.update({
      where: { id: purchaseId },
      data: { status: "COMPLETED", verifiedAt: new Date() },
    });

    // Credit account
    const creditAccount = await tx.creditAccount.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id, balance: 0 },
    });

    await tx.creditTransaction.create({
      data: {
        creditAccountId: creditAccount.id,
        type: "PURCHASE",
        amount: purchase.amount,
        reference: `purchase:${purchaseId}`,
        purchaseId,
        status: "COMPLETED",
      },
    });

    await tx.creditAccount.update({
      where: { id: creditAccount.id },
      data: { balance: { increment: purchase.amount } },
    });

    await tx.adminAuditLog.create({
      data: {
        actorId: user.id,
        action: "credit_purchase",
        target: purchaseId,
        details: JSON.stringify({ credits: purchase.amount, code, amount: expectedAmount }),
      },
    });

    return { granted: true, credits: purchase.amount };
  });

  if (!result.granted) {
    return NextResponse.json({ error: result.reason }, { status: 400 });
  }

  // Notification
  await prisma.notification.create({
    data: {
      userId: user.id,
      type: "CREDIT_PURCHASE_SUCCESS",
      title: "Credits purchased",
      message: `${result.credits} credits added to your account`,
      relatedUrl: "/dashboard/credits",
    },
  });

  return NextResponse.json({
    success: true,
    verified: true,
    creditsGranted: result.credits,
    details,
  });
}
