import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// GET purchases for the current user
export async function GET(req: Request) {
  const { user, error, status } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status });

  const purchases = await prisma.purchase.findMany({
    where: { userId: user.id },
    include: { package: true, paymentAttempts: true },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ purchases });
}

// POST create a pending credit purchase
export async function POST(req: Request) {
  const { user, error, status } = await requireUser();
  if (error || !user) return NextResponse.json({ error }, { status });

  const { packageId } = await req.json();
  if (!packageId) {
    return NextResponse.json({ error: "packageId required" }, { status: 400 });
  }

  const pkg = await prisma.creditPackage.findUnique({ where: { id: packageId } });
  if (!pkg || !pkg.isActive) {
    return NextResponse.json({ error: "Credit package not found or inactive" }, { status: 404 });
  }

  const purchase = await prisma.purchase.create({
    data: {
      userId: user.id,
      packageId: pkg.id,
      amount: pkg.credits,
      pricePaid: pkg.price,
      status: "PENDING",
    },
  });

  return NextResponse.json({ success: true, purchase });
}
