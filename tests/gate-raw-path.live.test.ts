import { spawn, type ChildProcess } from "node:child_process";
import http from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Runs against `next start`, not a mocked request. Node's http client sends the
 * path bytes as given, which is the same idea as curl --path-as-is. Enable with
 * GSR_LIVE_GATE=1 after a production build.
 */
const live = process.env.GSR_LIVE_GATE === "1";
const port = 3491;

function rawGet(path: string, headers: Record<string, string> = {}) {
  return new Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }>((resolve, reject) => {
    const req = http.request({ hostname: "127.0.0.1", port, path, method: "GET", headers }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () => {
        resolve({
          status: res.statusCode ?? 0,
          headers: res.headers,
          body: Buffer.concat(chunks).toString("utf8"),
        });
      });
    });
    req.on("error", reject);
    req.end();
  });
}

function assertPlainGate(result: { status: number; headers: http.IncomingHttpHeaders; body: string }, path: string) {
  expect(result.status, path).toBe(401);
  expect(result.body, path).toBe("Authentication required.");
  expect(result.headers["x-robots-tag"], path).toBe("noindex, nofollow");
  expect(result.body, path).not.toContain("<");
  expect(result.body, path).not.toContain("_next");
  expect(result.body, path).not.toContain("Off the board");
}

describe.skipIf(!live)("visitor gate against next start", () => {
  let child: ChildProcess | undefined;
  const logs: string[] = [];

  beforeAll(async () => {
    child = spawn("npx", ["next", "start", "-H", "127.0.0.1", "-p", String(port)], {
      env: {
        ...process.env,
        SITE_GATE_PASSWORD: "preview-secret",
        SITE_GATE_USER: "gsr",
        CRON_SECRET: "cron-secret",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    child.stdout?.on("data", (chunk: Buffer) => logs.push(String(chunk)));
    child.stderr?.on("data", (chunk: Buffer) => logs.push(String(chunk)));
    const started = Date.now();
    let lastError = "";
    while (Date.now() - started < 30_000) {
      try {
        await rawGet("/");
        return;
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }
    throw new Error(`${lastError}\n${logs.join("").slice(-2000)}`);
  }, 40_000);

  afterAll(() => {
    child?.kill("SIGTERM");
  });

  const dirty = [
    "/api/cron/./monday-verdict",
    "/api/cron/foo/../monday-verdict",
    "/api/cron/%2e/monday-verdict",
    "/./api/cron/monday-verdict",
  ];

  it("returns plain 401 for raw cron paths with and without the cron bearer", async () => {
    for (const path of dirty) {
      assertPlainGate(await rawGet(path), path);
      assertPlainGate(await rawGet(path, { authorization: "Bearer cron-secret" }), `${path} bearer`);
      assertPlainGate(await rawGet(path, { authorization: "Bearer wrong" }), `${path} wrong`);
    }
  }, 20_000);

  it("keeps the exact cron route on JSON and the visitor 401 off it", async () => {
    const blocked = await rawGet("/api/cron/monday-verdict");
    assertPlainGate(blocked, "/api/cron/monday-verdict");

    const allowed = await rawGet("/api/cron/monday-verdict", { authorization: "Bearer cron-secret" });
    expect(allowed.status).not.toBe(404);
    expect(allowed.headers["content-type"]).toMatch(/json/);
    expect(allowed.body).not.toContain("<html");
    expect(allowed.body).not.toContain("Off the board");
    expect(allowed.headers["x-robots-tag"]).toBe("noindex, nofollow");
  }, 20_000);

  it("still shows the app 404 to a visitor who has the password", async () => {
    const token = Buffer.from("gsr:preview-secret").toString("base64");
    const page = await rawGet("/not-a-real-page", { authorization: `Basic ${token}` });
    expect(page.status).toBe(404);
    expect(page.body).toContain("Off the board");
    expect(page.body).not.toContain("_next");
  }, 20_000);
});
