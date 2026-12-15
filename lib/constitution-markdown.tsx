import { createElement, type ReactNode } from "react";

/**
 * Renders the official Constitution markdown. Only syntax is interpreted: headings, emphasis,
 * ordered and unordered lists, pipe tables, hard line breaks, and a --- divider. Words, numbers,
 * symbols and punctuation stay as written. No HTML from the file is trusted; text is React text.
 */

function inline(text: string, key: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    if (match[1] !== undefined) {
      nodes.push(createElement("strong", { key: `${key}-s${index}`, className: "font-semibold text-ink" }, match[1]));
    } else {
      nodes.push(createElement("em", { key: `${key}-e${index}` }, match[2]));
    }
    last = match.index + match[0].length;
    index += 1;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function isHeading(line: string): boolean {
  return /^#{1,3} /.test(line);
}

function isRule(line: string): boolean {
  return line.trim() === "---";
}

function isTable(line: string): boolean {
  return line.trim().startsWith("|");
}

function isOrdered(line: string): boolean {
  return /^\d+\. /.test(line);
}

function isBullet(line: string): boolean {
  return /^[-] /.test(line);
}

function tableCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isSeparator(line: string): boolean {
  return tableCells(line).every((cell) => /^:?-+:?$/.test(cell));
}

function paragraph(lines: string[], key: string): ReactNode {
  const children: ReactNode[] = [];
  lines.forEach((line, index) => {
    const hard = / {2,}$/.test(line);
    const text = line.replace(/ {2,}$/, "");
    children.push(...inline(text, `${key}-${index}`));
    if (hard && index < lines.length - 1) children.push(createElement("br", { key: `${key}-br${index}` }));
    else if (!hard && index < lines.length - 1) children.push(" ");
  });
  return createElement("p", { key, className: "mt-3 leading-relaxed text-ink/80" }, children);
}

function heading(line: string, key: string): ReactNode {
  const level = /^#+/.exec(line)![0].length;
  const text = line.replace(/^#{1,3} /, "");
  const tag = level === 1 ? "h1" : level === 2 ? "h2" : "h3";
  const className =
    level === 1
      ? "mt-6 font-serif text-4xl text-ink"
      : level === 2
        ? "mt-10 font-serif text-3xl text-ink"
        : "mt-8 text-2xl font-semibold leading-snug text-ink";
  return createElement(tag, { key, className }, inline(text, key));
}

function list(lines: string[], ordered: boolean, key: string): ReactNode {
  const items = lines.map((line, index) => {
    const text = ordered ? line.replace(/^\d+\. /, "") : line.replace(/^- /, "");
    return createElement(
      "li",
      { key: `${key}-${index}` },
      inline(text, `${key}-${index}`),
    );
  });
  return createElement(
    ordered ? "ol" : "ul",
    {
      key,
      className: `mt-3 ${ordered ? "list-decimal" : "list-disc"} space-y-2 pl-5 leading-relaxed text-ink/80`,
    },
    items,
  );
}

function table(lines: string[], key: string): ReactNode {
  const rows = lines.filter((line) => !isSeparator(line)).map(tableCells);
  const [head, ...body] = rows;
  const cell = (tag: "th" | "td", value: string, cellKey: string) =>
    createElement(
      tag,
      {
        key: cellKey,
        className:
          tag === "th"
            ? "border border-line px-3 py-2 align-top font-semibold text-ink"
            : "border border-line px-3 py-2 align-top",
      },
      value ? inline(value, cellKey) : "",
    );
  return createElement(
    "div",
    { key, className: "mt-3 max-w-full overflow-x-auto" },
    createElement(
      "table",
      { className: "w-full border-collapse text-left text-sm leading-relaxed text-ink/80" },
      createElement(
        "thead",
        null,
        createElement(
          "tr",
          null,
          head.map((value, index) => cell("th", value, `${key}-h${index}`)),
        ),
      ),
      createElement(
        "tbody",
        null,
        body.map((row, rowIndex) =>
          createElement(
            "tr",
            { key: `${key}-r${rowIndex}` },
            row.map((value, index) => cell("td", value, `${key}-r${rowIndex}c${index}`)),
          ),
        ),
      ),
    ),
  );
}

export function renderConstitution(source: string): ReactNode[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;
  let block = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (line.trim() === "") {
      index += 1;
      continue;
    }
    const key = `c${block}`;
    block += 1;
    if (isRule(line)) {
      blocks.push(createElement("hr", { key, className: "my-8 border-0 border-t border-line" }));
      index += 1;
      continue;
    }
    if (isHeading(line)) {
      blocks.push(heading(line, key));
      index += 1;
      continue;
    }
    if (isTable(line)) {
      const group: string[] = [];
      while (index < lines.length && isTable(lines[index])) {
        group.push(lines[index]);
        index += 1;
      }
      blocks.push(table(group, key));
      continue;
    }
    if (isOrdered(line) || isBullet(line)) {
      const ordered = isOrdered(line);
      const group: string[] = [];
      const take = ordered ? isOrdered : isBullet;
      while (index < lines.length && take(lines[index])) {
        group.push(lines[index]);
        index += 1;
      }
      blocks.push(list(group, ordered, key));
      continue;
    }
    const group: string[] = [];
    while (
      index < lines.length &&
      lines[index].trim() !== "" &&
      !isHeading(lines[index]) &&
      !isRule(lines[index]) &&
      !isTable(lines[index]) &&
      !isOrdered(lines[index]) &&
      !isBullet(lines[index])
    ) {
      group.push(lines[index]);
      index += 1;
    }
    blocks.push(paragraph(group, key));
  }
  return blocks;
}
