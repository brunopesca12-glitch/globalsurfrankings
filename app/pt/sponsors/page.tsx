import type { Metadata } from "next";
import { PtSponsors } from "@/components/pt/Pages";

export const metadata: Metadata = { title: "Founding Presenter" };

export default function Page() {
  return <PtSponsors />;
}
