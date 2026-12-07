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
  passwordEmbeddedInWords: number;
  gateUserFiles: number;
  gateUserHits: number;
  basicAuthHeaderKey: number;
  /** Any "authorization: Basic <token>" line (Playwright prints request headers in error contexts). */
  basicAuthTokens: number;
  basicAuthTokenFiles: number;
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

/**
 * The gate user is a 3-letter token that is also the site's name ("<U> · Global…",
 * "<U>.surf", "<U>_E2E_…", "/tmp/<U>-p0"). A plain substring count therefore matches ordinary
 * page text and paths. It only counts as a credential when it appears next to ":" + password
 * material, a Basic header, or in an httpCredentials block.
 */
export function gateUserCredentialHits(text: string, gateUser: string, password: string): number {
  if (!gateUser) return 0;
  const esc = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let n = 0;
  if (password) n += count(text, `${gateUser}:${password}`);
  const pair = Buffer.from(`${gateUser}:${password}`).toString("base64");
  if (password) n += count(text, pair);
  n += (text.match(new RegExp(`username["']?\\s*[:=]\\s*["']${esc(gateUser)}["']`, "gi")) ?? []).length;
  return n;
}

/**
 * Password occurrences. The staging gate password is a short common word, so it also appears
 * inside other words in test titles and paths (e.g. a word that merely contains those letters).
 * A hit that is part of a longer word is not a leak; count it separately for transparency.
 */
function countPassword(haystack: string, needle: string): { standalone: number; embedded: number } {
  if (!needle) return { standalone: 0, embedded: 0 };
  let standalone = 0;
  let embedded = 0;
  const word = /[\p{L}\p{N}]/u;
  let i = haystack.toLowerCase().indexOf(needle.toLowerCase());
  const lower = haystack.toLowerCase();
  const nd = needle.toLowerCase();
  while (i !== -1) {
    const before = haystack[i - 1] ?? " ";
    const after = haystack[i + needle.length] ?? " ";
    if (word.test(before) || word.test(after)) embedded += 1;
    else standalone += 1;
    i = lower.indexOf(nd, i + nd.length);
  }
  return { standalone, embedded };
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
    passwordEmbeddedInWords: 0,
    gateUserFiles: 0,
    gateUserHits: 0,
    basicAuthHeaderKey: 0,
    basicAuthTokens: 0,
    basicAuthTokenFiles: 0,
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
    const pw = countPassword(text, secrets.password);
    if (pw.standalone) {
      result.passwordFiles += 1;
      result.passwordHits += pw.standalone;
    }
    result.passwordEmbeddedInWords += pw.embedded;
    const user = gateUserCredentialHits(text, secrets.gateUser, secrets.password);
    if (user) {
      result.gateUserFiles += 1;
      result.gateUserHits += user;
    }
    // A recorded Authorization header carries base64(user:password).
    result.basicAuthHeaderKey += (text.match(/"authorization"\s*:\s*"basic /gi) ?? []).length;
    const tokens = (text.match(/authorization:\s*basic\s+(?!<REDACTED)[A-Za-z0-9+/=]{4,}/gi) ?? []).length;
    if (tokens) {
      result.basicAuthTokenFiles += 1;
      result.basicAuthTokens += tokens;
    }
  }
  return result;
}

export function formatScan(result: ScanResult): string {
  return [
    `artifact scan: scanned=${result.scanned} images-not-scanned=${result.skippedBinary}`,
    `gate password: files=${result.passwordFiles} hits=${result.passwordHits} (inside other words, not a leak: ${result.passwordEmbeddedInWords})`,
    `gate user: files=${result.gateUserFiles} hits=${result.gateUserHits}`,
    `recorded authorization headers: ${result.basicAuthHeaderKey + result.basicAuthTokens} (files ${result.basicAuthTokenFiles})`,
  ].join(" | ");
}
