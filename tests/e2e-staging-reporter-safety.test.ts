import { mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import config from "./e2e-staging/playwright.config";
import { formatScan, scanArtifacts } from "./e2e-staging/artifact-secret-scan";

/**
 * 07/12: Playwright's JSON reporter serialises the resolved config, `use.httpCredentials`
 * included, so the staging gate password landed in report files. The staging suite must never
 * use it, from the config or from a --reporter=json on the command line / CI.
 */
type Reporter = string | [string, unknown];

function reporterNames(reporter: unknown): string[] {
  if (!reporter) return [];
  if (typeof reporter === "string") return reporter.split(",").map((r) => r.trim());
  if (Array.isArray(reporter)) return (reporter as Reporter[]).map((r) => (Array.isArray(r) ? r[0] : r));
  return [];
}

/** Built-in reporters that copy config.use (and so httpCredentials) into their output. */
const CONFIG_DUMPING = new Set(["json"]);

describe("staging e2e reporter never writes the gate credentials", () => {
  it("config uses only reporters that do not serialise config.use", () => {
    const names = reporterNames(config.reporter);
    expect(names.length).toBeGreaterThan(0);
    expect(names.filter((n) => CONFIG_DUMPING.has(n))).toEqual([]);
  });

  it("keeps trace, video and screenshot off on gated steps", () => {
    expect(config.use?.trace).toBe("off");
    expect(config.use?.video).toBe("off");
    expect(config.use?.screenshot).toBe("off");
  });

  it("no npm script or workflow runs the staging suite with --reporter=json", () => {
    const pkg = JSON.parse(readFileSync(path.resolve(__dirname, "../package.json"), "utf8")) as { scripts?: Record<string, string> };
    const scripts = Object.entries(pkg.scripts ?? {}).filter(([, cmd]) => cmd.includes("e2e-staging"));
    expect(scripts.length).toBeGreaterThan(0);
    for (const [name, cmd] of scripts) {
      expect(/--reporter[ =]+[^\s]*\bjson\b/.test(cmd), `script ${name}`).toBe(false);
    }
    let workflow = "";
    try {
      const dir = path.resolve(__dirname, "../.github/workflows");
      workflow = readdirSync(dir).map((f) => readFileSync(path.join(dir, f), "utf8")).join("\n");
    } catch {
      workflow = "";
    }
    for (const line of workflow.split("\n").filter((l) => l.includes("e2e-staging"))) {
      expect(/--reporter[ =]+[^\s]*\bjson\b/.test(line), line.trim()).toBe(false);
    }
  });
});

describe("artifact scan catches the gate credentials without printing them", () => {
  function fixture(files: Record<string, string>): string {
    const dir = mkdtempSync(path.join(tmpdir(), "gsr-scan-"));
    for (const [name, body] of Object.entries(files)) {
      const full = path.join(dir, name);
      mkdirSync(path.dirname(full), { recursive: true });
      writeFileSync(full, body);
    }
    return dir;
  }
  const secrets = { password: "pw-fixture-7Q", gateUser: "gateuser-fixture-Z9" };

  it("counts password and gate user hits and files, and skips images", () => {
    const dir = fixture({
      "results.xml": "<testsuite/>",
      "http-media.jsonl": '{"path":"/media/entries/x","status":206}\n',
      "screens/a.png": "not scanned",
      "test-output/err/error-context.md": `page title "${secrets.gateUser} · Global" path /tmp/${secrets.gateUser}-p0`,
      "test-output/err/cred.md": `basic ${secrets.gateUser}:${secrets.password}`,
      "leak.txt": `httpCredentials password ${secrets.password}`,
    });
    const r = scanArtifacts(dir, secrets);
    expect(r.scanned).toBe(5);
    expect(r.skippedBinary).toBe(1);
    expect(r.gateUserFiles).toBe(1);
    expect(r.gateUserHits).toBe(1);
    expect(r.passwordFiles).toBe(2);
    expect(r.passwordHits).toBe(2);
    const line = formatScan(r);
    expect(line).not.toContain(secrets.password);
    expect(line).not.toContain(secrets.gateUser);
  });

  it("flags a recorded Authorization header and is clean on clean artifacts", () => {
    const dirty = fixture({ "trace.txt": `{"headers":{"authorization":"Basic ${Buffer.from(`${secrets.gateUser}:${secrets.password}`).toString("base64")}"}}` });
    expect(scanArtifacts(dirty, secrets).basicAuthHeaderKey).toBe(1);
    expect(scanArtifacts(dirty, secrets).gateUserHits).toBeGreaterThanOrEqual(1);
    const clean = fixture({ "results.xml": "<testsuite tests=\"20\"/>", "http-media.jsonl": '{"status":206}' });
    const r = scanArtifacts(clean, secrets);
    expect(r.passwordHits + r.gateUserHits + r.basicAuthHeaderKey).toBe(0);
  });

  it("also scans extra files such as the shell log of the run", () => {
    const dir = fixture({ "results.xml": "<x/>" });
    const log = path.join(fixture({ "run.log": `password: ${secrets.password}` }), "run.log");
    expect(scanArtifacts(dir, secrets, [log]).passwordHits).toBe(1);
  });

  it("the staging config runs the scan after the run", () => {
    expect(String(config.globalTeardown)).toContain("global-teardown");
  });
});

describe("the gate user string is only a leak when it is part of a credential", () => {
  const secrets = { password: "pw-fixture-7Q", gateUser: "gateuser-fixture-Z9" };
  it("ignores the site name in page text and paths", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "gsr-scan-"));
    const u = secrets.gateUser;
    writeFileSync(path.join(dir, "site.md"), `title "${u} is the site" /tmp/${u}-p0 ${u}.surf ${u}_E2E_UPLOAD`);
    expect(scanArtifacts(dir, secrets).gateUserHits).toBe(0);
  });
});

describe("password inside a longer word", () => {
  const secrets = { password: "pwfix", gateUser: "gateuser-fixture-Z9" };
  it("is reported separately and does not fail the scan", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "gsr-scan-"));
    writeFileSync(path.join(dir, "titles.txt"), "topwfixture xp9 12 › pwfixable");
    const r = scanArtifacts(dir, secrets);
    expect(r.passwordHits).toBe(0);
    expect(r.passwordEmbeddedInWords).toBe(2);
    writeFileSync(path.join(dir, "leak.txt"), "password=pwfix");
    expect(scanArtifacts(dir, secrets).passwordHits).toBe(1);
  });
});
