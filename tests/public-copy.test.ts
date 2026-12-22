import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { THEMES } from "@/lib/catalogue";
import { copy } from "@/lib/i18n";
import { circuitClock } from "@/lib/season-clock";
import {
  SUB_RANKING_ART22_EN,
  SUB_RANKING_ART22_PT,
  SUB_RANKING_SEAL_EN,
  SUB_RANKING_SEAL_PT,
  subRankingCopy,
} from "@/lib/sub-ranking-copy";

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...walk(path));
    else if (/\.(ts|tsx)$/.test(name)) out.push(path);
  }
  return out;
}

const SOURCES = ["app", "components", "lib"].flatMap(walk);

/** Phrases that must not remain in app, components, or lib, including identifiers. */
const RETIRED = [
  "Wave Pool",
  "Nothing is paid apart",
  "nothing is paid apart",
  "permanent ban",
  "Permanent ban",
  "banimento permanente",
  "pré-temporada",
  "pre-season",
  "Preseason is not open yet",
];

function quotedStrings(line: string): string[] {
  return line.match(/(["'`])(?:\\.|(?!\1)[\s\S])*\1/g) ?? [];
}

describe("constitution public copy", () => {
  it("removes the retired phrases from app, components, and lib", () => {
    const hits: string[] = [];
    for (const file of SOURCES) {
      const lines = readFileSync(file, "utf8").split("\n");
      lines.forEach((line, index) => {
        for (const phrase of RETIRED) {
          // "Wave Pool Tube of the Week" is the official column-2 name approved by Bruno on 15/12 14:08 and written in
          // the new Art. 32 (15/12 15:00); only that phrase is allowed, a bare "Wave Pool" stays retired.
          const checked = phrase === "Wave Pool" ? line.replaceAll("Wave Pool Tube", "") : line;
          if (checked.includes(phrase)) hits.push(`${file}:${index + 1} ${phrase}`);
        }
      });
    }
    expect(hits).toEqual([]);
  });

  it("keeps Hashboard only on the page function names", () => {
    const hits: string[] = [];
    for (const file of SOURCES) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, index) => {
          if (line.includes("Hashboard")) hits.push(`${file}:${index + 1}:${line.trim()}`);
        });
    }
    expect(hits).toHaveLength(2);
    for (const hit of hits) expect(hit).toMatch(/function Hashboards?Page\(/);
  });

  it("keeps preseason out of user-facing strings", () => {
    // "Pré-temporada · staging": staging-only /rankings label behind GSR_STAGING_RANKING_SEASON_ZERO,
    // never shown on production (lib/staging-ranking-view.ts). Kai 07/12 09:58.
    const allowed = new Set(["preseason", "Preseason 2026", "Preseason · staging", "Pré-temporada · staging"]);
    const hits: string[] = [];
    for (const file of SOURCES) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, index) => {
          for (const quoted of quotedStrings(line)) {
            const inner = quoted.slice(1, -1);
            const prose = inner.replace(/\bPRESEASON\b/g, "");
            if (!/preseason|pré-temporada|pre-season/i.test(prose)) continue;
            if (allowed.has(inner)) continue;
            hits.push(`${file}:${index + 1}:${inner}`);
          }
        });
    }
    expect(hits).toEqual([]);
  });

  it("names the seventh modality Pool Tube in both languages", () => {
    const pool = THEMES.find((theme) => theme.slug === "pool-tube");
    expect(pool?.name).toBe("Pool Tube");
    expect(pool?.namePt).toBe("Tubo de Piscina");
    expect(pool?.note).toContain("wave pool");
    expect(copy("en").enterLead).toContain("Pool Tube counts as its own modality.");
    expect(copy("pt").enterLead).toContain("Pool Tube conta como a própria modalidade.");
    expect(copy("en").hashboards).toBe("Sub-rankings");
    expect(copy("pt").hashboards).toBe("Sub-rankings");
  });

  it("describes a sub-ranking with Art. 22 and the Art. 35 seal", () => {
    expect(SUB_RANKING_ART22_EN).toBe(
      "Any athlete may join a sub-ranking that already exists, or found a new one. A new sub-ranking is not created under a name that already exists: the athlete joins the existing one.",
    );
    expect(SUB_RANKING_SEAL_EN).toBe(
      "Whoever founds a sub-ranking — of a spot, a group, a company — receives a perpetual seal on it and on their profile.",
    );
    expect(SUB_RANKING_SEAL_PT).toContain("selo perpétuo");
    const en = subRankingCopy("en");
    expect(en.lead).toContain(SUB_RANKING_ART22_EN);
    expect(en.lead).toContain(SUB_RANKING_SEAL_EN);
    expect(en.tagLead("Best Tube")).toContain(SUB_RANKING_ART22_EN);
    expect(`${en.lead} ${en.tagLead("Best Tube")}`).not.toMatch(/most active surfer|paddling|champion —/);
    expect(SUB_RANKING_ART22_PT).toBe(
      "Qualquer atleta pode entrar em um sub-ranking que já existe, ou fundar um novo. Um sub-ranking novo não é criado com um nome que já existe: o atleta entra no que já existe.",
    );
    const pt = subRankingCopy("pt");
    expect(pt.lead).toContain(SUB_RANKING_ART22_PT);
    expect(pt.lead).toContain(SUB_RANKING_SEAL_PT);
    expect(pt.tagLead("Best Tube")).toContain(SUB_RANKING_ART22_PT);
    expect(`${pt.lead} ${pt.tagLead("Best Tube")}`).not.toMatch(/surfista mais ativo|honras recorrentes|a remada/);
    expect(`${en.lead} ${pt.lead}`).not.toMatch(/paid apart|pago à parte|pago a parte/i);
    expect(en.listTitle).toBe("Sub-rankings");
    expect(pt.listTitle).toBe("Sub-rankings");
  });

  it("calls December 2026 a closed test in the public clock", () => {
    for (const locale of ["en", "pt"] as const) {
      const december = circuitClock(new Date("2026-12-15T15:00:00.000Z"), undefined, locale);
      const before = circuitClock(new Date("2026-10-19T12:00:00.000Z"), undefined, locale);
      const label = locale === "pt" ? "teste fechado" : "closed test";
      expect(december.headline.toLowerCase()).toContain(label);
      expect(december.detail.toLowerCase()).toContain(label);
      expect(before.detail.toLowerCase()).toContain(label);
      for (const clock of [december, before]) {
        expect(`${clock.headline} ${clock.detail}`.toLowerCase()).not.toMatch(/preseason|pré-temporada|pre-season/);
      }
    }
  });
});
