import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth", () => ({
  default: () => ({
    auth: (request: Request) => {
      if (request.headers.get("x-test-redirect") === "308") {
        return new Response(null, { status: 308, headers: { Location: "https://gsr.surf/pt" } });
      }
      return new Response(null, { status: 200 });
    },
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
  // Keep the request line. The URL parser would delete `.` and `..` before the test can see them.
  const previous = process.env.__NEXT_NO_MIDDLEWARE_URL_NORMALIZE;
  process.env.__NEXT_NO_MIDDLEWARE_URL_NORMALIZE = "1";
  try {
    const request = new NextRequest(`https://gsr.surf${pathname}`, { headers });
    return middleware(request, {} as never);
  } finally {
    if (previous === undefined) delete process.env.__NEXT_NO_MIDDLEWARE_URL_NORMALIZE;
    else process.env.__NEXT_NO_MIDDLEWARE_URL_NORMALIZE = previous;
  }
}

describe("visitor gate middleware", () => {
  afterEach(() => {
    delete process.env.SITE_GATE_PASSWORD;
    delete process.env.SITE_GATE_USER;
    delete process.env.CRON_SECRET;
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

  it("lets only a literal cron route with the cron bearer past the visitor password", async () => {
    process.env.SITE_GATE_PASSWORD = "preview-secret";
    process.env.CRON_SECRET = "cron-secret";
    const routes = ["/api/cron/monday-verdict", "/api/cron/purge-footage", "/api/cron/compliance", "/api/cron/purge-judge-access", "/api/admin/backfill-hashes", "/api/admin/re-envelope"];
    for (const pathname of routes) {
      const missing = await call(pathname);
      expect(missing?.status, pathname).toBe(401);
      expect(await missing?.text(), pathname).toBe("Authentication required.");

      const wrong = await call(pathname, "Bearer wrong");
      expect(wrong?.status, pathname).toBe(401);
      expect(await wrong?.text(), pathname).not.toContain("<");

      const allowed = await call(pathname, "Bearer cron-secret");
      expect(allowed?.status, pathname).not.toBe(401);
      expect(allowed?.headers.get("X-Robots-Tag"), pathname).toBe("noindex, nofollow");
    }

    const dirty = [
      "/api/cron/./monday-verdict",
      "/api/cron/compliance/../monday-verdict",
      "//api/cron/monday-verdict",
      "/api/cron//monday-verdict",
      "/api/cron/%2e/monday-verdict",
      "/api/cron/%2E%2E/purge-footage",
      "/api/cron/%2fcompliance",
      "/api/cron/%2F/compliance",
      "/api/cron/%5c/monday-verdict",
      "/api/cron/%5Cmonday-verdict",
    ];
    for (const pathname of dirty) {
      const denied = await call(pathname, "Bearer cron-secret");
      expect(denied?.status, pathname).toBe(401);
      const body = (await denied?.text()) ?? "";
      expect(body, pathname).toBe("Authentication required.");
      expect(body, pathname).not.toContain("_not-found");
      expect(body, pathname).not.toContain("<");
    }

    delete process.env.CRON_SECRET;
    const closed = await call("/api/cron/monday-verdict", "Bearer cron-secret");
    expect(closed?.status).toBe(401);
    expect(await closed?.text()).toBe("Authentication required.");
  });

  it("adds noindex to a 308 the gate lets through", async () => {
    process.env.SITE_GATE_PASSWORD = "preview-secret";
    const headers = new Headers({ authorization: `Basic ${btoa("gsr:preview-secret")}`, "x-test-redirect": "308" });
    const previous = process.env.__NEXT_NO_MIDDLEWARE_URL_NORMALIZE;
    process.env.__NEXT_NO_MIDDLEWARE_URL_NORMALIZE = "1";
    const request = new NextRequest("https://gsr.surf/pt", { headers });
    if (previous === undefined) delete process.env.__NEXT_NO_MIDDLEWARE_URL_NORMALIZE;
    else process.env.__NEXT_NO_MIDDLEWARE_URL_NORMALIZE = previous;
    const response = await middleware(request, {} as never);
    expect(response?.status).toBe(308);
    expect(response?.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  });
});
