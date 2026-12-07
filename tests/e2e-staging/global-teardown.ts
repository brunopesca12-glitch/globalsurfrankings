import path from "node:path";
import { ARTIFACTS } from "./helpers";
import { formatScan, scanArtifacts } from "./artifact-secret-scan";

/**
 * Fails the run when any artifact contains the gate password or the gate user string
 * (Kai 07/12 18:43). Reports counts only.
 */
export default async function globalTeardown(): Promise<void> {
  const extra = (process.env.GSR_E2E_SCAN_EXTRA ?? "")
    .split(path.delimiter)
    .map((p) => p.trim())
    .filter(Boolean);
  const result = scanArtifacts(
    ARTIFACTS,
    {
      password: process.env.GSR_STAGING_GATE_PASSWORD ?? "",
      gateUser: process.env.GSR_STAGING_GATE_USER ?? "",
    },
    extra,
  );
  await recordDeploy();
  console.log(formatScan(result));
  if (result.passwordHits > 0 || result.gateUserHits > 0 || result.basicAuthHeaderKey > 0 || result.basicAuthTokens > 0) {
    throw new Error("Artifact scan failed: a gate credential or an Authorization header is in the artifacts (counts above).");
  }
}

/** Records which staging deployment the run hit (Kai: note the deploy SHA per run). */
async function recordDeploy(): Promise<void> {
  const base = process.env.GSR_E2E_BASE_URL ?? "https://staging.gsr.surf";
  const user = process.env.GSR_STAGING_GATE_USER ?? "";
  const password = process.env.GSR_STAGING_GATE_PASSWORD ?? "";
  try {
    const res = await fetch(`${base}/sign-in`, {
      headers: { authorization: `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}` },
    });
    const { mkdirSync, appendFileSync } = await import("node:fs");
    const path = await import("node:path");
    const { ARTIFACTS } = await import("./helpers");
    mkdirSync(ARTIFACTS, { recursive: true });
    appendFileSync(
      path.join(ARTIFACTS, "DEPLOY-detected.txt"),
      `${new Date().toISOString()} ${base} status=${res.status} x-vercel-id=${res.headers.get("x-vercel-id") ?? "-"} deployment=${res.headers.get("x-vercel-deployment-url") ?? "-"}\n`,
    );
  } catch {
    // Detection is best effort; DEPLOY.txt is written by hand before each run.
  }
}
