"use client";

import { useEffect, useState } from "react";
import { startRegistration } from "@simplewebauthn/browser";
import { lightButton } from "@/components/light-ui";

function tokenFromHash(): string {
  const hash = window.location.hash.replace(/^#/, "").trim();
  if (!hash) return "";
  return hash.startsWith("token=") ? hash.slice("token=".length).trim() : hash;
}

export function AdminFirstPasskeyEnroll({ locale = "en" }: { locale?: "en" | "pt" }) {
  const pt = locale === "pt";
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function readToken() {
      const value = tokenFromHash();
      if (!value) {
        if (!cancelled) {
          setToken("");
          setReady(true);
        }
        return;
      }
      try {
        const response = await fetch("/api/admin/first-passkey/begin", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ token: value }),
        });
        if (!cancelled) setToken(response.ok ? value : "");
      } catch {
        if (!cancelled) setToken("");
      } finally {
        if (!cancelled) setReady(true);
      }
    }
    void readToken();
    window.addEventListener("hashchange", readToken);
    return () => {
      cancelled = true;
      window.removeEventListener("hashchange", readToken);
    };
  }, []);

  async function enroll() {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      const optionsRes = await fetch("/api/admin/first-passkey/options", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const optionsBody = await optionsRes.json();
      if (!optionsRes.ok) throw new Error(optionsBody.error ?? "Passkey");
      const response = await startRegistration(optionsBody.options);
      const verify = await fetch("/api/admin/first-passkey/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, response }),
      });
      const verified = await verify.json();
      if (!verify.ok) throw new Error(verified.error ?? "Passkey");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Passkey");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <p className="text-sm text-ink/70">{pt ? "Carregando…" : "Loading…"}</p>;
  if (!token) {
    return (
      <div>
        <h1 className="font-serif text-5xl">{pt ? "Não encontrado" : "Not found"}</h1>
      </div>
    );
  }
  if (done) {
    return (
      <div>
        <h1 className="font-serif text-[40px] leading-[1.05] md:text-5xl">
          {pt ? "Passkey salva" : "Passkey saved"}
        </h1>
        <p className="mt-3 text-sm leading-relaxed">
          {pt
            ? "A Passkey ficou nesta conta de administração. Entre com Entrar com Passkey. Esta página não abre o desk."
            : "The passkey is on this admin account. Sign in with Sign in with Passkey. This page does not open the desk."}
        </p>
        <p className="mt-6">
          <a className="text-ocean underline" href={pt ? "/pt/sign-in" : "/sign-in"}>
            {pt ? "Entrar" : "Sign in"}
          </a>
        </p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-serif text-[40px] leading-[1.05] md:text-5xl">
        {pt ? "Primeira Passkey" : "First passkey"}
      </h1>
      <p className="mt-3 text-sm leading-relaxed">
        {pt
          ? "Cadastre a primeira Passkey desta conta de administração. Depois entre com Entrar com Passkey."
          : "Enroll the first passkey on this admin account. Then sign in with Sign in with Passkey."}
      </p>
      <div className="mt-6">
        <button type="button" className={lightButton} disabled={busy} onClick={enroll} data-testid="admin-first-passkey">
          {pt ? "Criar Passkey" : "Create passkey"}
        </button>
      </div>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
