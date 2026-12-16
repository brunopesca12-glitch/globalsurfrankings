import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import FaqPage from "@/app/faq/page";
import RulesPage from "@/app/rules/page";
import { PtFaq, PtRules } from "@/components/pt/Pages";
import { SubrankingRemovalPanel } from "@/components/SubrankingRemovalPanel";
import {
  APPEAL_BUTTON,
  APPEAL_PENDING,
  APPEAL_UPHELD,
  MARK_PHRASE,
  REMOVED_STATE,
  RESTORE_BUTTON,
  REVOKE_RIGHT,
  SUBRANKING_REMOVAL_FAQ_EN_A,
  SUBRANKING_REMOVAL_FAQ_EN_Q,
  SUBRANKING_REMOVAL_FAQ_PT_A,
  SUBRANKING_REMOVAL_FAQ_PT_Q,
  SUBRANKING_REMOVAL_RULES_EN,
  SUBRANKING_REMOVAL_RULES_PT,
  UPHOLD_BUTTON,
} from "@/lib/subranking-removal-copy";
import {
  blockedRetag,
  marksDropTheTag,
  refuseMark,
  removalThreshold,
  type RemovalPanelView,
} from "@/lib/subranking-removal";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

vi.mock("@/app/actions/subranking-removal", () => ({
  markSubRankingMemberForm: async () => undefined,
  requestSubRankingAppealForm: async () => undefined,
  decideSubRankingAppealForm: async () => undefined,
  appointSubRankingKeeperForm: async () => undefined,
}));

const BANNED = /verificável|auditável|verifiable|auditable|can be checked|quórum|câmara|painel|mediana|prêmio/i;

