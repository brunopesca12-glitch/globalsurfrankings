/**
 * Lists placed entries with zero qualified judges, and athletes whose verification
 * tier has no recorded check. Dry-run unless you pass --apply.
 *
 * --apply deletes the listed entries (placements go with them). It does not delete
 * athlete accounts. The badge stays hidden until a check is recorded.
 *
 * The same local-only guard as the seed. Production is always refused.
 * There is no bypass; a future production cleanup needs its own change.
 * This script is not run by the app, the tests, or the seed.
 */
import { PrismaClient } from "@prisma/client";
import { falseFinalVerdict, unverifiedBadge } from "../lib/demo-verdicts";
import { verdictQuorum } from "../lib/receipt";
import { assertSeedAllowed } from "../prisma/seed-guard";

assertSeedAllowed();

const prisma = new PrismaClient();

function applyMode(): boolean {
  return process.argv.slice(2).includes("--apply");
}

async function main() {
  const apply = applyMode();
  const quorum = verdictQuorum();
  const entries = await prisma.entry.findMany({
    where: { status: "PLACED" },
    select: {
      id: true,
      videoUrl: true,
      voteCommits: { select: { userId: true, pseudonym: true, calibrated: true, qualified: true } },
      ballots: { select: { userId: true, status: true, place: true } },
    },
  });
  const falseFinals = entries.filter((entry) => {
    const ids = new Set<string>();
    for (const commit of entry.voteCommits) {
      if (!commit.calibrated || !commit.qualified) continue;
      ids.add(commit.userId ?? commit.pseudonym);
    }
    if (ids.size === 0) {
      for (const ballot of entry.ballots) {
        if (ballot.status === "SEALED" && ballot.place != null) ids.add(ballot.userId);
      }
    }
    return falseFinalVerdict({ status: "PLACED", qualifiedJudges: ids.size });
  });
  const athletes = await prisma.athlete.findMany({
    select: { id: true, slug: true, verification: true, verifiedAt: true },
  });
  const badges = athletes.filter((athlete) => unverifiedBadge(athlete.verifiedAt));

  console.log(
    JSON.stringify(
      {
        mode: apply ? "apply" : "dry-run",
        quorum,
        falseFinalEntries: falseFinals.map((entry) => ({ id: entry.id, videoUrl: entry.videoUrl })),
        unverifiedBadges: badges.map((athlete) => ({
          id: athlete.id,
          slug: athlete.slug,
          verification: athlete.verification,
        })),
      },
      null,
      2,
    ),
  );

  if (!apply) {
    console.log("Dry run. Pass --apply to delete the listed entries. Athlete accounts are not deleted.");
    return;
  }

  if (falseFinals.length > 0) {
    await prisma.entry.deleteMany({ where: { id: { in: falseFinals.map((entry) => entry.id) } } });
  }
  console.log(`Deleted ${falseFinals.length} entries. Athlete accounts were left in place.`);
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "cleanup failed";
    console.error(message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
