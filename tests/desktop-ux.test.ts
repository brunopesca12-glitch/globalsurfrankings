import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LeagueIndex } from "@/components/desktop/LeagueIndex";
import { HomeHero } from "@/components/desktop/HomeHero";
import {
  CREDIT_MODAL_EN,
  CREDIT_MODAL_PT,
  EMPTY_QUEUE_EN,
  JUDGING_RULE_EN,
  JUDGING_RULE_PT,
  PUBLIC_LOG_CARD_EN,
  PUBLIC_LOG_CARD_PT,
  SHOWCASE_SURFER,
  deskPhase,
  disagreeCopy,
  placeOrdinal,
  practiceFeedback,
} from "@/lib/desktop-ux";

const stack = [{ id: "a" }, { id: "b" }, { id: "c" }];

describe("pair walk", () => {
  it("requires a full watch of both waves, and a second watch of the new wave on pair 2", () => {
    const first = deskPhase(stack, 2, {});
    expect(first).toMatchObject({ kind: "watch", pair: 1, total: 2, neighborId: "a", rewatchIncoming: false });
    const second = deskPhase(stack, 2, { a: "neighbor" });
    expect(second).toMatchObject({ kind: "watch", pair: 2, total: 2, neighborId: "b", slot: "below", rewatchIncoming: true });
  });

  it("confirms when the answers match the slot", () => {
    expect(deskPhase(stack, 2, { a: "neighbor", b: "incoming" })).toEqual({ kind: "confirm", place: 2 });
  });

  it("walks down with no round cap and reuses the common neighbor", () => {
    const disagree = deskPhase(stack, 2, { a: "neighbor", b: "neighbor" });
    expect(disagree).toEqual({ kind: "disagree", picked: 2, implied: 3, reason: "below" });
    const reused = deskPhase(stack, 3, { a: "neighbor", b: "neighbor" });
    expect(reused).toMatchObject({ kind: "watch", neighborId: "c", rewatchIncoming: true });
    expect(deskPhase(stack, 3, { b: "neighbor", c: "incoming" })).toEqual({ kind: "confirm", place: 3 });
  });

  it("walks up when the new wave beats the wave above", () => {
    const disagree = deskPhase(stack, 3, { b: "incoming" });
    expect(disagree).toMatchObject({ kind: "disagree", implied: 2, reason: "above" });
    expect(disagreeCopy(disagree as Extract<typeof disagree, { kind: "disagree" }>, "en").move).toBe("Move it to 2nd and compare");
  });

  it("compares only one neighbor at the top or the bottom", () => {
    expect(deskPhase(stack, 1, {})).toMatchObject({ kind: "watch", total: 1, slot: "below", rewatchIncoming: false });
    expect(deskPhase(stack, 4, {})).toMatchObject({ kind: "watch", total: 1, slot: "above", neighborId: "c" });
  });

  it("places an empty list as #1 with no pair", () => {
    expect(deskPhase([], 1, {})).toEqual({ kind: "confirm", place: 1 });
    expect(placeOrdinal(3, "en")).toBe("3rd");
    expect(placeOrdinal(2, "pt")).toBe("2º");
  });
});

