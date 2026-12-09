#!/usr/bin/env node
/**
 * Build step: says which desk rules this deployment carries, without printing them.
 * GSR_DESK_RULES (from the private gsr-desk-rules repository, set on the Vercel project) is checked
 * field by field; a bad value fails the build instead of shipping a desk that silently runs neutral.
 * Without it the app runs the neutral defaults in lib/desk-rules.ts. See docs/desk-rules.md.
 * Prints only the source, the rules version and a short SHA-256 fingerprint.
 */
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

/** The fields lib/desk-rules.ts reads (tests/desk-rules.test.ts keeps both lists equal). */
export const DESK_RULES_FIELDS = {
  version: "string",
  "vision.prompt": "string",
  "modality.refusalConfidence": "number",
  "modality.sureConfidence": "number",
  "modality.poolRefusalConfidence": "number",
  "modality.cutOffConfidence": "number",
  "modality.completeWaveDeskOnly": "boolean",
  "modality.offWaterDeskOnly": "boolean",
  "modality.sceneChangeDeskOnly": "boolean",
  "duplicates.nearDistance": "number",
  "duplicates.nearMinMatches": "number",
  "duplicates.matchStrongDistance": "number",
  "duplicates.matchStrongFrames": "number",
  "duplicates.matchWeakDistance": "number",
  "duplicates.matchWeakFrames": "number",
};

/** Returns { source, version, fingerprint } or throws naming the field, never the value. */
export function checkDeskRules(raw) {
  if (!raw || !raw.trim()) return { source: "neutral", version: "neutral", fingerprint: null };
  const text = raw.trim().startsWith("base64:") ? Buffer.from(raw.trim().slice(7), "base64").toString("utf8") : raw;
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("GSR_DESK_RULES is not valid JSON");
  }
  for (const [path, kind] of Object.entries(DESK_RULES_FIELDS)) {
    const item = path.split(".").reduce((node, key) => (node && typeof node === "object" ? node[key] : undefined), value);
    if (typeof item !== kind || (kind === "number" && !Number.isFinite(item)) || (kind === "string" && !item.trim())) {
      throw new Error(`GSR_DESK_RULES: ${path} must be a ${kind}`);
    }
  }
  const fingerprint = createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 12);
  return { source: "private", version: value.version, fingerprint };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const result = checkDeskRules(process.env.GSR_DESK_RULES);
    if (result.source === "private") {
      console.log(`desk rules: private, version ${result.version}, sha256 ${result.fingerprint}`);
    } else {
      const where = process.env.VERCEL_ENV ? ` on Vercel ${process.env.VERCEL_ENV}` : "";
      console.log(`desk rules: neutral defaults${where} (GSR_DESK_RULES not set; see docs/desk-rules.md)`);
      if (process.env.VERCEL_ENV === "production") {
        console.warn("WARNING desk rules: production is building without the private desk rules; every anti-fraud check is desk-only.");
      }
    }
  } catch (error) {
    console.error(`desk rules: ${error.message}`);
    process.exit(1);
  }
}
