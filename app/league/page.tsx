import type { Metadata } from "next";
import { LeaguePortal } from "@/components/desktop/LeaguePortal";
import { auth } from "@/lib/auth";
import { languageAlternates } from "@/lib/alternates";
import { readFoundingPresenter } from "@/lib/founding-presenter";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "The league", alternates: languageAlternates("/league") };

export default async function LeaguePage() {
  const [locale, session] = await Promise.all([getLocale(), auth().catch(() => null)]);
  return <LeaguePortal locale={locale} presenter={readFoundingPresenter()} signedIn={Boolean(session?.user)} />;
}