describe("screen copy", () => {
  it("uses the season credit line and the public-log sentence", () => {
    expect(CREDIT_MODAL_EN.body).toBe("You can submit one wave anytime this season. Ranking drops Monday 12:00 (UTC−03).");
    expect(CREDIT_MODAL_EN.body).not.toMatch(/this week/i);
    expect(CREDIT_MODAL_PT.body).toContain("nesta temporada");
    expect(EMPTY_QUEUE_EN.body).toContain("Friday 23:59 (UTC−03)");
    expect(PUBLIC_LOG_CARD_EN).toBe("Every judgment sealed, stamped, and open to inspection.");
    expect(PUBLIC_LOG_CARD_PT).toBe("Cada julgamento selado, datado e aberto à consulta.");
    expect(practiceFeedback(2, "en").title).toBe("YOU PUT IT 2ND.");
    expect(practiceFeedback(2, "en").reference).toBe("The reference place is 2nd too.");
  });

  it("keeps the forbidden words off the new screens and names a fictitious surfer", () => {
    const files = [
      "components/desktop/HomeHero.tsx",
      "components/desktop/JudgeQueue.tsx",
      "components/desktop/JudgeDoor.tsx",
      "components/desktop/LeagueIndex.tsx",
      "components/desktop/PracticeDesk.tsx",
      "components/desktop/PairwiseStage.tsx",
      "app/page.tsx",
      "app/pt/page.tsx",
      "app/league/page.tsx",
    ];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      for (const word of ["verificável", "auditável", "verifiable", "auditable", "can be checked"]) {
        expect(source.toLowerCase(), file).not.toContain(word);
      }
      expect(source, file).not.toMatch(/scaleX\(\s*-1|rotateY\(180|Bruno Pesca|Bruno Amaral/);
    }
    expect(SHOWCASE_SURFER).toBe("Nereu Valcora");
    expect(JUDGING_RULE_EN).toContain("watching the new wave again in full on the second pair");
    expect(JUDGING_RULE_PT).toContain("Conheço esse surfista / conflito de interesse");
    expect(JUDGING_RULE_PT).not.toMatch(/quórum|câmara|painel|mediana|prêmio/);
  });

  it("renders the league cards and the home hero in both languages", () => {
    const en = renderToStaticMarkup(createElement(LeagueIndex, { locale: "en" }));
    const pt = renderToStaticMarkup(createElement(LeagueIndex, { locale: "pt" }));
    expect(en).toContain("How it works");
    expect(en).toContain(PUBLIC_LOG_CARD_EN);
    expect(en).not.toMatch(/verifiable|auditable|can be checked/i);
    expect(pt).toContain(PUBLIC_LOG_CARD_PT);
    expect(pt).not.toMatch(/verificável|auditável/);
    const hero = renderToStaticMarkup(createElement(HomeHero, { locale: "en", clip: null, queueOpen: true }));
    expect(hero).toContain("WAVE BY WAVE, WEEK BY WEEK.");
    // The athlete name lives inside the enveloped video. The page does not paint a second caption on top.
    expect(hero).not.toContain("Nereu Valcora");
    expect(hero).not.toContain("Mateus Silva");
    expect(hero).not.toContain('data-testid="home-surfer"');
    expect(hero).not.toContain("<figcaption");
    expect(hero).toContain('href="/judge"');
    expect(hero).toContain("Watch how it works · 60 s");
    const playing = renderToStaticMarkup(
      createElement(HomeHero, {
        locale: "en",
        clip: { id: "gd93proofwave1", src: "/media/showcase/pool?id=gd93proofwave1" },
        queueOpen: true,
      }),
    );
    expect(playing).toContain('data-testid="home-pool-video"');
    expect(playing).not.toContain('data-testid="home-surfer"');
    expect(playing).not.toContain("<figcaption");
    expect(playing).not.toContain("Nereu Valcora");
    expect(playing).not.toContain("Mateus Silva");
    expect(playing).not.toContain("GD93");
    const closed = renderToStaticMarkup(createElement(HomeHero, { locale: "pt", clip: null, queueOpen: false }));
    expect(closed).toContain("Enviar sua onda");
    expect(closed).toContain('href="/pt/judge?intent=submit"');
  });
});

describe("constitution file", () => {
  it("matches the published SHA-256", () => {
    const bytes = readFileSync("content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md");
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(
      "caa7eab9c7c9e3aa4578d3dd57264c723be510caa90a58036fbae006f61aa7d7",
    );
    expect(bytes.length).toBe(26969);
    const text = bytes.toString("utf8");
    expect(text).toContain("watching both waves of each pair in full");
    expect(text).toContain("and gsr.surf.");
    expect(text).not.toContain("www.GlobalSurfRankings.com");
  });
});
