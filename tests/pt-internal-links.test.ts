import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { chromeLocale, hrefForLocale } from "@/lib/locale-path";
import { FOOTER_LINKS, HEADER_LINKS } from "@/lib/public-site";

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return filesUnder(full);
    return full.endsWith(".tsx") ? [full] : [];
  });
}

function bareInternalHrefs(source: string): string[] {
  return [...source.matchAll(/\bhref="(\/[^"]*)"/g)].map((match) => match[1] ?? "");
}

describe("Portuguese internal links", () => {
  it("keeps /pt on every internal href when the locale is Portuguese", () => {
    const links = [
      ...HEADER_LINKS.map((link) => link.href),
      ...FOOTER_LINKS.map((link) => link.href),
      "/enter",
      "/rules",
      "/ranking",
      "/my-waves",
      "/judge",
      "/profile",
    ];
    for (const href of links) {
      const dest = hrefForLocale(href, "pt");
      expect(dest.startsWith("/pt") || dest.startsWith("/api/")).toBe(true);
    }
    expect(hrefForLocale("/api/locale", "pt")).toBe("/api/locale");
    expect(hrefForLocale("/enter", "en")).toBe("/enter");
  });

  it("takes the frame from the URL, not the cookie, on /pt and English public pages", () => {
    expect(chromeLocale("/pt/ranking", "en")).toBe("pt");
    expect(chromeLocale("/pt/enter", "en")).toBe("pt");
    expect(chromeLocale("/pt", "en")).toBe("pt");
    expect(chromeLocale("/ranking", "pt")).toBe("en");
    expect(chromeLocale("/rules", "pt")).toBe("en");
    expect(chromeLocale("/judge", "pt")).toBe("pt");
    expect(chromeLocale("/judge", "en")).toBe("en");
  });

  it("has no bare internal href in the Portuguese page sources", () => {
    const sources = [...filesUnder("app/pt"), ...filesUnder("components/pt")];
    const offenders = sources.flatMap((file) =>
      bareInternalHrefs(readFileSync(file, "utf8"))
        .filter((href) => !href.startsWith("/pt") && !href.startsWith("/api/") && !href.startsWith("/_next"))
        .map((href) => `${file} ${href}`),
    );
    expect(offenders).toEqual([]);
  });
});
