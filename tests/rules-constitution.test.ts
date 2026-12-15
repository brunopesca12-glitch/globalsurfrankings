import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import RulesPage from "@/app/rules/page";
import { PtRules } from "@/components/pt/Pages";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

const OFFICIAL_PATH = "content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md";
const official = readFileSync(OFFICIAL_PATH, "utf8");
const NOTICE = "Official text in English.";

function html(node: ReactNode): string {
  return renderToStaticMarkup(createElement(() => node));
}

/** Undo the escapes React applies to text, so the comparison is against the file bytes as text. */
function decodeText(value: string): string {
  return value
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&");
}

function constitutionBlock(page: string): string {
  const marker = 'data-testid="official-constitution"';
  const at = page.indexOf(marker);
  expect(at, "official constitution block").toBeGreaterThan(-1);
  const open = page.lastIndexOf("<section", at);
  const close = page.indexOf("</section>", at);
  expect(open).toBeGreaterThan(-1);
  expect(close).toBeGreaterThan(at);
  return page.slice(open, close + "</section>".length);
}

function blockText(block: string): string {
  return decodeText(block.replace(/<[^>]+>/g, ""));
}

const EN_SUMMARY = [
  "The declaration (Art. 8).",
  "A false declaration under Art. 8",
  "Wave fraud (Art. 38).",
  "Multiple accounts (Art. 40).",
  "Defence procedure (Art. 41).",
  "under the rite of Art. 41",
  "Judge to be judged (Art. 17).",
  "No one judges their own ranking (Art. 15).",
  "Ties (Art. 15).",
  "Judging collusion (Art. 39).",
  "The ballot is opened at close (Art. 16).",
  "under Art. 31.",
  "Entry is free and will remain free.",
  "Event points are 1000 / 571 / 393",
];

const PT_SUMMARY = [
  "A declaração (Art. 8).",
  "nos termos do Art. 8",
  "Fraude de onda (Art. 38).",
  "Várias contas (Art. 40).",
  "Rito de defesa (Art. 41).",
  "pelo rito do Art. 41",
  "Julgar para ser julgado (Art. 17).",
  "Ninguém julga o próprio ranking (Art. 15).",
  "Vínculos (Art. 15).",
  "Conluio no julgamento (Art. 39).",
  "A cédula é aberta no encerramento (Art. 16).",
  "nos termos do Art. 31.",
  "Os pontos do evento seguem o Art. 19",
  "A inscrição é gratuita e continuará gratuita.",
];

describe("rules pages keep the summary and show the official constitution below it", () => {
  const en = html(createElement(RulesPage));
  const pt = html(createElement(PtRules));
  const enBlock = constitutionBlock(en);
  const ptBlock = constitutionBlock(pt);

  it("keeps the English summary and its article citations above the document", () => {
    const summary = en.slice(0, en.indexOf(enBlock));
    for (const sentence of EN_SUMMARY) expect(summary, sentence).toContain(sentence);
    expect(summary).not.toContain(NOTICE);
    expect(en).not.toContain(NOTICE);
  });

  it("keeps the Portuguese summary and its article citations above the document", () => {
    const summary = pt.slice(0, pt.indexOf(ptBlock));
    for (const sentence of PT_SUMMARY) expect(summary, sentence).toContain(sentence);
    expect(summary).not.toContain(official.slice(0, 40));
  });

  it("renders the official English file unchanged on /rules and /pt/rules", () => {
    expect(blockText(enBlock)).toBe(official);
    expect(blockText(ptBlock)).toBe(`${NOTICE}${official}`);
    expect(official.startsWith("GSR · GLOBAL SURF RANKINGS")).toBe(true);
    expect(official).toContain("### Art. 1 The league.");
    expect(official).toContain("### Art. 43 Season 1.");
  });

  it("puts Official text in English. immediately before the document on /pt/rules only", () => {
    const noticeAt = ptBlock.indexOf(NOTICE);
    const preAt = ptBlock.indexOf("<pre");
    expect(noticeAt).toBeGreaterThan(-1);
    expect(preAt).toBeGreaterThan(noticeAt);
    expect(ptBlock.slice(noticeAt + NOTICE.length, preAt).replace(/<[^>]+>/g, "")).toBe("");
    expect(pt.split(NOTICE).length - 1).toBe(1);
  });
});
