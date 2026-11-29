import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/locale/route";
import { isPrefetchRequest, localeSwitchTarget, shouldSetLocaleCookie } from "@/lib/locale-path";
import { GUARDIAN_VIDEO_LICENSE_PT, shownConsentText } from "@/lib/guardian";

describe("locale cookie", () => {
  it("is not written on prefetch or ordinary navigation", () => {
    expect(shouldSetLocaleCookie({ method: "GET", prefetch: false })).toBe(false);
    expect(shouldSetLocaleCookie({ method: "GET", prefetch: true })).toBe(false);
    expect(shouldSetLocaleCookie({ method: "POST", prefetch: true })).toBe(false);
    expect(shouldSetLocaleCookie({ method: "POST", prefetch: false })).toBe(true);
    expect(isPrefetchRequest(new Headers({ "next-router-prefetch": "1" }))).toBe(true);
    expect(isPrefetchRequest(new Headers({ purpose: "prefetch" }))).toBe(true);
    expect(isPrefetchRequest(new Headers({ "sec-purpose": "prefetch" }))).toBe(true);
    expect(isPrefetchRequest(new Headers())).toBe(false);
    expect(readFileSync("lib/auth.config.ts", "utf8")).not.toContain("cookies.set");
  });

  it("keeps the guardian token when the language changes", () => {
    expect(localeSwitchTarget("/guardian/delete?token=abc", "pt")).toBe("/pt/guardian/delete?token=abc");
    expect(localeSwitchTarget("/pt/guardian/delete?token=abc", "en")).toBe("/guardian/delete?token=abc");
    expect(localeSwitchTarget("/judge", "pt")).toBe("/judge");
  });

  it("sets the cookie only from the language switcher", async () => {
    const switched = await POST(
      new Request("http://localhost/api/locale", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ locale: "pt", next: "/guardian/delete?token=abc" }),
      }),
    );
    expect(switched.status).toBe(303);
    expect(switched.headers.get("location")).toBe("http://localhost/pt/guardian/delete?token=abc");
    expect(switched.headers.get("set-cookie")).toContain("gsr-locale=pt");

    const prefetched = await POST(
      new Request("http://localhost/api/locale", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", "next-router-prefetch": "1" },
        body: new URLSearchParams({ locale: "en", next: "/guardian/delete?token=abc" }),
      }),
    );
    expect(prefetched.status).toBe(405);
    expect(prefetched.headers.get("set-cookie")).toBeNull();
  });
});

describe("guardian consent text", () => {
  it("stores the Portuguese sentences when that is what was shown", () => {
    const shown = shownConsentText("pt");
    expect(shown).toContain(GUARDIAN_VIDEO_LICENSE_PT);
    expect(shown).toContain("Sou o responsável e aceito os Termos de uso");
    expect(shownConsentText("en")).toContain("I grant GSR a license");
  });
});
