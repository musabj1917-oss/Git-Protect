import { NextResponse } from "next/server";
import { requireUser, requireOwner } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// GET credit packages (public - for purchase page)
export async function GET() {
  const packages = await prisma.creditPackage.findMany({
    where: { isActive: true },
    orderBy: { credits: "asc" },
  });
  return NextResponse.json({ packages });
}

// POST create a credit package (admin)
export async function POST(req: Request) {
  const { user, error, status } = await requireOwner();
  if (error || !user) return NextResponse.json({ error }, { status });

  const { name, credits, price } = await req.json();
  if (!name || !credits || !price) {
    return NextResponse.json({ error: "name, credits, price required" }, { status: 400 });
  }

  const pkg = await prisma.creditPackage.create({
    data: { name, credits: Number(credits), price: Number(price) },
  });

  await prisma.adminAuditLog.create({
    data: {
      actorId: user.id,
      action: "credit_package_create",
      target: pkg.id,
      details: JSON.stringify({ name, credits, price }),
    },
  });

  return NextResponse.json({ success: true, package: pkg });
}
