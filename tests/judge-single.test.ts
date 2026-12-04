import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { JudgeFeed } from "@/components/DuelStage";
import { copy } from "@/lib/i18n";
import type { FeedCard } from "@/lib/feed";
import type { Locale } from "@/lib/locale-path";

vi.mock("@/app/actions/feed", () => ({
  answerGuestDuel: async () => null,
  setVoteConfidence: async () => false,
  voteCalibration: async () => ({ ok: false }),
  voteLive: async () => ({ ok: false }),
  voteSeat: async () => ({ ok: false }),
}));

vi.mock("@/app/actions/review", () => ({
  flagPublished: async () => ({ error: null, sent: false }),
}));

vi.mock("next-auth/react", () => ({
  signOut: async () => undefined,
}));

vi.mock("next/link", () => ({
  default: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) =>
    createElement("a", { href, className }, children),
}));

const seat: FeedCard = { kind: "seat", ballotId: "ballot-1", src: "/judge/media/watch/entry-1", pending: 1 };
const live: FeedCard = {
  kind: "live",
  ballotId: "ballot-2",
  leftSrc: "/judge/media/watch/left",
  rightSrc: "/judge/media/watch/right",
  pending: 2,
};

function html(card: FeedCard, locale: Locale): string {
  return renderToStaticMarkup(createElement(JudgeFeed, { initial: card, eye: null, locale }));
}

const badge = /font-serif text-6xl">A</;
function caption(text: string): RegExp {
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`uppercase tracking-\\[0\\.22em\\][^>]*>${escaped}<`);
}

describe("single-video seat", () => {
  it("hides the A badge and the comparison caption in English and Portuguese", () => {
    const en = copy("en");
    const pt = copy("pt");
    expect(en.compare).not.toBe(pt.compare);
    expect(en.saveComparison).not.toBe(pt.saveComparison);

    const enSeat = html(seat, "en");
    const ptSeat = html(seat, "pt");
    expect(enSeat).toContain('src="/judge/media/watch/entry-1"');
    expect(ptSeat).toContain('src="/judge/media/watch/entry-1"');
    expect(enSeat).not.toMatch(badge);
    expect(ptSeat).not.toMatch(badge);
    expect(enSeat).not.toMatch(caption(en.compare));
    expect(ptSeat).not.toMatch(caption(pt.compare));
    expect(enSeat).not.toContain(en.waveB);
    expect(ptSeat).not.toContain(pt.waveB);
    expect(enSeat).toContain(en.saveComparison);
    expect(ptSeat).toContain(pt.saveComparison);
    expect(enSeat).not.toContain(pt.saveComparison);
    expect(ptSeat).not.toContain(en.saveComparison);
    expect(en.watchWave).toBe("Watch the wave through.");
    expect(pt.watchWave).toBe("Assista a onda até o fim.");
    expect(en.watchA).toBe("Watch the new wave through.");
    expect(pt.watchA).toBe("Assista a onda nova até o fim.");
    expect(enSeat).toContain(en.watchWave);
    expect(ptSeat).toContain(pt.watchWave);
    expect(enSeat).not.toContain(en.watchA);
    expect(ptSeat).not.toContain(pt.watchA);
  });

  it("keeps the A badge and the comparison caption when two waves are on screen", () => {
    const en = copy("en");
    const pt = copy("pt");
    const enLive = html(live, "en");
    const ptLive = html(live, "pt");
    expect(enLive).toMatch(badge);
    expect(ptLive).toMatch(badge);
    expect(enLive).toMatch(caption(en.compare));
    expect(ptLive).toMatch(caption(pt.compare));
    expect(enLive).toContain(en.waveA);
    expect(enLive).toContain(en.waveB);
    expect(ptLive).toContain(pt.waveA);
    expect(ptLive).toContain(pt.waveB);
    expect(enLive).toContain("Watch the new wave through.");
    expect(ptLive).toContain("Assista a onda nova até o fim.");
    expect(enLive).not.toContain("Watch the wave through.");
    expect(ptLive).not.toContain("Assista a onda até o fim.");
  });

  it("still saves a seat with the existing comparison label", () => {
    const source = readFileSync("components/DuelStage.tsx", "utf8");
    const feed = source.slice(source.indexOf("export function JudgeFeed"), source.indexOf("export function GuestEye"));
    expect(feed).toContain('card.kind === "seat" ? null : <p className="pointer-events-none absolute left-4 top-4 font-serif text-6xl">{showing}</p>');
    expect(feed).toContain("{t.compare}");
    expect(feed).toContain("onClick={seat}");
    expect(feed).toContain("{t.saveComparison}");
    expect(feed).toContain('card.kind === "seat" ? t.watchWave : showing === "A" ? t.watchA : t.watchB');
    expect(feed).toContain("voteSeat(card.ballotId)");
    const guest = source.slice(source.indexOf("export function GuestEye"));
    expect(guest).toContain('font-serif text-6xl">{showing}</p>');
  });
});
