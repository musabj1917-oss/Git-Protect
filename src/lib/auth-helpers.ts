import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";

export const getServerAuthSession = () => getServerSession(authOptions);

export async function requireUser() {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { user: null, error: "Unauthorized", status: 401 };
  }
  return { user: session.user, error: null, status: 200 };
}

export async function requireOwner() {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return { user: null, error: "Unauthorized", status: 401 };
  }
  if (session.user.role !== "owner" && session.user.email !== process.env.ADMIN_EMAIL) {
    return { user: session.user, error: "Forbidden: owner-only access", status: 403 };
  }
  return { user: session.user, error: null, status: 200 };
}

export function isOwner(user: { role?: string; email?: string } | null | undefined): boolean {
  if (!user) return false;
  if (user.role === "owner") return true;
  if (user.email && process.env.ADMIN_EMAIL && user.email === process.env.ADMIN_EMAIL) return true;
  return false;
}
