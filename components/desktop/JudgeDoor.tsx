import { OAuthButtons } from "@/components/OAuthButtons";
import type { Locale } from "@/lib/locale-path";

export function JudgeDoor({
  locale,
  intent,
}: {
  locale: Locale;
  minAge?: unknown;
  countries?: unknown;
  intent: boolean;
}) {
  const pt = locale === "pt";
  const callback = `${pt ? "/pt/judge" : "/judge"}${intent ? "?intent=submit" : ""}`;
  return (
    <div className="mx-auto w-full max-w-lg px-4 py-12" data-testid="judge-door">
      <p className="text-xs uppercase tracking-[0.2em] text-[#59636a]">{pt ? "JULGAR NA GSR" : "JUDGE ON GSR"}</p>
      <h1 className="mt-2 font-serif text-4xl">{pt ? "Entre para continuar" : "Sign in to continue"}</h1>
      <p className="mt-3 text-sm text-[#59636a]">
        {pt
          ? "Google, Apple ou Passkey. Não há senha da plataforma."
          : "Google, Apple, or a passkey. There is no platform password."}
      </p>
      <OAuthButtons locale={pt ? "pt" : "en"} callbackUrl={callback} />
    </div>
  );
}
