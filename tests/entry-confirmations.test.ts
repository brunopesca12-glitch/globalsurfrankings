import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { declarationPieces } from "@/lib/agreement-label";
import { EntryForm } from "@/components/Forms";
import {
  CONFIRMATION_VERSION,
  DECLARATION_EN,
  DECLARATION_PT,
  DECLARATION_REQUIRED,
  DECLARATION_REQUIRED_PT,
  confirmationLabel,
  confirmationRecord,
  entryConfirmationDecision,
} from "@/lib/entry-confirmations";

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

const on = "on";
const theme = { slug: "best-tube", name: "Best Tube", poolOnly: false, oceanOnly: false };

function formHtml(locale: "en" | "pt", privateUpload = false): string {
  return renderToStaticMarkup(
    createElement(EntryForm, {
      themes: [theme],
      usedSlugs: [],
      poolChoiceLabel: locale === "pt" ? "Piscina" : "Pool",
      locale,
      privateUpload,
    }),
  );
}

describe("single entry declaration", () => {
  it("accepts the one box and refuses every older combination", () => {
    expect(entryConfirmationDecision({ declaration: on })).toEqual({ ok: true });
    expect(entryConfirmationDecision({ declaration: "yes" })).toEqual({ ok: true });
    expect(entryConfirmationDecision({ declaration: null })).toEqual({
      ok: false,
      message: DECLARATION_REQUIRED,
    });
    expect(entryConfirmationDecision({ declaration: null, locale: "pt" })).toEqual({
      ok: false,
      message: DECLARATION_REQUIRED_PT,
    });
    expect(entryConfirmationDecision({ declaration: "" }).ok).toBe(false);
  });

  it("shows Kai's sentence once, the same for an adult and a minor", () => {
    expect(DECLARATION_EN).toBe(
      "I declare that I am the surfer riding this wave, I hold the rights to this footage, the wave was ridden during the current season, and the footage is unpublished. I accept the Terms and Rules.",
    );
    expect(DECLARATION_PT).toBe(
      "Declaro que sou o surfista nesta onda, tenho os direitos sobre estas imagens, a onda foi surfada na temporada corrente e as imagens são inéditas. Aceito os Termos e as Regras.",
    );
    expect(DECLARATION_EN).not.toMatch(/preseason/i);
    expect(DECLARATION_PT).not.toMatch(/pré-temporada/i);
    for (const n of [1, 2, 3, 4] as const) {
      expect(confirmationLabel({ n, locale: "en", minor: false })).toBe(DECLARATION_EN);
      expect(confirmationLabel({ n, locale: "en", minor: true })).toBe(DECLARATION_EN);
      expect(confirmationLabel({ n, locale: "pt", minor: false })).toBe(DECLARATION_PT);
      expect(confirmationLabel({ n, locale: "pt", minor: true })).toBe(DECLARATION_PT);
    }
    const form = readFileSync("components/Forms.tsx", "utf8");
    const entry = form.slice(form.indexOf("function DeclarationBox"), form.indexOf("export function ForgotPasswordForm"));
    expect(entry).toContain('name="declaration"');
    expect(entry).toContain('const id = "entry-declaration"');
    expect(entry).toContain('htmlFor={id}');
    expect(entry).toContain("event.stopPropagation()");
    expect(entry).not.toContain('name="filmer"');
    expect(entry).not.toContain('name="surfer"');
    expect(entry).not.toContain('name="unpublished"');
    expect(entry).not.toContain('name="owner"');
    expect(entry).not.toContain('name="window"');
    expect(entry).not.toContain('name="terms"');
    expect(entry).not.toContain("filmerBox");
    expect(readFileSync("prisma/schema.prisma", "utf8")).not.toMatch(/filmerName/);
  });

  it("makes the sentence the label and links Terms and Rules", () => {
    for (const locale of ["en", "pt"] as const) {
      const sentence = locale === "pt" ? DECLARATION_PT : DECLARATION_EN;
      const pieces = declarationPieces(locale);
      expect(pieces.map((piece) => piece.text).join("")).toBe(sentence);
      const links = pieces.filter((piece) => piece.kind === "link");
      expect(links.map((piece) => piece.text)).toEqual(locale === "pt" ? ["Termos", "Regras"] : ["Terms", "Rules"]);
      expect(links.map((piece) => (piece.kind === "link" ? piece.href : ""))).toEqual(
        locale === "pt" ? ["/pt/terms", "/pt/rules"] : ["/terms", "/rules"],
      );
    }

    const en = formHtml("en");
    const pt = formHtml("pt");
    for (const page of [en, pt]) {
      expect(page.match(/type="checkbox"/g)).toHaveLength(1);
      expect(page).toContain('name="declaration"');
      expect(page).toContain('id="entry-declaration"');
      expect(page).toContain('for="entry-declaration"');
      expect(page).toContain("required");
      expect(page).not.toMatch(/type="checkbox"[^>]*checked/);
      const labels = [...page.matchAll(/<label\b[^>]*>[\s\S]*?<\/label>/g)].map((match) => match[0]);
      expect(labels.length).toBeGreaterThan(1);
      for (const label of labels) expect(label).not.toContain("<a");
    }
    expect(en.replace(/<[^>]+>/g, "")).toContain(DECLARATION_EN);
    expect(pt.replace(/<[^>]+>/g, "")).toContain(DECLARATION_PT);
    expect(en).toContain('href="/terms"');
    expect(en).toContain('href="/rules"');
    expect(en).toContain('target="_blank"');
    expect(en).toContain('rel="noopener"');
    expect(en).toContain(">Terms</a>");
    expect(en).toContain(">Rules</a>");
    expect(pt).toContain('href="/pt/terms"');
    expect(pt).toContain('href="/pt/rules"');
    expect(pt).toContain(">Termos</a>");
    expect(pt).toContain(">Regras</a>");

    const privateUpload = formHtml("en", true);
    expect(privateUpload.match(/type="checkbox"/g)).toHaveLength(2);
    expect(privateUpload).toContain('name="clearPicture"');
    expect(privateUpload).toContain('name="declaration"');
  });

  it("stores each confirmation from the single sentence, with a new version", () => {
    const at = new Date("2027-01-04T15:00:00.000Z");
    const stored = confirmationRecord({ locale: "pt", minor: true, at });
    expect(CONFIRMATION_VERSION).toBe("2026-12-04");
    expect(stored.confirmationVersion).toBe(CONFIRMATION_VERSION);
    expect(stored.surferConfirmedAt).toBe(at);
    expect(stored.unpublishedConfirmedAt).toBe(at);
    expect(stored.ownerConfirmedAt).toBe(at);
    expect(stored.windowConfirmedAt).toBe(at);
    expect(stored.surferConfirmationText).toBe(DECLARATION_PT);
    expect(stored.unpublishedConfirmationText).toBe(DECLARATION_PT);
    expect(stored.ownerConfirmationText).toBe(DECLARATION_PT);
    expect(stored.windowConfirmationText).toBe(DECLARATION_PT);
    expect(confirmationRecord({ locale: "en", minor: false, at }).surferConfirmationText).toBe(DECLARATION_EN);
  });
});
