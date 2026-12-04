import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { JudgeFeed, JUDGMENT_NOTE_HOLD_MS, reduceJudgmentNote } from "@/components/DuelStage";
import { copy } from "@/lib/i18n";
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

const idle = { kind: "idle" as const, pending: 0, remaining: 0, waived: false, hasWave: false };

function html(locale: Locale): string {
  return renderToStaticMarkup(createElement(JudgeFeed, { initial: idle, eye: null, locale }));
}

function anchorWithText(markup: string, text: string): string {
  const at = markup.indexOf(`>${text}<`);
  expect(at, text).toBeGreaterThan(-1);
  const start = markup.lastIndexOf("<a", at);
  return markup.slice(start, markup.indexOf(">", start) + 1);
}

describe("saved judgment confirmation", () => {
  it("stays on the next card until the surfer acts or the hold elapses", () => {
    // The card change must keep the line. The surfer or this hold clears it.
    expect(JUDGMENT_NOTE_HOLD_MS).toBeGreaterThanOrEqual(3_000);
    expect(JUDGMENT_NOTE_HOLD_MS).toBeLessThanOrEqual(8_000);

    for (const locale of ["en", "pt"] as const) {
      const t = copy(locale);
      for (const text of [t.firstPlaceSealed, t.inYourList, t.higher, t.other, t.notSaved]) {
        const shown = reduceJudgmentNote(null, { type: "show", text });
        const nextCard = reduceJudgmentNote(shown, { type: "card" });
        const still = reduceJudgmentNote(nextCard, { type: "card" });
        expect(shown?.text).toBe(text);
        expect(nextCard?.text).toBe(text);
        expect(still?.text).toBe(text);
        expect(nextCard?.seq).not.toBe(shown?.seq);
        expect(reduceJudgmentNote(still, { type: "act" })).toBeNull();
        expect(reduceJudgmentNote(still, { type: "expire" })).toBeNull();
      }
    }

    expect(reduceJudgmentNote(null, { type: "card" })).toBeNull();
    expect(copy("en").firstPlaceSealed).not.toBe(copy("pt").firstPlaceSealed);
    expect(copy("en").inYourList).not.toBe(copy("pt").inYourList);
  });

  it("does not clear the confirmation inside the card-change effect", () => {
    const source = readFileSync("components/DuelStage.tsx", "utf8");
    const feed = source.slice(source.indexOf("export function JudgeFeed"), source.indexOf("export function GuestEye"));
    const tokenEffect = feed.slice(feed.indexOf("useEffect(() => {"), feed.indexOf("}, [token]);"));
    expect(tokenEffect).toContain('dispatchNote({ type: "card" })');
    expect(tokenEffect).not.toContain("setNote(null)");
    expect(tokenEffect).not.toContain('type: "act"');
    expect(tokenEffect).not.toContain('type: "expire"');
    expect(feed).toContain("JUDGMENT_NOTE_HOLD_MS");
    expect(feed).toContain('dispatchNote({ type: "expire" })');
    expect(feed).toContain('dispatchNote({ type: "act" })');
    expect(feed).toContain("t.firstPlaceSealed");
    expect(feed).toContain("t.inYourList");
    expect(feed).toContain("note.text");
  });
});

describe("idle judge screen", () => {
  it("puts My waves and Rankings ahead of a quiet Lineup link", () => {
    const en = html("en");
    const pt = html("pt");
    const enCopy = copy("en");
    const ptCopy = copy("pt");

    expect(enCopy.myWaves).not.toBe(ptCopy.myWaves);
    expect(enCopy.openLineup).not.toBe(ptCopy.openLineup);
    expect(enCopy.noWavesNow).not.toBe(ptCopy.noWavesNow);

    for (const [markup, t, waves, ranking] of [
      [en, enCopy, "/my-waves", "/ranking"],
      [pt, ptCopy, "/pt/my-waves", "/pt/ranking"],
    ] as const) {
      expect(markup).toContain(t.noWavesNow);
      expect(markup).not.toContain(t === enCopy ? ptCopy.noWavesNow : enCopy.noWavesNow);
      expect(markup.indexOf(t.myWaves)).toBeLessThan(markup.indexOf(t.rankings));
      expect(markup.indexOf(t.rankings)).toBeLessThan(markup.indexOf(t.openLineup));

      const wavesLink = anchorWithText(markup, t.myWaves);
      const rankingLink = anchorWithText(markup, t.rankings);
      const lineupLink = anchorWithText(markup, t.openLineup);
      expect(wavesLink).toContain(`href="${waves}"`);
      expect(wavesLink).toContain("min-h-12");
      expect(wavesLink).toContain("bg-[#c8ff3d]");
      expect(rankingLink).toContain(`href="${ranking}"`);
      expect(rankingLink).toContain("min-h-12");
      expect(rankingLink).not.toContain("bg-[#c8ff3d]");
      expect(lineupLink).toContain('href="/lineup"');
      expect(lineupLink).not.toContain("min-h-12");
      expect(lineupLink).not.toContain("bg-[#c8ff3d]");
      expect(markup).not.toContain(t === enCopy ? "your waves are in the pile" : "suas ondas entraram na pilha");
      expect(markup).toContain(t === enCopy ? "3 of 3" : "3 de 3");
    }
  });

  it("shows the pile phrase on /judge only when this week has a wave", () => {
    const withWave = renderToStaticMarkup(
      createElement(JudgeFeed, {
        initial: { kind: "idle", pending: 0, remaining: 0, waived: false, hasWave: true },
        eye: null,
        locale: "en",
      }),
    );
    const without = renderToStaticMarkup(
      createElement(JudgeFeed, {
        initial: { kind: "idle", pending: 0, remaining: 0, waived: false, hasWave: false },
        eye: null,
        locale: "pt",
      }),
    );
    expect(withWave).toContain("3 of 3 — your waves are in the pile");
    expect(without).toContain("3 de 3");
    expect(without).not.toContain("suas ondas entraram na pilha");
    expect(readFileSync("app/judge/ballot/page.tsx", "utf8")).toContain(
      "judgingDutyLine({ remaining: queue.dutyRemaining, waived: queue.dutyWaived, hasWave }, locale)",
    );
    expect(readFileSync("components/DuelStage.tsx", "utf8")).toContain(
      "judgingDutyLine({ remaining, waived, hasWave }, locale)",
    );
  });
});
