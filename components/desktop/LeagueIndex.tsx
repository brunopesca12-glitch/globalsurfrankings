import Link from "next/link";
import { PUBLIC_LOG_CARD_EN, PUBLIC_LOG_CARD_PT, type Locale } from "@/lib/desktop-ux";
import { keepPtPath } from "@/lib/locale-path";

const CARDS = [
  { href: "/how-it-works", en: "How it works", pt: "Como funciona", testId: "league-how" },
  { href: "/rules", en: "Rules for surfers", pt: "Regras para surfistas", testId: "league-rules" },
  { href: "/constitution", en: "The Constitution", pt: "A Constituição", testId: "league-constitution" },
  { href: "/audit", en: "Public log", pt: "Log público", testId: "league-log" },
  { href: "/sponsors", en: "Sponsors & the envelope", pt: "Patrocinadores e o envelope", testId: "league-sponsors" },
  { href: "/faq", en: "Questions / About GSR", pt: "Perguntas / Sobre a GSR", testId: "league-questions" },
] as const;

export function LeagueIndex({ locale }: { locale: Locale }) {
  const log = locale === "pt" ? PUBLIC_LOG_CARD_PT : PUBLIC_LOG_CARD_EN;
  return (
    <section className="mx-auto max-w-5xl px-5 py-12" data-testid="league-index">
      <h1 className="font-serif text-5xl">{locale === "pt" ? "A liga" : "The league"}</h1>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {CARDS.map((card) => (
          <Link key={card.href} href={keepPtPath(card.href, locale)} data-testid={card.testId} className="border border-[#d9dde0] p-6 hover:border-[#3f6b00]">
            <h2 className="font-serif text-2xl">{locale === "pt" ? card.pt : card.en}</h2>
            {card.href === "/audit" ? (
              <p className="mt-3 text-sm text-[#59636a]" data-testid="league-public-log">
                {log}
              </p>
            ) : null}
          </Link>
        ))}
      </div>
    </section>
  );
}
