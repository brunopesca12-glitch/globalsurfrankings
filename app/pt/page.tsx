import type { Metadata } from "next";
import { GuestEye } from "@/components/DuelStage";
import { HomeBoard } from "@/components/HomeBoard";
import { languageAlternates } from "@/lib/alternates";
import { auth } from "@/lib/auth";
import { GUEST_DUELS } from "@/lib/calibration";
import { getSeasonRankings, type RankingRow } from "@/lib/data";
import { loadGuestDuels } from "@/lib/feed";
import { copy } from "@/lib/i18n";
import { seasonStatus } from "@/lib/season-status";

export const metadata: Metadata = {
  title: { absolute: "Global Surf Rankings — o ranking mundial semanal do surfe" },
  description: "A GSR é o ranking mundial semanal do surfe por envio de vídeo. A inscrição é gratuita.",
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
    <>
      <HomeBoard locale="pt" signedIn={Boolean(session?.user)} editions={editions} />
      {guest ? <GuestEye duels={guest} locale="pt" /> : null}
      {seasonStatus(new Date(), "pt").open ? null : (
        <p className="mx-auto max-w-5xl px-5 py-8 text-xs text-ink/45">{copy("pt").closedTest}</p>
      )}
    </>
  );
}
