import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { EntryForm } from "@/components/Forms";
import { judgingHoldCopy, judgingHoldHref } from "@/lib/entry-hold";
import { shownSubmissionNote, submissionStatus } from "@/lib/submission-check";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

vi.mock("@/app/actions/auth", () => ({
  login: async () => ({ error: null }),
  register: async () => ({ error: null }),
}));

vi.mock("@/app/actions/password", () => ({
  requestPasswordReset: async () => ({ error: null, notice: null }),
  resetPassword: async () => ({ error: null, notice: null }),
}));

vi.mock("@/app/actions/entry", () => ({
  submitEntry: async () => ({ error: null }),
}));

vi.mock("@/app/actions/profile", () => ({
  completeAthleteProfile: async () => ({ error: null }),
  updateProfile: async () => ({ error: null }),
}));

const UNSET_TITLE_CHECK = {
  reviewStatus: "PENDING_REVIEW" as const,
  modalityCheck: "UNAVAILABLE" as const,
  modalityNote: "The automatic title check is not set up yet. Your wave is in, and the desk will review it.",
  contentSha256: "abc",
};

const OTHER_NOTE = {
  reviewStatus: "PENDING_REVIEW" as const,
  modalityCheck: "UNCERTAIN" as const,
  modalityNote: "Pending review. The desk will check that this wave fits the title.",
  contentSha256: "abc",
};

const theme = { slug: "best-tube", name: "Best Tube", poolOnly: false, oceanOnly: false };

function formHtml(locale: "en" | "pt"): string {
  return renderToStaticMarkup(
    createElement(EntryForm, {
      themes: [theme],
      usedSlugs: [],
      poolChoiceLabel: locale === "pt" ? "Piscina" : "Pool",
      locale,
      afterStepOne: createElement("p", null, "Judge now marker"),
    }),
  );
}

describe("my waves hold link", () => {
  it("keeps the existing English and Portuguese countdown and links to judge", () => {
    expect(judgingHoldCopy(3, "en")).toEqual({ label: "Held until you judge 3 waves (0 of 3 done)", counter: "0 of 3" });
    expect(judgingHoldCopy(1, "en")).toEqual({ label: "Held until you judge 1 wave (2 of 3 done)", counter: "2 of 3" });
    expect(judgingHoldCopy(3, "pt")).toEqual({ label: "Retida até você julgar 3 ondas (0 de 3)", counter: "0 de 3" });
    expect(judgingHoldCopy(1, "pt")).toEqual({ label: "Retida até você julgar 1 onda (2 de 3)", counter: "2 de 3" });
    expect(judgingHoldHref("en")).toBe("/judge");
    expect(judgingHoldHref("pt")).toBe("/pt/judge");

    const page = readFileSync("components/owner/WavesPanel.tsx", "utf8");
    const hold = page.slice(page.indexOf("judging?.label"));
    expect(hold).toContain("judgingHoldHref(locale)");
    expect(hold).toContain("{judging.label}");
    expect(hold).toContain("{judging.counter}");
    expect(hold).toContain('className="inline-flex min-h-11 items-center gap-2 bg-ocean px-4 py-2 text-sm text-paper"');
    expect(hold).not.toContain("uppercase");
    expect(page).toContain('session.user.role === "ADMIN"');
  });
});

describe("title check note", () => {
  it("shows the unset title check only to an admin, in English and Portuguese", () => {
    const en = submissionStatus(UNSET_TITLE_CHECK, "en").note;
    const pt = submissionStatus(UNSET_TITLE_CHECK, "pt").note;
    expect(en).toContain("title check is not set up yet");
    expect(pt).toContain("ainda não está configurada");
    expect(shownSubmissionNote(en, false)).toBe("");
    expect(shownSubmissionNote(pt, false)).toBe("");
    expect(shownSubmissionNote(en, true)).toBe(en);
    expect(shownSubmissionNote(pt, true)).toBe(pt);

    const otherEn = submissionStatus(OTHER_NOTE, "en").note;
    const otherPt = submissionStatus(OTHER_NOTE, "pt").note;
    expect(shownSubmissionNote(otherEn, false)).toBe(otherEn);
    expect(shownSubmissionNote(otherPt, false)).toBe(otherPt);
    expect(shownSubmissionNote("", false)).toBe("");

    const page = readFileSync("components/owner/WavesPanel.tsx", "utf8");
    expect(page).toContain("shownSubmissionNote(status.note, session.user.role === \"ADMIN\")");
  });
});

describe("enter form next step", () => {
  it("places the judge line below the submit button in English and Portuguese", () => {
    const form = readFileSync("components/Forms.tsx", "utf8");
    const entry = form.slice(form.indexOf("export function EntryForm"));
    const step2 = entry.indexOf('leading-none">2</p>');
    const submit = entry.indexOf("{busy ? t.checking : t.enterWave}");
    const slot = entry.lastIndexOf("{afterStepOne}");
    expect(step2).toBeGreaterThan(-1);
    expect(submit).toBeGreaterThan(step2);
    expect(slot).toBeGreaterThan(submit);

    const en = formHtml("en");
    const pt = formHtml("pt");
    expect(en.indexOf("Enter wave")).toBeLessThan(en.indexOf("Judge now marker"));
    expect(en.indexOf(">2</p>")).toBeLessThan(en.indexOf("Enter wave"));
    expect(pt.indexOf("Inscrever onda")).toBeLessThan(pt.indexOf("Judge now marker"));
    expect(pt.indexOf(">2</p>")).toBeLessThan(pt.indexOf("Inscrever onda"));

    const enter = readFileSync("app/enter/page.tsx", "utf8");
    expect(enter).toContain("afterStepOne");
    expect(enter).toContain("{t.judge}");
    expect(enter).toContain("{t.judgeNow}");
    expect(enter).toContain("t.leftOne");
    expect(enter).toContain("t.leftMany");
    expect(enter).toContain('href="/judge/ballot"');
    expect(enter).toContain("shownJudgeCount(queue)");
  });

  it("asks where the wave was surfed, required, in EN and PT", () => {
    const en = formHtml("en");
    const pt = formHtml("pt");
    expect(en).toContain("Where the wave was surfed");
    expect(pt).toContain("Onde a onda foi surfada");
    expect(en).toMatch(/name="spot"[^>]*required|required[^>]*name="spot"/);
    expect(en).not.toContain("optional");
    expect(pt).not.toContain("opcional");
  });
});
