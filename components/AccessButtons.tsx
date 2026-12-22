"use client";

import { useState } from "react";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { lightButton } from "@/components/light-ui";

export function PasskeyButtons({
  locale = "en",
  mode = "both",
  afterRegister = "/first-access",
}: {
  locale?: "en" | "pt";
  mode?: "both" | "signin" | "register";
  afterRegister?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pt = locale === "pt";

  async function signInPasskey() {
    setBusy(true);
    setError(null);
    try {
      const optionsRes = await fetch("/api/passkey/login/options", { method: "POST" });
      const optionsBody = await optionsRes.json();
      if (!optionsRes.ok) throw new Error(optionsBody.error ?? "Passkey");
      const response = await startAuthentication(optionsBody.options);
      const verify = await fetch("/api/passkey/login/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ response }),
      });
      const verified = await verify.json();
      if (!verify.ok) throw new Error(verified.error ?? "Passkey");
      window.location.href = verified.role === "ADMIN" ? "/admin/review" : "/first-access";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Passkey");
    } finally {
      setBusy(false);
    }
  }

  async function registerPasskey() {
    setBusy(true);
    setError(null);
    try {
      const optionsRes = await fetch("/api/passkey/register/options", { method: "POST" });
      const optionsBody = await optionsRes.json();
      if (!optionsRes.ok) throw new Error(optionsBody.error ?? "Passkey");
      const response = await startRegistration(optionsBody.options);
      const verify = await fetch("/api/passkey/register/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ response }),
      });
      const verified = await verify.json();
      if (!verify.ok) throw new Error(verified.error ?? "Passkey");
      window.location.href = afterRegister;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Passkey");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3" data-testid="passkey-buttons">
      {mode !== "register" ? (
        <button type="button" className={lightButton + " w-full"} disabled={busy} onClick={signInPasskey} data-testid="passkey-signin">
          {pt ? "Entrar com Passkey" : "Sign in with Passkey"}
        </button>
      ) : null}
      {mode !== "signin" ? (
        <button type="button" className={lightButton + " w-full"} disabled={busy} onClick={registerPasskey} data-testid="passkey-register">
          {pt ? "Criar conta com Passkey" : "Create account with Passkey"}
        </button>
      ) : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
