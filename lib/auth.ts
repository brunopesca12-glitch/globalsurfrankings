import { cache } from "react";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "@/lib/auth.config";
import { prisma } from "@/lib/db";
import { rejectDeletedUserToken } from "@/lib/session-user";
import { localeFromCookieAndLanguage } from "@/lib/locale";
import { APPLE_FORM_POST_COOKIES, appleLoginEnabled, isOAuthProvider, oauthProviders } from "@/lib/oauth-providers";
import { isUserCurrentlyBanned } from "@/lib/ban";
import { decideOAuthSignIn, verifiedOAuthEmail } from "@/lib/oauth-signin";

const userStillExists = cache(async (userId: string) => {
  const row = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  return row !== null;
});

type OAuthCarrier = {
  gsrOAuthUser?: { id: string; role: "ADMIN" | "ATHLETE" };
  gsrPasskeyUser?: { id: string; role: "ADMIN" | "ATHLETE" };
};

async function createOAuthAccount(input: {
  email: string;
  name: string;
  provider: string;
  providerAccountId: string;
}) {
  const created = await prisma.user.create({
    data: {
      email: input.email,
      name: input.name || input.email.split("@")[0] || "Surfer",
      passwordHash: "",
      role: "ATHLETE",
      accountStatus: "ACTIVE",
      identities: {
        create: { provider: input.provider, providerAccountId: input.providerAccountId },
      },
    },
    select: { id: true, role: true },
  });
  return created;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  ...(appleLoginEnabled() ? { cookies: APPLE_FORM_POST_COOKIES } : {}),
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, account, profile }) {
      if (!isOAuthProvider(account?.provider)) return true;
      const email = verifiedOAuthEmail(
        account.provider,
        profile as Record<string, unknown> | undefined,
        user.email,
      );
      const found = email
        ? await prisma.user.findUnique({
            where: { email },
            select: { id: true, role: true, bannedAt: true, bannedUntil: true, accountStatus: true },
          })
        : null;
      const decision = decideOAuthSignIn({
        provider: account.provider,
        email,
        account: found,
        locale: await localeFromCookieAndLanguage(),
      });
      if (decision.kind === "deny") return decision.redirectTo;
      if (decision.kind === "create") {
        const created = await createOAuthAccount({
          email: decision.email,
          name: String(user.name ?? ""),
          provider: account.provider,
          providerAccountId: String(account.providerAccountId ?? decision.email),
        });
        (user as OAuthCarrier).gsrOAuthUser = { id: created.id, role: "ATHLETE" };
        return true;
      }
      if (account.providerAccountId) {
        await prisma.authIdentity.upsert({
          where: {
            provider_providerAccountId: {
              provider: account.provider,
              providerAccountId: String(account.providerAccountId),
            },
          },
          create: {
            userId: decision.userId,
            provider: account.provider,
            providerAccountId: String(account.providerAccountId),
          },
          update: {},
        });
      }
      (user as OAuthCarrier).gsrOAuthUser = { id: decision.userId, role: decision.role };
      return true;
    },
    async jwt(params) {
      const token = await authConfig.callbacks.jwt(params);
      const mapped =
        (params.user as OAuthCarrier | undefined)?.gsrOAuthUser ??
        (params.user as OAuthCarrier | undefined)?.gsrPasskeyUser;
      if (mapped) {
        token.sub = mapped.id;
        token.role = mapped.role;
        if ((params.user as OAuthCarrier | undefined)?.gsrPasskeyUser) token.amr = "passkey";
        return token;
      }
      return rejectDeletedUserToken(token, params.trigger, userStillExists);
    },
    async session(params) {
      const session = await authConfig.callbacks.session(params);
      if (session.user && params.token.amr === "passkey") {
        (session.user as { amr?: string }).amr = "passkey";
      }
      return session;
    },
  },
  providers: [
    Credentials({
      id: "passkey",
      name: "Passkey",
      credentials: {
        userId: { label: "User", type: "text" },
      },
      authorize: async (credentials) => {
        const userId = String(credentials?.userId ?? "");
        if (!userId) return null;
        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { id: true, email: true, name: true, role: true, bannedAt: true, bannedUntil: true },
        });
        if (!user || isUserCurrentlyBanned(user)) return null;
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          gsrPasskeyUser: { id: user.id, role: user.role === "ADMIN" ? "ADMIN" : "ATHLETE" },
        };
      },
    }),
    ...oauthProviders(),
  ],
});
