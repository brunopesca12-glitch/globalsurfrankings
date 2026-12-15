import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { THEMES } from "@/lib/catalogue";
import { copy } from "@/lib/i18n";
import { circuitClock } from "@/lib/season-clock";
import {
  SUB_RANKING_HONORS_EN,
  SUB_RANKING_HONORS_PT,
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
          // "Wave Pool Ride of the Week" is the official column-2 name approved by Bruno on 15/12 14:08 and written in
          // the new Art. 32 (15/12 15:00); only that phrase is allowed, a bare "Wave Pool" stays retired.
          const checked = phrase === "Wave Pool" ? line.replaceAll("Wave Pool Ride", "") : line;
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
    const allowed = new Set(["preseason", "Preseason 2026", "Pré-temporada · staging"]);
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

  it("names the seventh modality Pool Ride in both languages", () => {
    const pool = THEMES.find((theme) => theme.slug === "wave-pool");
    expect(pool?.name).toBe("Pool Ride");
    expect(pool?.namePt).toBe("Pool Ride");
    expect(pool?.note).toBe("Pool rides only.");
    expect(copy("en").enterLead).toContain("Pool Ride counts as its own modality.");
    expect(copy("pt").enterLead).toContain("Pool Ride conta como a própria modalidade.");
    expect(copy("en").hashboards).toBe("Sub-rankings");
    expect(copy("pt").hashboards).toBe("Sub-rankings");
  });

  it("describes a sub-ranking with the Art. 22 honors and the Art. 35 seal", () => {
    expect(SUB_RANKING_HONORS_EN).toBe(
      "Every sub-ranking shows two recurring honors: its champion — the best result of the period — and its most active surfer — the most valid waves in the month. One rewards quality; the other, paddling.",
    );
    expect(SUB_RANKING_SEAL_EN).toBe(
      "Whoever founds a sub-ranking — of a spot, a group, a company — receives a perpetual seal on it and on their profile.",
    );
    expect(SUB_RANKING_HONORS_PT).toContain("surfista mais ativo");
    expect(SUB_RANKING_HONORS_PT).toContain("melhor resultado do período");
    expect(SUB_RANKING_SEAL_PT).toContain("selo perpétuo");
    for (const locale of ["en", "pt"] as const) {
      const text = subRankingCopy(locale);
      expect(text.lead).toContain(locale === "pt" ? SUB_RANKING_HONORS_PT : SUB_RANKING_HONORS_EN);
      expect(text.lead).toContain(locale === "pt" ? SUB_RANKING_SEAL_PT : SUB_RANKING_SEAL_EN);
      expect(text.tagLead("Best Tube")).toContain(locale === "pt" ? SUB_RANKING_HONORS_PT : SUB_RANKING_HONORS_EN);
      expect(`${text.lead} ${text.tagLead("Best Tube")}`).not.toMatch(/paid apart|pago à parte|pago a parte/i);
      expect(text.listTitle).toBe("Sub-rankings");
    }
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
