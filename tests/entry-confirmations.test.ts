import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { declarationPieces } from "@/lib/agreement-label";
import { EntryForm } from "@/components/Forms";
import {
  CONFIRMATION_VERSION,
  DECLARATION_EN,
  DECLARATION_MINOR_EN,
  DECLARATION_MINOR_PT,
  DECLARATION_PT,
  DECLARATION_REQUIRED,
  DECLARATION_REQUIRED_PT,
  SEASON_BAN_REMINDER_EN,
  SEASON_BAN_REMINDER_PT,
  DECLARATION_TERMS_EN,
  DECLARATION_TERMS_MINOR_EN,
  DECLARATION_TERMS_MINOR_PT,
  DECLARATION_TERMS_PT,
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

function formHtml(locale: "en" | "pt", privateUpload = false, minor = false): string {
  return renderToStaticMarkup(
    createElement(EntryForm, {
      themes: [theme],
      usedSlugs: [],
      poolChoiceLabel: locale === "pt" ? "Piscina" : "Pool",
      locale,
      privateUpload,
      minor,
    }),
  );
}

function visible(html: string): string {
  return html.replace(/<[^>]+>/g, "");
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

  it("shows Kai's sentence once, and a minor reads the Terms instead of accepting them", () => {
    expect(DECLARATION_EN).toBe(
      "I declare that I am the surfer riding this wave, I hold the rights to this footage, and the wave was ridden during the current season. I accept the Terms and Rules.",
    );
    expect(DECLARATION_PT).toBe(
      "Declaro que sou o surfista nesta onda, tenho os direitos sobre estas imagens e a onda foi surfada na temporada corrente. Aceito os Termos e as Regras.",
    );
    expect(DECLARATION_MINOR_EN).toBe(
      "I declare that I am the surfer riding this wave, I hold the rights to this footage, and the wave was ridden during the current season. I have read the Terms and Rules.",
    );
    expect(DECLARATION_MINOR_PT).toBe(
      "Declaro que sou o surfista nesta onda, tenho os direitos sobre estas imagens e a onda foi surfada na temporada corrente. Li os Termos e Regras.",
    );
    expect(DECLARATION_TERMS_EN).toBe("I accept the Terms and Rules.");
    expect(DECLARATION_TERMS_MINOR_EN).toBe("I have read the Terms and Rules.");
    expect(DECLARATION_TERMS_PT).toBe("Aceito os Termos e as Regras.");
    expect(DECLARATION_TERMS_MINOR_PT).toBe("Li os Termos e Regras.");
    expect(DECLARATION_EN).not.toMatch(/preseason/i);
    expect(DECLARATION_PT).not.toMatch(/pré-temporada/i);
    expect(DECLARATION_MINOR_EN).not.toMatch(/preseason/i);
    expect(DECLARATION_MINOR_PT).not.toMatch(/pré-temporada/i);
    for (const n of [1, 2, 3, 4] as const) {
      expect(confirmationLabel({ n, locale: "en", minor: false })).toBe(DECLARATION_EN);
      expect(confirmationLabel({ n, locale: "en", minor: true })).toBe(DECLARATION_MINOR_EN);
      expect(confirmationLabel({ n, locale: "pt", minor: false })).toBe(DECLARATION_PT);
      expect(confirmationLabel({ n, locale: "pt", minor: true })).toBe(DECLARATION_MINOR_PT);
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

  it("uses accept for an adult and have-read for a minor, in English and Portuguese", () => {
    const adultEn = visible(formHtml("en"));
    const minorEn = visible(formHtml("en", false, true));
    const adultPt = visible(formHtml("pt"));
    const minorPt = visible(formHtml("pt", false, true));
    expect(adultEn).toContain(DECLARATION_EN);
    expect(adultEn).toContain(SEASON_BAN_REMINDER_EN);
    expect(adultEn).toContain("I accept the Terms and Rules.");
    expect(minorEn).toContain(DECLARATION_MINOR_EN);
    expect(minorEn).toContain("I have read the Terms and Rules.");
    expect(minorEn).not.toContain("I accept the Terms and Rules.");
    expect(adultPt).toContain(DECLARATION_PT);
    expect(adultPt).toContain(SEASON_BAN_REMINDER_PT);
    expect(adultPt).toContain("Aceito os Termos e as Regras.");
    expect(minorPt).toContain(DECLARATION_MINOR_PT);
    expect(minorPt).toContain("Li os Termos e Regras.");
    expect(minorPt).not.toContain("Aceito os Termos e as Regras.");
    const minorEnHtml = formHtml("en", false, true);
    const minorPtHtml = formHtml("pt", false, true);
    expect(minorEnHtml).toContain('href="/terms"');
    expect(minorEnHtml).toContain('href="/rules"');
    expect(minorEnHtml).toContain(">Terms</a>");
    expect(minorEnHtml).toContain(">Rules</a>");
    expect(minorPtHtml).toContain('href="/pt/terms"');
    expect(minorPtHtml).toContain('href="/pt/rules"');
    expect(minorPtHtml).toContain(">Termos</a>");
    expect(minorPtHtml).toContain(">Regras</a>");
  });

  it("makes the sentence the label and links Terms and Rules", () => {
    for (const locale of ["en", "pt"] as const) {
      for (const minor of [false, true]) {
        const sentence = minor
          ? locale === "pt"
            ? DECLARATION_MINOR_PT
            : DECLARATION_MINOR_EN
          : locale === "pt"
            ? DECLARATION_PT
            : DECLARATION_EN;
        const pieces = declarationPieces(locale, minor);
        expect(pieces.map((piece) => piece.text).join("")).toBe(sentence);
        const links = pieces.filter((piece) => piece.kind === "link");
        expect(links.map((piece) => piece.text)).toEqual(locale === "pt" ? ["Termos", "Regras"] : ["Terms", "Rules"]);
        expect(links.map((piece) => (piece.kind === "link" ? piece.href : ""))).toEqual(
          locale === "pt" ? ["/pt/terms", "/pt/rules"] : ["/terms", "/rules"],
        );
      }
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
    expect(CONFIRMATION_VERSION).toBe("2026-12-15");
    expect(stored.confirmationVersion).toBe(CONFIRMATION_VERSION);
    expect(stored.surferConfirmedAt).toBe(at);
    expect(stored.unpublishedConfirmedAt).toBe(at);
    expect(stored.ownerConfirmedAt).toBe(at);
    expect(stored.windowConfirmedAt).toBe(at);
    expect(stored.surferConfirmationText).toBe(DECLARATION_MINOR_PT);
    expect(stored.unpublishedConfirmationText).toBe(DECLARATION_MINOR_PT);
    expect(stored.ownerConfirmationText).toBe(DECLARATION_MINOR_PT);
    expect(stored.windowConfirmationText).toBe(DECLARATION_MINOR_PT);
    expect(confirmationRecord({ locale: "en", minor: false, at }).surferConfirmationText).toBe(DECLARATION_EN);
    expect(confirmationRecord({ locale: "en", minor: true, at }).surferConfirmationText).toBe(DECLARATION_MINOR_EN);
    expect(confirmationRecord({ locale: "pt", minor: false, at }).surferConfirmationText).toBe(DECLARATION_PT);
  });
});
