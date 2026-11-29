import type { Metadata } from "next";
import { GuestEye } from "@/components/DuelStage";
import { PtHome } from "@/components/pt/Pages";
import { languageAlternates } from "@/lib/alternates";
import { auth } from "@/lib/auth";
import { GUEST_DUELS } from "@/lib/calibration";
import { loadGuestDuels } from "@/lib/feed";

export const metadata: Metadata = {
  title: { absolute: "Global Surf Rankings — o ranking mundial semanal do surfe" },
  description: "A GSR é o ranking mundial semanal do surfe por envio de vídeo. A inscrição é gratuita.",
  alternates: languageAlternates("/"),
};

export default async function Page() {
  const session = await auth().catch(() => null);
  const guest = session?.user ? null : await loadGuestDuels(GUEST_DUELS).catch(() => []);
  return (
    <>
      <PtHome signedIn={Boolean(session?.user)} />
      {guest ? <GuestEye duels={guest} locale="pt" /> : null}
    </>
  );
}
