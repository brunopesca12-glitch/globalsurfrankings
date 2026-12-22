import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { prisma } from "@/lib/db";
import { appendEvent } from "@/lib/public-log/append";

const CONSTITUTION_PATH = "content/legal/GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md";

export function constitutionSha256(): string {
  const bytes = readFileSync(join(process.cwd(), CONSTITUTION_PATH));
  return createHash("sha256").update(bytes).digest("hex");
}

/** Record the Constitution hash when the published text changes. */
export async function recordConstitutionHash(): Promise<{ sha256: string; recorded: boolean }> {
  const sha256 = constitutionSha256();
  if (!prisma.constitutionRevision?.findUnique) return { sha256, recorded: false };
  const existing = await prisma.constitutionRevision.findUnique({ where: { sha256 } });
  if (existing) return { sha256, recorded: false };
  await prisma.constitutionRevision.create({ data: { sha256 } });
  try {
    await appendEvent(prisma, "round_rules_version", { round: "constitution", rulesVersion: sha256 });
  } catch {
    // The hash row is the durable record when the public log is not configured.
  }
  return { sha256, recorded: true };
}
