import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/locale/route";
import {
  isPrefetchRequest,
  keepPtPath,
  portugueseJudgeRewrite,
  signInHref,
  localeFromRoute,
  localeSwitchTarget,
  shouldSetAuthLocaleCookie,
  shouldSetLocaleCookie,
} from "@/lib/locale-path";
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
    expect(localeSwitchTarget("/my-waves", "pt")).toBe("/pt/my-waves");
    expect(localeSwitchTarget("/pt/my-waves", "en")).toBe("/my-waves");
    expect(keepPtPath("/my-waves", "pt")).toBe("/pt/my-waves");
    expect(keepPtPath("/profile", "pt")).toBe("/pt/profile");
    expect(keepPtPath("/profile", "en")).toBe("/profile");
    expect(localeSwitchTarget("/profile", "pt")).toBe("/pt/profile");
    expect(localeSwitchTarget("/profile", "en")).toBe("/profile");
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
    expect(switched.headers.get("location")).toBe("http://localhost/guardian/delete?token=abc");
    expect(switched.headers.get("set-cookie")).toContain("gsr-locale=en");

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

describe("sign-in locale", () => {
  it("sets the cookie from a /pt sign-up post and never from a prefetch", () => {
    expect(shouldSetAuthLocaleCookie(new Headers({ "next-url": "/pt/sign-up" }))).toBe(true);
    expect(shouldSetAuthLocaleCookie(new Headers({ referer: "https://gsr.surf/sign-in" }))).toBe(false);
    expect(shouldSetAuthLocaleCookie(new Headers({ "next-url": "/sign-in" }))).toBe(false);
    expect(shouldSetAuthLocaleCookie(new Headers({ "x-gsr-locale": "pt" }))).toBe(true);
    expect(shouldSetAuthLocaleCookie(new Headers({ "next-url": "/pt/sign-up", "next-router-prefetch": "1" }))).toBe(false);
    expect(shouldSetAuthLocaleCookie(new Headers({ "x-gsr-locale": "pt", purpose: "prefetch" }))).toBe(false);
    expect(localeFromRoute(new Headers({ "next-url": "/pt/guardian/accept?token=abc" }))).toBe("pt");
    expect(localeFromRoute(new Headers({ "next-url": "/guardian/accept?token=abc" }))).toBe("en");
    expect(keepPtPath("/guardian/accept?done=1", "pt")).toBe("/pt/guardian/accept?done=1");
    expect(keepPtPath("/guardian/delete?done=1", "pt")).toBe("/pt/guardian/delete?done=1");
    expect(keepPtPath("/guardian/manage?token=abc&done=revoked", "pt")).toBe("/pt/guardian/manage?token=abc&done=revoked");
    expect(keepPtPath("/judge", "pt")).toBe("/judge");
    expect(portugueseJudgeRewrite("/pt/judge")).toBe("/judge");
    expect(portugueseJudgeRewrite("/pt/judge/ballot")).toBe("/judge/ballot");
    expect(portugueseJudgeRewrite("/pt/ranking")).toBeNull();
    expect(signInHref({ pathname: "/pt/enter", cookie: undefined })).toBe("/sign-in");
    expect(signInHref({ pathname: "/judge", cookie: "pt" })).toBe("/sign-in");
    expect(signInHref({ pathname: "/judge", referer: "https://gsr.surf/pt" })).toBe("/sign-in");
    expect(signInHref({ pathname: "/judge" })).toBe("/sign-in");
    expect(signInHref({ pathname: "/lineup", cookie: "pt" })).toBe("/sign-in");
    expect(signInHref({ pathname: "/enter", cookie: "pt" })).toBe("/sign-in");
    expect(signInHref({ pathname: "/enter" })).toBe("/sign-in");
    expect(signInHref({ pathname: "/enter", acceptLanguage: "pt-BR,pt;q=0.9,en;q=0.8" })).toBe("/sign-in");
    expect(signInHref({ pathname: "/enter", acceptLanguage: "en-US,en;q=0.9,pt;q=0.8" })).toBe("/sign-in");
    expect(signInHref({ pathname: "/enter", cookie: "en", acceptLanguage: "pt-BR" })).toBe("/sign-in");
    expect(signInHref({ pathname: "/enter", cookie: "en", referer: "https://gsr.surf/pt" })).toBe("/sign-in");
    expect(readFileSync("app/sign-in/page.tsx", "utf8")).toContain("getLocale");
    expect(readFileSync("app/actions/guardian.ts", "utf8")).not.toContain('formData.get("locale")');
    expect(readFileSync("app/guardian/manage/page.tsx", "utf8")).toContain("notFound()");
    expect(readFileSync("app/guardian/accept/page.tsx", "utf8")).toContain("notFound()");
    expect(readFileSync("app/guardian/delete/page.tsx", "utf8")).toContain("notFound()");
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
