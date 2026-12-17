import { cache } from "react";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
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

/** Set by the signIn callback for a Google/Apple sign-in that matched an existing account; read by the jwt callback. */
type OAuthCarrier = { gsrOAuthUser?: { id: string; role: "ADMIN" | "ATHLETE" } };

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  ...(appleLoginEnabled() ? { cookies: APPLE_FORM_POST_COOKIES } : {}),
  callbacks: {
    ...authConfig.callbacks,
    // GD-86 items 5-6: Google/Apple only sign in an existing account, matched by verified e-mail in signIn below.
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
      if (decision.kind !== "signin") return decision.redirectTo;
      (user as OAuthCarrier).gsrOAuthUser = { id: decision.userId, role: decision.role };
      return true;
    },
    async jwt(params) {
      const token = await authConfig.callbacks.jwt(params);
      const mapped = (params.user as OAuthCarrier | undefined)?.gsrOAuthUser;
      if (mapped && isOAuthProvider(params.account?.provider)) {
        // The provider's own subject is not a GSR user id: use the matched account.
        token.sub = mapped.id;
        token.role = mapped.role;
        return token;
      }
      return rejectDeletedUserToken(token, params.trigger, userStillExists);
    },
  },
  providers: [
    Credentials({
      name: "E-mail",
      credentials: {
        email: { label: "E-mail", type: "email" },
        password: { label: "Senha", type: "password" },
      },
      authorize: async (credentials) => {
        const email = String(credentials?.email ?? "")
          .trim()
          .toLowerCase();
        const password = String(credentials?.password ?? "");
        if (!email || !password) return null;
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user) return null;
        const ok = await compare(password, user.passwordHash);
        if (!ok || isUserCurrentlyBanned(user)) return null;
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
    ...oauthProviders(),
  ],
});
