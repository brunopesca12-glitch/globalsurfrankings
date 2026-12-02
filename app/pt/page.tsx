import type { Metadata } from "next";
import { GuestEye } from "@/components/DuelStage";
import { HomeBoard } from "@/components/HomeBoard";
import { languageAlternates } from "@/lib/alternates";
import { auth } from "@/lib/auth";
import { GUEST_DUELS } from "@/lib/calibration";
import { getSeasonRankings, type RankingRow } from "@/lib/data";
import { loadGuestDuels } from "@/lib/feed";
import { copy } from "@/lib/i18n";
import { WHAT_IS_GSR_PT } from "@/lib/home-copy";
import { seasonStatus } from "@/lib/season-status";

export const metadata: Metadata = {
  title: { absolute: "Global Surf Rankings — o ranking mundial semanal do surfe" },
  description: `${WHAT_IS_GSR_PT} A inscrição é gratuita.`,
  alternates: languageAlternates("/"),
};

async function rankings(): Promise<Map<string, Map<string, RankingRow>>> {
  try {
    return await getSeasonRankings();
  } catch {
    return new Map();
  }
}

export default async function Page() {
  const session = await auth().catch(() => null);
  const guest = session?.user ? null : await loadGuestDuels(GUEST_DUELS).catch(() => []);
  const editions = await rankings();
  return (
    <div className="pb-[calc(2.75rem+env(safe-area-inset-bottom))] md:pb-0">
      <HomeBoard locale="pt" signedIn={Boolean(session?.user)} editions={editions} />
      {guest && guest.length > 0 ? <GuestEye duels={guest} locale="pt" /> : null}
      {seasonStatus(new Date(), "pt").open ? null : (
        <p className="mx-auto max-w-5xl px-5 py-8 text-base text-ink">{copy("pt").closedTest}</p>
      )}
    </div>
  );
}
