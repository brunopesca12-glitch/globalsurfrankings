import type { Metadata } from "next";
import { TendersView } from "@/components/TendersView";
import { languageAlternates } from "@/lib/alternates";

export const metadata: Metadata = {
  title: "Tenders — Global Surf Rankings",
  description: "Seats, sub-rankings and minimum bids. Season One has no sponsor.",
  alternates: languageAlternates("/tenders"),
};

export default function TendersPage() {
  return <TendersView locale="en" />;
}