function html(node: ReactNode): string {
  return renderToStaticMarkup(createElement(() => node))
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

describe("Art. 22 §1 threshold", () => {
  it("uses 3 marks from 5 members up, and a strict majority below 5", () => {
    expect(removalThreshold(1)).toBe(1);
    expect(removalThreshold(2)).toBe(2);
    expect(removalThreshold(3)).toBe(2);
    expect(removalThreshold(4)).toBe(3);
    expect(removalThreshold(5)).toBe(3);
    expect(removalThreshold(6)).toBe(3);
    expect(removalThreshold(9)).toBe(3);
    expect(removalThreshold(0)).toBe(Number.POSITIVE_INFINITY);
  });

  it("drops the tag at 3 marks, and at a majority when fewer than 5 members", () => {
    expect(marksDropTheTag(6, 2)).toBe(false);
    expect(marksDropTheTag(6, 3)).toBe(true);
    expect(marksDropTheTag(5, 2)).toBe(false);
    expect(marksDropTheTag(5, 3)).toBe(true);
    expect(marksDropTheTag(4, 2)).toBe(false);
    expect(marksDropTheTag(4, 3)).toBe(true);
    expect(marksDropTheTag(3, 1)).toBe(false);
    expect(marksDropTheTag(3, 2)).toBe(true);
    expect(marksDropTheTag(2, 1)).toBe(false);
    expect(marksDropTheTag(2, 2)).toBe(true);
  });

  it("refuses a self mark and a second mark from the same member", () => {
    const base = {
      markerIsMember: true,
      markerHasWave: true,
      markerHasRight: true,
      samePerson: false,
      alreadyMarked: false,
      targetIsMember: true,
    };
    expect(refuseMark({ ...base, samePerson: true })).toBe("self");
    expect(refuseMark({ ...base, alreadyMarked: true })).toBe("already");
    expect(refuseMark({ ...base, markerHasWave: false })).toBe("no-wave");
    expect(refuseMark({ ...base, markerHasRight: false })).toBe("no-right");
    expect(refuseMark({ ...base, markerIsMember: false })).toBe("not-member");
    expect(refuseMark({ ...base, targetIsMember: false })).toBe("target");
    expect(refuseMark(base)).toBeNull();
  });

  it("blocks only the fallen tag", () => {
    expect(blockedRetag(["ipanema", "saopaulo"], ["saopaulo"])).toEqual(["saopaulo"]);
    expect(blockedRetag(["ipanema"], ["saopaulo"])).toEqual([]);
  });
});

describe("Art. 22 §1–§3 on the rules and the FAQ", () => {
  it("adds the English summary and one FAQ entry, and leaves the official §1–§3 in the Constitution file", () => {
    const official = readFileSync("content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md", "utf8");
    expect(official).toContain("§1 Removal by the members. Joining stays free and needs no invitation.");
    expect(official).toContain('mark another member as "does not belong to this group"');
    expect(official).toContain("§2 Only the tag falls.");
    expect(official).toContain("§3 Appeal.");
    const rules = html(createElement(RulesPage));
    const faq = html(createElement(FaqPage));
    const summary = rules.slice(0, rules.indexOf('data-testid="official-constitution"'));
    expect(summary).toContain(SUBRANKING_REMOVAL_RULES_EN);
    expect(faq).toContain(SUBRANKING_REMOVAL_FAQ_EN_Q);
    expect(faq).toContain(SUBRANKING_REMOVAL_FAQ_EN_A);
    expect(summary).toContain("Art. 22");
    expect(summary).toContain("Art. 10");
    expect(summary).toContain("Art. 37");
    expect(summary).toContain("Art. 41");
    expect(`${summary} ${SUBRANKING_REMOVAL_FAQ_EN_A}`.toLowerCase()).not.toMatch(/verifiable|auditable|can be checked/);
  });

  it("adds the Portuguese summary and one FAQ entry for Kai to approve", () => {
    const rules = html(createElement(PtRules));
    const faq = html(createElement(PtFaq));
    const summary = rules.slice(0, rules.indexOf('data-testid="official-constitution"'));
    expect(summary).toContain(SUBRANKING_REMOVAL_RULES_PT);
    expect(faq).toContain(SUBRANKING_REMOVAL_FAQ_PT_Q);
    expect(faq).toContain(SUBRANKING_REMOVAL_FAQ_PT_A);
    expect(summary).toContain("não pertence a este grupo");
    const removal = summary.slice(summary.indexOf('data-testid="rules-subranking-removal"'), summary.indexOf('data-testid="rules-surfers"'));
    expect(`${removal} ${SUBRANKING_REMOVAL_FAQ_PT_A}`).not.toMatch(BANNED);
  });
});

describe("sub-ranking removal panel", () => {
  const member = (athleteId: string, marked: boolean) => ({
    athleteId,
    displayName: athleteId,
    slug: athleteId,
    marked,
  });

  function view(over: Partial<RemovalPanelView>): RemovalPanelView {
    return {
      tag: "saopaulo",
      members: [member("beta", false), member("gama", true)],
      canMark: true,
      member: true,
      markingRightRevoked: false,
      needsWave: false,
      fallen: null,
      keeper: null,
      canAppoint: false,
      ...over,
    };
  }

  it("shows the mark button once per other member, and not again after a mark", () => {
    const page = html(createElement(SubrankingRemovalPanel, { view: view({}) }));
    expect(page).toContain(`data-testid="subranking-mark-beta"`);
    expect(page).toContain(MARK_PHRASE);
    expect(page).toContain('data-testid="subranking-marked-gama"');
    expect(page).toContain("Marked");
    expect(page).not.toContain("subranking-mark-gama");
    expect(page).toContain("Joining stays free, with no invitation.");
  });

  it("shows the fallen tag, then the appeal, then the Keeper's review", () => {
    const fallen = html(createElement(SubrankingRemovalPanel, { view: view({ canMark: false, member: false, members: [], fallen: { appeal: "none" } }) }));
    expect(fallen).toContain('data-testid="subranking-removed"');
    expect(fallen).toContain(REMOVED_STATE);
    expect(fallen).toContain(APPEAL_BUTTON);
    expect(fallen).toContain('data-testid="subranking-appeal"');

    const pending = html(createElement(SubrankingRemovalPanel, { view: view({ canMark: false, member: false, members: [], fallen: { appeal: "pending" } }) }));
    expect(pending).toContain(APPEAL_PENDING);
    expect(pending).not.toContain('data-testid="subranking-appeal"');

    const upheld = html(createElement(SubrankingRemovalPanel, { view: view({ canMark: false, member: false, members: [], fallen: { appeal: "upheld" } }) }));
    expect(upheld).toContain(APPEAL_UPHELD);

    const keeper = html(
      createElement(SubrankingRemovalPanel, {
        view: view({
          canMark: false,
          member: false,
          members: [],
          keeper: {
            appeals: [
              {
                athleteId: "target",
                displayName: "Target",
                slug: "target",
                note: "I work here.",
                markers: [{ athleteId: "beta", displayName: "Beta" }],
              },
            ],
          },
        }),
      }),
    );
    expect(keeper).toContain('data-testid="subranking-keeper"');
    expect(keeper).toContain(RESTORE_BUTTON);
    expect(keeper).toContain(UPHOLD_BUTTON);
    expect(keeper).toContain(REVOKE_RIGHT);
    expect(keeper).toContain('data-testid="subranking-bad-faith-beta"');
    expect(keeper).toContain("I work here.");
  });
});
