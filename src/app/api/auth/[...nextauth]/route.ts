import NextAuth, { NextAuthOptions, Session } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import GitHubProvider from "next-auth/providers/github";
import { prisma } from "@/lib/prisma";
import { encryptToken } from "@/lib/encryption";

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    // Platform authentication: Google sign-in (separate from GitHub authorization)
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    // GitHub authorization: separate from Google sign-in.
    // Least-privilege scopes for reading repos/PRs and creating check runs.
    GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      authorization: {
        params: {
          scope: "read:user repo read:discussion",
          prompt: "consent",
        },
      },
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
    updateAge: 24 * 60 * 60, // 24 hours
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      if (!user.email) return false;

      // Admin allowlist: restrict admin dashboard access
      if (process.env.ADMIN_EMAIL && user.email === process.env.ADMIN_EMAIL) {
        await prisma.ownerIdentity.upsert({
          where: { email: user.email },
          update: { name: user.name ?? null },
          create: { email: user.email, name: user.name ?? null },
        });
      }

      // Find or create platform user (Google establishes the AI Merge Guardian account)
      let dbUser = await prisma.user.findUnique({ where: { email: user.email } });
      if (!dbUser) {
        dbUser = await prisma.user.create({
          data: {
            email: user.email,
            name: user.name ?? null,
            image: user.image ?? null,
            role: process.env.ADMIN_EMAIL && user.email === process.env.ADMIN_EMAIL ? "owner" : "user",
          },
        });
        await prisma.creditAccount.create({
          data: { userId: dbUser.id, balance: 0 },
        });
      } else {
        await prisma.user.update({
          where: { id: dbUser.id },
          data: { name: user.name ?? dbUser.name, image: user.image ?? dbUser.image },
        });
      }

      // Link GitHub account when GitHub OAuth is used (separate authorization)
      if (account && account.provider === "github" && account.access_token) {
        await prisma.account.upsert({
          where: {
            provider_providerAccountId: {
              provider: "github",
              providerAccountId: account.providerAccountId,
            },
          },
          update: {
            access_token: encryptToken(account.access_token),
            refresh_token: account.refresh_token ?? undefined,
            expires_at: account.expires_at ?? undefined,
            token_type: account.token_type ?? undefined,
            scope: account.scope ?? undefined,
            id_token: account.id_token ?? undefined,
          },
          create: {
            userId: dbUser.id,
            type: account.type,
            provider: "github",
            providerAccountId: account.providerAccountId,
            access_token: encryptToken(account.access_token),
            refresh_token: account.refresh_token ?? undefined,
            expires_at: account.expires_at ?? undefined,
            token_type: account.token_type ?? undefined,
            scope: account.scope ?? undefined,
            id_token: account.id_token ?? undefined,
          },
        });
      }

      return true;
    },
    async jwt({ token, account, user }) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.role = (user as any).role ?? "user";
      }
      if (account) {
        token.provider = account.provider;
        token.providerAccountId = account.providerAccountId;
        if (account.provider === "github" && account.access_token) {
          try {
            token.githubAccessToken = encryptToken(account.access_token);
          } catch {
            token.githubAccessToken = null;
          }
        }
      }
      return token;
    },
    async session({ session, token }) {
      const s = session as Session & { user: Session["user"] & { id?: string; role?: string; githubAccessToken?: string | null } };
      s.user.id = token.id as string;
      s.user.role = token.role as string;
      s.user.githubAccessToken = token.githubAccessToken as string | null;
      return session;
    },
  },
  pages: {
    signIn: "/auth/signin",
    error: "/auth/error",
  },
};

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };
