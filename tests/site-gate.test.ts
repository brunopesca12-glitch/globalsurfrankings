import { afterEach, describe, expect, it } from "vitest";
import { cronBearerMatches, decideSiteGate, literalCronPath, siteGateResponse, skipsVisitorGate } from "@/lib/site-gate";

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

  it("fails closed on a Vercel deployment with no password unless SITE_GATE_OPEN=1 (Plano v2 item 13)", () => {
    for (const deployment of ["preview", "production"]) {
      expect(decideSiteGate({ password: undefined, user: undefined, authorization: null, deployment })).toBe("deny");
      expect(decideSiteGate({ password: "", user: "gsr", authorization: basic("gsr", ""), deployment })).toBe("deny");
      expect(decideSiteGate({ password: "", user: undefined, authorization: null, deployment, open: "1" })).toBe("off");
    }
    expect(decideSiteGate({ password: undefined, user: undefined, authorization: null, deployment: "development" })).toBe("off");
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

  it("skips a cron route only for a literal path and a matching bearer", () => {
    const bearer = "Bearer cron-secret";
    for (const path of ["/api/cron/purge-footage", "/api/cron/monday-verdict", "/api/cron/compliance", "/api/cron/purge-judge-access", "/api/admin/backfill-hashes", "/api/admin/re-envelope"]) {
      expect(literalCronPath(path), path).toBe(true);
      expect(skipsVisitorGate(path, null, bearer, path, "cron-secret"), path).toBe(true);
      expect(skipsVisitorGate(path, null, null, path, "cron-secret"), path).toBe(false);
      expect(skipsVisitorGate(path, null, "Bearer wrong", path, "cron-secret"), path).toBe(false);
      expect(skipsVisitorGate(path, null, bearer, path, ""), path).toBe(false);
    }
    expect(cronBearerMatches("Bearer cron-secret", "cron-secret")).toBe(true);
    expect(cronBearerMatches("Bearer other", "cron-secret")).toBe(false);
    expect(cronBearerMatches("Bearer cron-secret", undefined)).toBe(false);
    const dirty = [
      "/api/cron",
      "/api/cron/does-not-exist",
      "/api/cron/monday-verdict/extra",
      "/api/cron/monday-verdict/",
      "/api/cron/./monday-verdict",
      "/api/cron/compliance/../monday-verdict",
      "//api/cron/monday-verdict",
      "/api/cron//monday-verdict",
      "/api/cron/%2e/monday-verdict",
      "/api/cron/%2E%2E/monday-verdict",
      "/api/cron/%2fmonday-verdict",
      "/api/cron/%2F/compliance",
      "/api/cron/%5c/monday-verdict",
      "/api/cron/%5Cmonday-verdict",
    ];
    for (const path of dirty) {
      expect(literalCronPath(path), path).toBe(false);
      expect(skipsVisitorGate("/api/cron/monday-verdict", null, bearer, path, "cron-secret"), path).toBe(false);
    }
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
