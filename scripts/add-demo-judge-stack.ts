import { assertSeedAllowed } from "../prisma/seed-guard";

assertSeedAllowed();

const email = process.argv[2] ?? "chamber.guest@gsr.surf";
const { ensureDemoJudgeStack } = await import("../lib/demo-judge-stack");
ensureDemoJudgeStack(email).then((result) => {
  console.log(JSON.stringify(result));
  if (!result.ok) process.exit(1);
});
