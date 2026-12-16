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

function visibleText(block: string): string {
  const spaced = block
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|h1|h2|h3|li|div|tr|th|td|ol|ul|table|thead|tbody|section|hr)\b[^>]*>/gi, " ")
    .replace(/<(p|h1|h2|h3|li|div|tr|th|td|ol|ul|table|thead|tbody|section|hr)\b[^>]*>/gi, " ");
  return decodeText(spaced.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
}

/** Official file with only markdown syntax removed: headings, emphasis, lists, tables, the divider. */
function proseFromOfficial(source: string): string {
  const kept: string[] = [];
  for (const line of source.replace(/\r\n/g, "\n").split("\n")) {
    const trimmed = line.replace(/[ \t]+$/, "");
    if (trimmed.trim() === "---") continue;
    if (trimmed.trim().startsWith("|") && tableCells(trimmed).every((cell) => /^:?-+:?$/.test(cell))) continue;
    let text = trimmed.replace(/^#{1,3} /, "");
    if (/^\d+\. /.test(text)) text = text.replace(/^\d+\. /, "");
    else if (/^- /.test(text)) text = text.replace(/^- /, "");
    if (text.trim().startsWith("|")) {
      text = text.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").join(" ");
    }
    text = text.replace(/\*\*/g, "").replace(/\*/g, "");
    kept.push(text);
  }
  return kept.join(" ").replace(/\s+/g, " ").trim();
}

function firstMismatch(got: string, expected: string): string {
  let index = 0;
  while (index < got.length && index < expected.length && got[index] === expected[index]) index += 1;
  return `lengths ${got.length}/${expected.length} differ at ${index}: ${JSON.stringify(got.slice(index, index + 80))} vs ${JSON.stringify(expected.slice(index, index + 80))}`;
}

function tableCells(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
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
  "Um juiz menor de 18 anos nunca aparece pelo nome: a cédula aberta dele é mostrada no log público sob um código de juiz que não identifica a pessoa, com o conteúdo completo, para que qualquer pessoa possa auditar o ranking sem expor o menor.",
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
    expect(summary).not.toContain("(Bruno, 16/12 14:18)");
  });

  it("keeps the Portuguese summary and its article citations above the document", () => {
    const summary = pt.slice(0, pt.indexOf(ptBlock));
    for (const sentence of PT_SUMMARY) expect(summary, sentence).toContain(sentence);
    expect(summary).not.toContain(official.slice(0, 40));
    expect(summary).not.toContain("(Bruno, 16/12 14:18)");
  });

  it("renders the official file as formatted text, with only markdown syntax removed", () => {
    const expected = proseFromOfficial(official);
    const enVisible = visibleText(enBlock);
    const ptVisible = visibleText(ptBlock);
    expect(enVisible, firstMismatch(enVisible, expected)).toBe(expected);
    expect(ptVisible, firstMismatch(ptVisible, `${NOTICE} ${expected}`)).toBe(`${NOTICE} ${expected}`);
    for (const block of [enBlock, ptBlock]) {
      expect(block).not.toContain("###");
      expect(block).not.toContain("**");
      expect(block).not.toContain("|---|");
      expect(block).toContain("<h1");
      expect(block).toContain("THE GSR CONSTITUTION");
      expect(block).toContain("<h2");
      expect(block).toContain("<h3");
      expect(block).toContain("Art. 1 The league.");
      expect(block).toContain("<ol");
      expect(block).toContain("The League and Definitions");
      expect(block).toContain("<table");
      expect(block).toContain(">1,000</strong>");
      expect(block).toContain("<hr");
      expect(block).toContain("founded with a #tag");
      expect(block).toContain("≤1.5s");
      expect(block).toContain("UTC−03");
      expect(block).toContain("◆");
      expect(block).toContain("[d]");
    }
    expect(enBlock).not.toContain("<pre");
    expect(ptBlock).not.toContain("<pre");
  });

  it("puts Official text in English. immediately before the document on /pt/rules only", () => {
    expect(ptBlock).toContain(`${NOTICE}</p><div data-testid="official-constitution-body">`);
    expect(enBlock).not.toContain(NOTICE);
    expect(en).not.toContain(NOTICE);
    expect(pt.split(NOTICE).length - 1).toBe(1);
  });
});
