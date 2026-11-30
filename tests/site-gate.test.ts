import { afterEach, describe, expect, it } from "vitest";
import { decideSiteGate, siteGateResponse, skipsVisitorGate } from "@/lib/site-gate";

function basic(user: string, password: string): string {
  return `Basic ${btoa(`${user}:${password}`)}`;
}

describe("site gate", () => {
  afterEach(() => {
    delete process.env.SITE_GATE_PASSWORD;
    delete process.env.SITE_GATE_USER;
  });

  it("stays off when the password is unset or empty", () => {
    expect(decideSiteGate({ password: undefined, user: undefined, authorization: null })).toBe("off");
    expect(decideSiteGate({ password: "", user: "gsr", authorization: null })).toBe("off");
  });

  it("defaults the user to gsr and accepts that pair", () => {
    expect(decideSiteGate({ password: "preview-secret", user: undefined, authorization: null })).toBe("deny");
    expect(
      decideSiteGate({ password: "preview-secret", user: undefined, authorization: basic("gsr", "preview-secret") }),
    ).toBe("allow");
    expect(
      decideSiteGate({ password: "preview-secret", user: "", authorization: basic("gsr", "preview-secret") }),
    ).toBe("allow");
  });

  it("challenges with an HTTP-safe private-preview realm", () => {
    process.env.SITE_GATE_PASSWORD = "preview-secret";
    const response = siteGateResponse(null);
    const header = response?.headers.get("WWW-Authenticate") ?? "";
    expect(response?.status).toBe(401);
    expect(header).toContain('realm="GSR - private preview"');
    expect([...header].every((char) => char.charCodeAt(0) <= 255)).toBe(true);
    expect(response?.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  });

  it("honors SITE_GATE_USER and rejects a wrong password", () => {
    expect(
      decideSiteGate({ password: "preview-secret", user: "visitor", authorization: basic("visitor", "preview-secret") }),
    ).toBe("allow");
    expect(
      decideSiteGate({ password: "preview-secret", user: "visitor", authorization: basic("gsr", "preview-secret") }),
    ).toBe("deny");
    expect(
      decideSiteGate({ password: "preview-secret", user: "gsr", authorization: basic("gsr", "nope") }),
    ).toBe("deny");
  });

  it("skips only cron and a signed Blob callback", () => {
    expect(skipsVisitorGate("/api/cron/purge-footage", null)).toBe(true);
    expect(skipsVisitorGate("/api/cron/monday-verdict", null)).toBe(true);
    expect(skipsVisitorGate("/api/cron/compliance", null)).toBe(true);
    expect(skipsVisitorGate("/api/cron/purge-judge-access", null)).toBe(true);
    expect(skipsVisitorGate("/api/cron", null)).toBe(false);
    expect(skipsVisitorGate("/api/cron/does-not-exist", null)).toBe(false);
    expect(skipsVisitorGate("/api/cron/monday-verdict/extra", null)).toBe(false);
    expect(skipsVisitorGate("/api/cron/monday-verdict/", null)).toBe(false);
    expect(skipsVisitorGate("/api/video-upload", "v1,signature")).toBe(true);
    expect(skipsVisitorGate("/api/video-upload", null)).toBe(false);
    expect(skipsVisitorGate("/api/video-upload", "")).toBe(false);
    expect(skipsVisitorGate("/api/vision-probe", null)).toBe(false);
    expect(skipsVisitorGate("/", null)).toBe(false);
    expect(skipsVisitorGate("/favicon.ico", null)).toBe(false);
    expect(skipsVisitorGate("/_next/static/x.js", null)).toBe(false);
    expect(skipsVisitorGate("/_next/image/x", null)).toBe(false);
    expect(skipsVisitorGate("/robots.txt", null)).toBe(false);
    expect(skipsVisitorGate("/api/health", null)).toBe(false);
  });
});
