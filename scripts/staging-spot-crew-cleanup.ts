/**
 * Idempotent staging cleanup for the 22/12/2026 package.
 * - Ensures the 17 catalogue themes exist (migration also does this).
 * - Seeds the six league Spots.
 * - Turns remaining public hashtags into Crew rows, except country names.
 * - Removes country-named test sub-rankings from athlete profiles.
 * - Optionally deletes old-modality test waves when GSR_DELETE_OLD_TEST_WAVES=1.
 *
 * Refuses production. Run on staging Neon after `prisma migrate deploy`:
 *   GSR_SEED_ALLOWED_HOSTS=<staging-host> npx tsx scripts/staging-spot-crew-cleanup.ts
 */
import { PrismaClient } from "@prisma/client";
import { THEMES } from "../lib/catalogue";
import { FAMOUS_SPOTS, isCountrySubrankingTag } from "../lib/subranking-kinds";
import { SEASON_ONE } from "../lib/seasons";

const PRODUCTION_DB_HOST = "ep-broad-dust-au31jsy6";

function hostOf(raw: string): string {
  try {
    return new URL(raw).hostname.trim().toLowerCase();
  } catch {
    return "";
  }
}

const url = process.env.DATABASE_URL ?? "";
const host = hostOf(url);
if (!host) {
  console.error("staging-spot-crew-cleanup: DATABASE_URL is missing.");
  process.exit(1);
}
if (host.includes(PRODUCTION_DB_HOST) || process.env.VERCEL_ENV === "production") {
  console.error("staging-spot-crew-cleanup: refused on production.");
  process.exit(1);
}

const prisma = new PrismaClient();

async function main() {
  const seasons = await prisma.season.findMany();
  for (const season of seasons) {
    for (const [index, theme] of THEMES.entries()) {
      await prisma.theme.upsert({
        where: { seasonId_slug: { seasonId: season.id, slug: theme.slug } },
        create: {
          seasonId: season.id,
          slug: theme.slug,
          name: theme.name,
          namePt: theme.namePt,
          finaleOn: season.endsOn,
          sortOrder: index + 1,
          open: true,
          junior: false,
          masters40: true,
          masters50: false,
          oceanOnly: theme.oceanOnly,
          poolOnly: theme.poolOnly,
          proposed: false,
          note: theme.oneLiner,
        },
        update: {
          name: theme.name,
          namePt: theme.namePt,
          sortOrder: index + 1,
          oceanOnly: theme.oceanOnly,
          poolOnly: theme.poolOnly,
          note: theme.oneLiner,
        },
      });
    }
  }

  for (const spot of FAMOUS_SPOTS) {
    await prisma.subRanking.upsert({
      where: { tag: spot.tag },
      create: { tag: spot.tag, kind: "SPOT", placeName: spot.placeName, famous: true },
      update: { kind: "SPOT", placeName: spot.placeName, famous: true },
    });
  }

  const athletes = await prisma.athlete.findMany({ select: { id: true, hashtags: true } });
  let stripped = 0;
  const crewTags = new Set<string>();
  for (const athlete of athletes) {
    const kept = athlete.hashtags.filter((tag) => !isCountrySubrankingTag(tag));
    if (kept.length !== athlete.hashtags.length) {
      await prisma.athlete.update({ where: { id: athlete.id }, data: { hashtags: kept } });
      stripped += 1;
    }
    for (const tag of kept) {
      if (!FAMOUS_SPOTS.some((spot) => spot.tag === tag)) crewTags.add(tag);
    }
  }

  for (const tag of crewTags) {
    await prisma.subRanking.upsert({
      where: { tag },
      create: { tag, kind: "CREW", placeName: "", famous: false },
      update: {},
    });
  }

  await prisma.subRanking.deleteMany({
    where: {
      famous: false,
      tag: { in: [...new Set((await prisma.subRanking.findMany({ select: { tag: true } })).map((row) => row.tag).filter(isCountrySubrankingTag))] },
    },
  });

  if (process.env.GSR_DELETE_OLD_TEST_WAVES === "1") {
    const old = ["best-tube", "best-aerial", "biggest-paddle-in", "best-small-wave", "frontside", "backside", "wave-pool"];
    const themes = await prisma.theme.findMany({ where: { slug: { in: old } }, select: { id: true } });
    if (themes.length > 0) {
      const deleted = await prisma.entry.deleteMany({ where: { themeId: { in: themes.map((theme) => theme.id) } } });
      console.log(`deleted old-modality test waves: ${deleted.count}`);
    }
  }

  console.log(
    `staging-spot-crew-cleanup: seasons=${seasons.length} famousSpots=${FAMOUS_SPOTS.length} crews=${crewTags.size} athletesStripped=${stripped} seasonOne=${SEASON_ONE.vintage}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
