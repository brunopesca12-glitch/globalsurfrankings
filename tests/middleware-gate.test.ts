import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth", () => ({
  default: () => ({
    auth: () => new Response(null, { status: 200 }),
  }),
}));

import middleware, { config } from "../middleware";

const GATED = [
  "/",
  "/pt",
  "/favicon.ico",
  "/_next/static/x.js",
  "/robots.txt",
  "/api/health",
  "/api/cron",
  "/api/cron/does-not-exist",
  "/api/cron/monday-verdict/extra",
  "/sitemap.xml",
  "/opengraph-image",
  "/icon",
];

function call(pathname: string, authorization?: string) {
  const headers = new Headers();
  if (authorization) headers.set("authorization", authorization);
  const request = new NextRequest(new URL(pathname, "https://gsr.surf"), { headers });
  return middleware(request, {} as never);
}

describe("visitor gate middleware", () => {
  afterEach(() => {
    delete process.env.SITE_GATE_PASSWORD;
    delete process.env.SITE_GATE_USER;
  });

  it("matches every path, including the favicon and Next static files", () => {
    expect(config.matcher).toEqual(["/:path*"]);
    expect(config.matcher.join(" ")).not.toMatch(/favicon|_next\/static|_next\/image/);
  });

  it("returns 401 without a credential and lets the same paths through with one", async () => {
    process.env.SITE_GATE_PASSWORD = "preview-secret";
    process.env.SITE_GATE_USER = "gsr";
    const credential = `Basic ${btoa("gsr:preview-secret")}`;

    for (const pathname of GATED) {
      const denied = await call(pathname);
      expect(denied?.status, pathname).toBe(401);
      expect(denied?.headers.get("X-Robots-Tag"), pathname).toBe("noindex, nofollow");

      const allowed = await call(pathname, credential);
      expect(allowed?.status, pathname).not.toBe(401);
      expect(allowed?.headers.get("X-Robots-Tag"), pathname).toBe("noindex, nofollow");
    }
  });

  it("lets only the four exact cron routes past the visitor password", async () => {
    process.env.SITE_GATE_PASSWORD = "preview-secret";
    for (const pathname of [
      "/api/cron/monday-verdict",
      "/api/cron/purge-footage",
      "/api/cron/compliance",
      "/api/cron/purge-judge-access",
    ]) {
      const response = await call(pathname);
      expect(response?.status, pathname).not.toBe(401);
      expect(response?.headers.get("X-Robots-Tag"), pathname).toBe("noindex, nofollow");
    }
  });
});
