import type { Metadata } from "next";
import { GuestEye } from "@/components/DuelStage";
import { HomeBoard } from "@/components/HomeBoard";
import { auth } from "@/lib/auth";
import { GUEST_DUELS } from "@/lib/calibration";
import { getSeasonRankings, type RankingRow } from "@/lib/data";
import { loadGuestDuels } from "@/lib/feed";
import { languageAlternates } from "@/lib/alternates";
import { WHAT_IS_GSR } from "@/lib/home-copy";
import { copy } from "@/lib/i18n";
import { seasonStatus } from "@/lib/season-status";

export const metadata: Metadata = {
  title: { absolute: "Global Surf Rankings — the weekly global surf ranking" },
  description: WHAT_IS_GSR.title,
  alternates: languageAlternates("/"),
};

async function rankings(): Promise<Map<string, Map<string, RankingRow>>> {
  try {
    return await getSeasonRankings();
  } catch {
    return new Map();
  }
}

export default async function HomePage() {
  const session = await auth().catch(() => null);
  const guest = session?.user ? null : await loadGuestDuels(GUEST_DUELS).catch(() => []);
  const editions = await rankings();

  return (
    <div className="pb-[calc(2.75rem+env(safe-area-inset-bottom))] md:pb-0">
      <HomeBoard locale="en" signedIn={Boolean(session?.user)} editions={editions} />
      {guest && guest.length > 0 ? (
        <section id="duel" className="scroll-mt-24 border-t border-line">
          <div className="mx-auto max-w-3xl px-5 pt-10">
            <h2 className="font-serif text-3xl">Meanwhile, compare two waves.</h2>
            <p className="mt-3 max-w-2xl leading-relaxed text-ink/80">
              Judges compare the waves. You can compare even before you create a profile.
            </p>
          </div>
          <GuestEye duels={guest} locale="en" />
        </section>
      ) : null}
      {seasonStatus(new Date(), "en").open ? null : (
        <p className="mx-auto max-w-5xl px-5 py-8 text-base text-ink">{copy("en").closedTest}</p>
      )}
    </div>
  );
}
