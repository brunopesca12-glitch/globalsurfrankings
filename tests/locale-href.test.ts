import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { localeHref } from "@/lib/locale-path";

describe("localeHref", () => {
  it("sends a Portuguese visitor to the PT page when one exists", () => {
    expect(localeHref("/ranking", "/pt")).toBe("/pt/ranking");
    expect(localeHref("/about", "/pt/ranking")).toBe("/pt/about");
    expect(localeHref("/", "/pt/about")).toBe("/pt");
    expect(localeHref("/sign-in", "/pt")).toBe("/pt/sign-in");
    expect(localeHref("/sign-up", "/pt")).toBe("/pt/sign-up");
    expect(localeHref("/my-waves", "/pt")).toBe("/pt/my-waves");
    expect(localeHref("/profile", "/pt")).toBe("/pt/profile");
    expect(localeHref("/profile", "/pt", "pt")).toBe("/pt/profile");
    expect(localeHref("/profile", "/judge", "pt")).toBe("/pt/profile");
    // /judge and /lineup keep Portuguese through the cookie, not a /pt prefix.
    expect(localeHref("/ranking", "/judge", "pt")).toBe("/pt/ranking");
    expect(localeHref("/about", "/lineup", "pt")).toBe("/pt/about");
    expect(localeHref("/", "/profile", "pt")).toBe("/pt");
    expect(localeHref("/sign-in", "/lineup", "pt")).toBe("/pt/sign-in");
  });

  it("keeps the current URL when that screen has no Portuguese page", () => {
    expect(localeHref("/judge", "/pt")).toBe("/judge");
    expect(localeHref("/lineup", "/pt")).toBe("/lineup");
    expect(localeHref("/judge", "/profile", "pt")).toBe("/judge");
    expect(localeHref("/waves", "/pt")).toBe("/waves");
    expect(localeHref("/judge", "/pt")).not.toBe("/pt/judge");
  });

  it("leaves an English page on English URLs", () => {
    expect(localeHref("/ranking", "/about")).toBe("/ranking");
    expect(localeHref("/about", "/")).toBe("/about");
    expect(localeHref("/ranking", "/judge", "en")).toBe("/ranking");
    expect(localeHref("/profile", "/judge")).toBe("/profile");
  });

  it("remembers Portuguese only when a /pt page opens a screen with no twin", () => {
    const source = readFileSync("components/LocaleSwitch.tsx", "utf8");
    expect(source).toContain('action="/api/locale"');
    expect(source).toContain("useActiveLocale");
    expect(source).toContain("isPtPath(path) && !isPtPath(dest)");
    expect(source).toContain("cookie ?? active");
    expect(readFileSync("app/layout.tsx", "utf8")).toContain("<ActiveLocale");
    const header = readFileSync("components/Header.tsx", "utf8");
    // Profile opens the public athlete page; without an athlete profile it falls back to /profile (ordem 12/12 B).
    expect(header).toContain('"/profile"');
    expect(header).toContain("href={profileHref}");
    expect(header).toContain('"/judge"');
    expect(header).not.toContain("/pt/profile");
    expect(header).not.toContain("/pt/judge");
    expect(header).not.toContain("/pt/lineup");
  });
});
