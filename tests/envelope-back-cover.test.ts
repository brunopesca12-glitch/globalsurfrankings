import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("envelope back-cover copy", () => {
  it("says The best wave wins. and never the old surfer line", () => {
    const layers = readFileSync("lib/envelope-layers.tsx", "utf8");
    expect(layers).toContain("The best wave wins.");
    expect(layers).not.toContain("The best surfer wins.");
    const render = readFileSync("lib/envelope-render.ts", "utf8");
    expect(render).toContain("The best wave wins.");
    expect(render).not.toContain("The best surfer wins.");
  });
});

describe("plain login and the judge gate", () => {
  it("sends a signed-in visitor Home, and opens practice only from /judge for a non-admin", () => {
    const auth = readFileSync("app/actions/auth.ts", "utf8");
    const judge = readFileSync("app/judge/page.tsx", "utf8");
    const oauth = readFileSync("components/OAuthButtons.tsx", "utf8");
    expect(auth).toContain('safeCallback(String(formData.get("callbackUrl") ?? ""), "/")');
    expect(auth).not.toContain('safeCallback(String(formData.get("callbackUrl") ?? ""), "/judge")');
    expect(judge).toContain('user.role === "ADMIN"');
    expect(judge).toContain("/practice");
    expect(oauth).toContain('callbackUrl || (locale === "pt" ? "/pt" : "/")');
  });
});
