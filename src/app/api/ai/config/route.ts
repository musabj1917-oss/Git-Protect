import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { encryptToken } from "@/lib/encryption";

export const dynamic = "force-dynamic";

// GET current AI provider config (admin)
export async function GET() {
  const { user, error, status } = await requireOwner();
  if (error || !user) return NextResponse.json({ error }, { status });

  const config = await prisma.aIProviderConfig.findFirst({ where: { isActive: true } });
  return NextResponse.json({
    config: config
      ? {
          id: config.id,
          provider: config.provider,
          endpoint: config.endpoint,
          model: config.model,
          isActive: config.isActive,
          reviewBehavior: config.reviewBehavior,
          maxReviewsPerDay: config.maxReviewsPerDay,
          hasApiKey: !!config.apiKeyEncrypted,
        }
      : null,
  });
}

// POST create/update AI provider config (admin)
export async function POST(req: Request) {
  const { user, error, status } = await requireOwner();
  if (error || !user) return NextResponse.json({ error }, { status });

  const { provider, endpoint, apiKey, model, reviewBehavior, maxReviewsPerDay } = await req.json();

  const existing = await prisma.aIProviderConfig.findFirst({ where: { isActive: true } });

  const data: any = {
    provider: provider || "CUSTOM",
    endpoint: endpoint || null,
    model: model || null,
    reviewBehavior: reviewBehavior || null,
    maxReviewsPerDay: maxReviewsPerDay ? Number(maxReviewsPerDay) : null,
    updatedBy: user.id,
  };

  if (apiKey) {
    data.apiKeyEncrypted = encryptToken(apiKey);
  }

  let config;
  if (existing) {
    // Deactivate existing
    await prisma.aIProviderConfig.update({ where: { id: existing.id }, data: { isActive: false } });
    config = await prisma.aIProviderConfig.create({ data });
  } else {
    config = await prisma.aIProviderConfig.create({ data });
  }

  await prisma.adminAuditLog.create({
    data: {
      actorId: user.id,
      action: "ai_config_change",
      target: config.id,
      details: JSON.stringify({ provider, endpoint, model, reviewBehavior }),
    },
  });

  return NextResponse.json({
    success: true,
    config: {
      id: config.id,
      provider: config.provider,
      endpoint: config.endpoint,
      model: config.model,
      hasApiKey: !!config.apiKeyEncrypted,
    },
  });
}
