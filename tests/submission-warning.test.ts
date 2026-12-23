import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SubmissionWarning } from "@/components/SubmissionWarning";
import { SCENE_CHANGE, judgeTheme } from "@/lib/modality";
import { themeBySlug } from "@/lib/catalogue";
import { NEUTRAL_DESK_RULES } from "@/lib/desk-rules";

describe("two waves in one submission", () => {
  it("refuses a sure scene change and sends an uncertain reading to the desk", () => {
    const theme = themeBySlug("pool-tube")!;
    const base = {
      setting: "pool" as const,
      stance: "frontside" as const,
      tube: "no" as const,
      aerial: "no" as const,
      size: "medium" as const,
      paddleIn: "yes" as const,
      sceneChange: "yes" as const,
    };
    expect(NEUTRAL_DESK_RULES.modality.sceneChangeDeskOnly).toBe(false);
    expect(judgeTheme(theme, { ...base, confidence: 0.99 })).toEqual({
      outcome: "refused",
      note: SCENE_CHANGE.en,
      notePt: SCENE_CHANGE.pt,
      goTo: "same",
    });
    expect(SCENE_CHANGE.en).toBe(
      "Your video changes scene (a second wave or a cut). Send one continuous wave only and resubmit.",
    );
    expect(SCENE_CHANGE.pt).toBe(
      "Seu vídeo muda de cena (uma segunda onda ou um corte). Envie só uma onda contínua e reenvie.",
    );
    expect(judgeTheme(theme, { ...base, confidence: 0.4 }).outcome).toBe("uncertain");
  });
});

describe("submission warning and Art. 38", () => {
  it("lists what the video must not contain, in English and Portuguese", () => {
    const en = renderToStaticMarkup(createElement(SubmissionWarning, { locale: "en" }));
    const pt = renderToStaticMarkup(createElement(SubmissionWarning, { locale: "pt" }));
    for (const line of [
      "Human voice",
      "published muted",
      "one place when it was at another",
      "not ridden in this season",
      "Two or more waves",
      "Another surfer",
      "AI treatment",
      "including a ban",
    ]) {
      expect(en).toContain(line);
    }
    for (const line of ["Voz humana", "publicado mudo", "Duas ou mais ondas", "Outro surfista", "IA", "banimento"]) {
      expect(pt).toContain(line);
    }
    const enter = readFileSync("app/enter/page.tsx", "utf8");
    expect(enter).toContain("SubmissionWarning");
    expect(enter).toContain("md:grid-cols-[minmax(0,1fr)_18rem]");
    expect(readFileSync("app/pt/enter/page.tsx", "utf8")).toContain('from "../../enter/page"');
  });

  it("adds the circumvention penalty to Art. 38 and the surfer rights paraphrase", () => {
    const constitution = readFileSync("content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md", "utf8");
    expect(constitution).toContain("Trying to circumvent the platform's checks is subject to penalty");
    expect(constitution).toContain("two or more waves in the same file");
    expect(constitution).toContain("banned from the platform for one year");
    expect(constitution).toContain("Open, Masters 40+, 50+, 60+, sub-18 and sub-15");
    const rights = readFileSync("components/RulesRights.tsx", "utf8");
    expect(rights).toContain("Trying to circumvent the platform");
    expect(rights).toContain("Tentar contornar as verificações da plataforma");
  });
});
