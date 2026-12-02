import { assertSeedAllowed } from "../prisma/seed-guard";

assertSeedAllowed();

async function main() {
  const email = process.argv[2] ?? "chamber.guest@gsr.surf";
  const { ensureDemoJudgeStack } = await import("../lib/demo-judge-stack");
  const result = await ensureDemoJudgeStack(email);
  console.log(JSON.stringify(result));
  if (!result.ok) process.exit(1);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "demo judge stack failed";
  console.error(message.replace(/postgres(?:ql)?:\/\/\S+/gi, "postgresql://redacted"));
  process.exit(1);
});
