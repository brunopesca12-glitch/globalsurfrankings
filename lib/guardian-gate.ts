import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { guardiansOpen, readMinimumAge } from "@/lib/min-age";

/** 404 before any sign-in redirect. The pages stay in the tree for a floor of 13. */
export function refuseClosedGuardian(): void {
  if (!guardiansOpen(readMinimumAge())) notFound();
}

const CLOSED_TITLE = { en: "Off the board", pt: "Fora do quadro" } as const;

/** At 18 the document title is the 404 title. At 13 it is the guardian page title. */
export function guardianPageMetadata(input: {
  locale: keyof typeof CLOSED_TITLE;
  title: string;
  referrer?: Metadata["referrer"];
}): Metadata {
  const closed = !guardiansOpen(readMinimumAge());
  return {
    title: closed ? CLOSED_TITLE[input.locale] : input.title,
    robots: { index: false, follow: false },
    ...(input.referrer ? { referrer: input.referrer } : {}),
  };
}
