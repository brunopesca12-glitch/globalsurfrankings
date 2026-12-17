import type { Metadata } from "next";
import { LeagueIndex } from "@/components/desktop/LeagueIndex";
import { languageAlternates } from "@/lib/alternates";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "The league", alternates: languageAlternates("/league") };

export default async function LeaguePage() {
  return <LeagueIndex locale={await getLocale()} />;
}
