import type { Metadata } from "next";

export const metadata: Metadata = { title: "Purse" };

export const SEASON_ONE_PURSE =
  "Season One: no prize money and no sponsor. The purse starts at zero and only grows (Art. 27).";

export default function PursePage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="font-serif text-4xl leading-snug">{SEASON_ONE_PURSE}</h1>
    </div>
  );
}
