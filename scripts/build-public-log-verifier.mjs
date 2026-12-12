// Builds public/audit/gsr-verify.mjs, the single-file checker (Pacote nº 4 instr. 7 f). Deterministic output.
import { buildSync } from "esbuild";

export function buildVerifier(outfile = "public/audit/gsr-verify.mjs", write = true) {
  return buildSync({
    entryPoints: ["scripts/public-log-verify.ts"],
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node20",
    outfile,
    write,
    legalComments: "none",
    banner: { js: "// GSR public log checker. Usage: node gsr-verify.mjs gsr-log.json [--env staging|production] [--rpc URL]. Generated from scripts/public-log-verify.ts; do not edit." },
  });
}

if (import.meta.url === `file://${process.argv[1]}`) buildVerifier();
