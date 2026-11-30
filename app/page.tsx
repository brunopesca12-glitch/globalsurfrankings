import type { Metadata } from "next";
import { GuestEye } from "@/components/DuelStage";
import { HomeExplainer } from "@/components/HomeExplainer";
import { auth } from "@/lib/auth";
import { GUEST_DUELS } from "@/lib/calibration";
import { loadGuestDuels } from "@/lib/feed";
import { languageAlternates } from "@/lib/alternates";
import { WHAT_IS_GSR } from "@/lib/home-copy";

export const metadata: Metadata = {
  title: { absolute: "Global Surf Rankings — the weekly global surf ranking" },
  description: WHAT_IS_GSR.title,
  alternates: languageAlternates("/"),
};

export default async function HomePage() {
  const session = await auth().catch(() => null);
  const guest = session?.user ? null : await loadGuestDuels(GUEST_DUELS).catch(() => []);

  return (
    <>
      <HomeExplainer signedIn={Boolean(session?.user)} />
      {guest ? (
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
    </>
  );
}
