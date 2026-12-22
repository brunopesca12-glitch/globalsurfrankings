"use client";

import { signIn } from "next-auth/react";
import { lightButton } from "@/components/light-ui";
import { PasskeyButtons } from "@/components/AccessButtons";

export function SignInPaths({
  locale = "en",
  callbackUrl = "/judge",
  google = true,
  apple = true,
}: {
  locale?: "en" | "pt";
  callbackUrl?: string;
  google?: boolean;
  apple?: boolean;
}) {
  const pt = locale === "pt";
  return (
    <div className="mt-4 space-y-3" data-testid="signin-paths">
      {google ? (
        <button type="button" className={lightButton + " w-full"} data-testid="oauth-google" onClick={() => signIn("google", { callbackUrl })}>
          {pt ? "Entrar com Google" : "Sign in with Google"}
        </button>
      ) : null}
      {apple ? (
        <button type="button" className={lightButton + " w-full"} data-testid="oauth-apple" onClick={() => signIn("apple", { callbackUrl })}>
          {pt ? "Entrar com Apple" : "Sign in with Apple"}
        </button>
      ) : null}
      <PasskeyButtons locale={locale} mode="signin" />
    </div>
  );
}
