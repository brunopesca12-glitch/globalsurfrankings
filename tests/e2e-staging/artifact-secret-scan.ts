import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

/**
 * End-of-run scan of the staging e2e artifacts. Counts files and occurrences of the gate
 * credentials (read from the environment) without ever printing the values or the matching text.
 * Images cannot be text-searched, so they are counted separately as "not scanned".
 */
export type ScanResult = {
  scanned: number;
  skippedBinary: number;
  passwordFiles: number;
  passwordHits: number;
  gateUserFiles: number;
  gateUserHits: number;
  basicAuthHeaders: number;
};

const BINARY_EXT = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".mp4", ".mov", ".webm", ".zip"]);

function walk(dir: string, out: string[] = []): string[] {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of names) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function count(haystack: string, needle: string): number {
  if (!needle) return 0;
  let n = 0;
  let i = haystack.indexOf(needle);
  while (i !== -1) {
    n += 1;
    i = haystack.indexOf(needle, i + needle.length);
  }
  return n;
}

export function scanArtifacts(
  dir: string,
  secrets: { password: string; gateUser: string },
  extraFiles: readonly string[] = [],
): ScanResult {
  const result: ScanResult = {
    scanned: 0,
    skippedBinary: 0,
    passwordFiles: 0,
    passwordHits: 0,
    gateUserFiles: 0,
    gateUserHits: 0,
    basicAuthHeaders: 0,
  };
  for (const file of [...walk(dir), ...extraFiles]) {
    if (BINARY_EXT.has(path.extname(file).toLowerCase())) {
      result.skippedBinary += 1;
      continue;
    }
    let text: string;
    try {
      text = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    result.scanned += 1;
    const pw = count(text, secrets.password);
    if (pw) {
      result.passwordFiles += 1;
      result.passwordHits += pw;
    }
    const user = count(text, secrets.gateUser);
    if (user) {
      result.gateUserFiles += 1;
      result.gateUserHits += user;
    }
    // A recorded Authorization header would carry both credentials base64-encoded.
    result.basicAuthHeaders += (text.match(/"authorization"\s*:\s*"basic /gi) ?? []).length;
  }
  return result;
}

export function formatScan(result: ScanResult): string {
  return [
    `artifact scan: scanned=${result.scanned} images-not-scanned=${result.skippedBinary}`,
    `gate password: files=${result.passwordFiles} hits=${result.passwordHits}`,
    `gate user: files=${result.gateUserFiles} hits=${result.gateUserHits}`,
    `authorization headers recorded: ${result.basicAuthHeaders}`,
  ].join(" | ");
}
