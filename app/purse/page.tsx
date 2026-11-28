import type { Metadata } from "next";
import { SEASON_ONE_PURSE } from "@/lib/prize";

export const metadata: Metadata = { title: "Purse" };

export default function PursePage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="font-serif text-4xl leading-snug">{SEASON_ONE_PURSE}</h1>
    </div>
  );
}
