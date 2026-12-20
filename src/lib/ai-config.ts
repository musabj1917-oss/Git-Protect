import { prisma } from "@/lib/prisma";

export async function getAIProviderConfig() {
  return prisma.aIProviderConfig.findFirst({ where: { isActive: true } });
}

export async function getOwnerEmail() {
  return process.env.ADMIN_EMAIL;
}
