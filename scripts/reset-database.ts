/**
 * Runs the local-only seed guard, then prisma migrate reset --force.
 * Production is refused before the reset command is started. There is no bypass.
 */
import { spawnSync } from "node:child_process";
import { assertSeedAllowed } from "../prisma/seed-guard";

assertSeedAllowed();

const result = spawnSync("prisma", ["migrate", "reset", "--force"], { stdio: "inherit" });
process.exit(result.status === null ? 1 : result.status);
