import { hashSync } from "bcryptjs";
import { CategoryCode, Environment, PrismaClient, Sex, VerificationTier } from "@prisma/client";
import { THEMES } from "../lib/catalogue";
import { PRESEASON, SEASON_ONE } from "../lib/seasons";
import { ageBand, bandNeedsGuardian, saoPauloToday } from "../lib/age";
import { seedStagingTarget } from "./seed-clock";
import { readMinimumAge } from "../lib/min-age";
import { seedRoster, skipSeedLine } from "../lib/seed-roster";
import { readSeedDemoPassword } from "./demo-password";
import { seedQaMinors } from "./qa-fixtures";
import { assertSeedAllowed } from "./seed-guard";
import { fixtureFingerprint } from "../lib/wave-fingerprint";
import { isoWeek, isoWeekStart } from "../lib/iso-week";
import { FAMOUS_SPOTS } from "../lib/subranking-kinds";
import { isCountrySubrankingTag } from "../lib/subranking-kinds";

assertSeedAllowed();

const prisma = new PrismaClient();

type SeedAthlete = {
  email: string;
  displayName: string;
  slug: string;
  sex: Sex;
  birthDate: string;
  country: string;
  city: string;
  club?: string;
  hashtags: string[];
  verification: VerificationTier;
  duty: boolean;
  bio?: string;
};

const athletes: SeedAthlete[] = [
  {
    email: "caio.mendes@gsr.surf",
    displayName: "Caio Mendes",
    slug: "caio-mendes",
    sex: "M",
    birthDate: "1995-01-20",
    country: "BR",
    city: "Saquarema",
    hashtags: ["saquarema", "pipeline"],
    verification: "VERIFIED_PRO",
    duty: true,
  },
  {
    email: "theo.lambert@gsr.surf",
    displayName: "Theo Lambert",
    slug: "theo-lambert",
    sex: "M",
    birthDate: "1992-07-01",
    country: "FR",
    city: "Hossegor",
    hashtags: ["hossegor"],
    verification: "VERIFIED_PRO",
    duty: true,
  },
  {
    email: "rafael.nunes@gsr.surf",
    displayName: "Rafael Nunes",
    slug: "rafael-nunes",
    sex: "M",
    birthDate: "2000-11-02",
    country: "BR",
    city: "Florianopolis",
    hashtags: ["florianopolis", "pipeline"],
    verification: "VERIFIED",
    duty: true,
  },
  {
    email: "joao.vasques@gsr.surf",
    displayName: "Joao Vasques",
    slug: "joao-vasques",
    sex: "M",
    birthDate: "1998-04-12",
    country: "BR",
    city: "Rio de Janeiro",
    hashtags: ["ipanema", "pipeline", "carioca"],
    verification: "VERIFIED",
    duty: true,
    bio: "This week's wave, filmed at the break.",
  },
  {
    email: "kenji.aoki@gsr.surf",
    displayName: "Kenji Aoki",
    slug: "kenji-aoki",
    sex: "M",
    birthDate: "1999-03-03",
    country: "JP",
    city: "Chiba",
    hashtags: ["chiba"],
    verification: "VERIFIED",
    duty: true,
  },
  {
    email: "mateo.cruz@gsr.surf",
    displayName: "Mateo Cruz",
    slug: "mateo-cruz",
    sex: "M",
    birthDate: "2001-08-15",
    country: "AR",
    city: "Mar del Plata",
    hashtags: ["mardelplata"],
    verification: "VERIFIED",
    duty: true,
  },
  {
    email: "pedro.lima@gsr.surf",
    displayName: "Pedro Lima",
    slug: "pedro-lima",
    sex: "M",
    birthDate: "1997-12-01",
    country: "BR",
    city: "Recife",
    hashtags: ["recife", "carioca"],
    verification: "VERIFIED",
    duty: false,
    bio: "The weekly judging queue gates the next wave.",
  },
  {
    email: "noah.keller@gsr.surf",
    displayName: "Noah Keller",
    slug: "noah-keller",
    sex: "M",
    birthDate: "1994-06-18",
    country: "ZA",
    city: "Jeffreys Bay",
    hashtags: ["jbay"],
    verification: "VERIFIED_PRO",
    duty: true,
  },
  {
    email: "marina.alves@gsr.surf",
    displayName: "Marina Alves",
    slug: "marina-alves",
    sex: "W",
    birthDate: "1998-02-02",
    country: "BR",
    city: "Rio de Janeiro",
    hashtags: ["rio"],
    verification: "VERIFIED_PRO",
    duty: true,
  },
  {
    email: "ana.luz@gsr.surf",
    displayName: "Ana Luz",
    slug: "ana-luz",
    sex: "W",
    birthDate: "2011-05-05",
    country: "BR",
    city: "Rio de Janeiro",
    hashtags: ["ipanema"],
    verification: "VERIFIED",
    duty: true,
    bio: "Junior. A guardian's consent waits for real verification.",
  },
  {
    email: "helena.prado@gsr.surf",
    displayName: "Helena Prado",
    slug: "helena-prado",
    sex: "W",
    birthDate: "1981-01-30",
    country: "BR",
    city: "Sao Paulo",
    hashtags: ["saopaulo"],
    verification: "VERIFIED",
    duty: true,
  },
  {
    email: "sergio.bahia@gsr.surf",
    displayName: "Sergio Bahia",
    slug: "sergio-bahia",
    sex: "M",
    birthDate: "1973-09-01",
    country: "BR",
    city: "Salvador",
    hashtags: ["bahia"],
    verification: "VERIFIED_PRO",
    duty: true,
  },
];

const barrelOrder = [
  "caio-mendes",
  "theo-lambert",
  "rafael-nunes",
  "joao-vasques",
  "kenji-aoki",
  "mateo-cruz",
  "pedro-lima",
  "noah-keller",
];

function dateOnly(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

async function main() {
  const passwordHash = hashSync(readSeedDemoPassword(), 10);
  await prisma.dataRequest.deleteMany();
  await prisma.conductCase.deleteMany();
  await prisma.privateFootage.deleteMany();
  await prisma.voteCommit.deleteMany();
  await prisma.weekRoot.deleteMany();
  await prisma.calibrationAnswer.deleteMany();
  await prisma.calibrationVote.deleteMany();
  await prisma.calibrationDuel.deleteMany();
  await prisma.shaka.deleteMany();
  await prisma.follow.deleteMany();
  await prisma.eyeDay.deleteMany();
  await prisma.entryKeyframe.deleteMany();
  await prisma.ballotComparison.deleteMany();
  await prisma.collegeVerdict.deleteMany();
  await prisma.ballot.deleteMany();
  await prisma.verdictRun.deleteMany();
  await prisma.collegeSeat.deleteMany();
  await prisma.placement.deleteMany();
  await prisma.entry.deleteMany();
  await prisma.subRanking.deleteMany();
  await prisma.board.deleteMany();
  await prisma.theme.deleteMany();
  await prisma.season.deleteMany();
  await prisma.athlete.deleteMany();
  await prisma.guardianConsent.deleteMany();
  await prisma.guardianToken.deleteMany();
  await prisma.guardian.deleteMany();
  await prisma.dobAudit.deleteMany();
  await prisma.emailOutbox.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.user.deleteMany();

  const staged = seedStagingTarget(new Date());
  const week = { isoYear: staged.isoYear, isoWeek: staged.isoWeek };

  await prisma.user.create({
    data: {
      email: "desk@gsr.surf",
      name: "GSR Desk",
      passwordHash,
      role: "ADMIN",
    },
  });

  const season = await prisma.season.create({
    data: {
      vintage: SEASON_ONE.vintage,
      name: SEASON_ONE.name,
      startsOn: dateOnly(SEASON_ONE.startsOn),
      endsOn: dateOnly(SEASON_ONE.endsOn),
      ageAsOf: dateOnly(SEASON_ONE.ageAsOf),
      countsForRanking: true,
    },
  });

  const preseason = await prisma.season.create({
    data: {
      vintage: PRESEASON.vintage,
      name: PRESEASON.name,
      startsOn: dateOnly(PRESEASON.startsOn),
      endsOn: dateOnly(PRESEASON.endsOn),
      ageAsOf: dateOnly(PRESEASON.ageAsOf),
      countsForRanking: false,
    },
  });
  const preseasonThemes = new Map<string, string>();
  for (const [index, theme] of THEMES.entries()) {
    const created = await prisma.theme.create({
      data: {
        seasonId: preseason.id,
        slug: theme.slug,
        name: theme.name,
        namePt: theme.namePt,
        finaleOn: dateOnly(PRESEASON.endsOn),
        sortOrder: index + 1,
        open: theme.categories.includes("OPEN"),
        junior: false,
        masters40: theme.categories.includes("MASTERS_40"),
        masters50: false,
        oceanOnly: theme.oceanOnly,
        poolOnly: theme.poolOnly,
        proposed: theme.proposedDate,
        note: "Preseason. Points do not count toward Season One.",
      },
    });
    preseasonThemes.set(theme.slug, created.id);
  }

  const themes = new Map<string, string>();
  for (const [index, theme] of THEMES.entries()) {
    const created = await prisma.theme.create({
      data: {
        seasonId: season.id,
        slug: theme.slug,
        name: theme.name,
        namePt: theme.namePt,
        finaleOn: dateOnly(theme.finaleOn),
        sortOrder: index + 1,
        open: theme.categories.includes("OPEN"),
        junior: false,
        masters40: theme.categories.includes("MASTERS_40"),
        masters50: false,
        oceanOnly: theme.oceanOnly,
        poolOnly: theme.poolOnly,
        proposed: theme.proposedDate,
        note: theme.note,
      },
    });
    themes.set(theme.slug, created.id);
  }

  const minAge = readMinimumAge();
  const todayIso = saoPauloToday();
  const roster = seedRoster(athletes, todayIso, minAge);
  for (const skipped of roster.skipped) console.log(skipSeedLine(skipped));

  const bySlug = new Map<string, { id: string; sex: Sex }>();
  for (const athlete of roster.kept) {
    // A seeded athlete under 18 is a minor waiting for a guardian, the same state the
    // desk sets when it finds a minor (app/actions/profile.ts:290-293). No consent is
    // invented here: an accepted consent comes only from the guardian link.
    const band = ageBand(athlete.birthDate, todayIso);
    const minor = band != null && bandNeedsGuardian(band);
    const user = await prisma.user.create({
      data: {
        email: athlete.email,
        name: athlete.displayName,
        passwordHash,
        role: "ATHLETE",
        ...(minor
          ? {
              birthDate: dateOnly(athlete.birthDate),
              accountStatus: "PENDING_GUARDIAN" as const,
              signedUpMinor: true,
              publicOptIn: false,
            }
          : {}),
        athlete: {
          create: {
            displayName: athlete.displayName,
            slug: athlete.slug,
            verification: athlete.verification,
            sex: athlete.sex,
            birthDate: dateOnly(athlete.birthDate),
            country: athlete.country,
            city: athlete.city,
            club: athlete.club,
            hashtags: athlete.hashtags,
            bio: athlete.bio,
            judgingDutyCurrent: athlete.duty,
          },
        },
      },
      include: { athlete: true },
    });
    bySlug.set(athlete.slug, { id: user.athlete!.id, sex: athlete.sex });
  }

  const activeSeason = staged.season === "preseason" ? preseason : season;
  const activeThemes = staged.season === "preseason" ? preseasonThemes : themes;
  const barrelId = activeThemes.get("tube")!;
  const category: CategoryCode = "OPEN";
  const board = await prisma.board.create({
    data: { themeId: barrelId, category, sex: "M" },
  });

  const barrelEntries: { id: string; place: number }[] = [];
  // Board fixtures only. No judges are stored, so this is not a final verdict.
  // verifiedAt stays unset, so the site does not show a Verified badge.
  for (const [index, slug] of barrelOrder.entries()) {
    const athlete = bySlug.get(slug)!;
    const entry = await prisma.entry.create({
      data: {
        athleteId: athlete.id,
        themeId: barrelId,
        seasonId: activeSeason.id,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/demo/tube/${String(index + 1).padStart(2, "0")}`,
        spot: "Pipeline",
        spotTag: "pipeline",
        isoYear: week.isoYear,
        isoWeek: week.isoWeek,
        tollCents: 0,
        status: "PLACED",
        category,
        sex: "M",
        ...fixtureFingerprint(`seed-barrel-${slug}-${index}`),
        placement: {
          create: { boardId: board.id, athleteId: athlete.id, place: index + 1 },
        },
      },
    });
    barrelEntries.push({ id: entry.id, place: index + 1 });
  }

  function wave(place: number) {
    return barrelEntries.find((row) => row.place === place)!.id;
  }
  const keyed: [number, number][] = [
    [1, 5],
    [2, 6],
    [3, 7],
    [4, 8],
    [1, 8],
    [2, 7],
  ];
  for (const [better, worse] of keyed) {
    const leftIsBetter = better % 2 === 1;
    await prisma.calibrationDuel.create({
      data: {
        leftEntryId: leftIsBetter ? wave(better) : wave(worse),
        rightEntryId: leftIsBetter ? wave(worse) : wave(better),
        higher: leftIsBetter ? "LEFT" : "RIGHT",
      },
    });
  }
  await prisma.calibrationDuel.create({
    data: { leftEntryId: wave(3), rightEntryId: wave(8) },
  });
  await prisma.calibrationDuel.create({
    data: { leftEntryId: wave(4), rightEntryId: wave(6) },
  });

  const extras: {
    slug: string;
    theme: string;
    environment: Environment;
    category: CategoryCode;
    tollCents: number;
    spot: string;
  }[] = [
    { slug: "marina-alves", theme: "aerial", environment: "OCEAN", category: "OPEN", tollCents: 0, spot: "Arpoador" },
    { slug: "ana-luz", theme: "small-beach-break", environment: "OCEAN", category: "OPEN", tollCents: 0, spot: "Ipanema" },
    {
      slug: "helena-prado",
      theme: "pool-frontside-lines",
      environment: "POOL",
      category: "MASTERS_40",
      tollCents: 2000,
      spot: "Beyond The Club",
    },
    { slug: "sergio-bahia", theme: "big-wave-paddle-in", environment: "OCEAN", category: "MASTERS_40", tollCents: 0, spot: "Nazare" },
  ];

  for (const extra of extras) {
    const athlete = bySlug.get(extra.slug);
    if (!athlete) {
      console.log(`Skipped wave for ${extra.slug}: the account is under the minimum age.`);
      continue;
    }
    await prisma.entry.create({
      data: {
        athleteId: athlete.id,
        themeId: activeThemes.get(extra.theme)!,
        seasonId: activeSeason.id,
        environment: extra.environment,
        videoUrl: `https://video.gsr.surf/demo/${extra.theme}/${extra.slug}`,
        spot: extra.spot,
        spotTag: extra.spot.toLowerCase().replace(/[^a-z0-9]+/g, ""),
        isoYear: week.isoYear,
        isoWeek: week.isoWeek,
        tollCents: extra.tollCents,
        status: "SUBMITTED",
        category: extra.category,
        sex: athlete.sex,
        ...fixtureFingerprint(`seed-extra-${extra.slug}-${extra.theme}`),
      },
    });
  }

  for (const spot of FAMOUS_SPOTS) {
    await prisma.subRanking.upsert({
      where: { tag: spot.tag },
      create: { tag: spot.tag, kind: "SPOT", placeName: spot.placeName, famous: true },
      update: { kind: "SPOT", placeName: spot.placeName, famous: true },
    });
  }
  const crewTags = new Set<string>();
  for (const athlete of roster.kept) {
    for (const tag of athlete.hashtags) {
      if (isCountrySubrankingTag(tag) || FAMOUS_SPOTS.some((spot) => spot.tag === tag)) continue;
      if (["saquarema", "hossegor", "florianopolis", "ipanema", "chiba", "mardelplata", "recife", "rio", "saopaulo", "bahia"].includes(tag)) {
        await prisma.subRanking.upsert({
          where: { tag },
          create: { tag, kind: "SPOT", placeName: tag, famous: false },
          update: {},
        });
      } else {
        crewTags.add(tag);
      }
    }
  }
  await prisma.subRanking.upsert({
    where: { tag: "beyondtheclub" },
    create: { tag: "beyondtheclub", kind: "SPOT", placeName: "Beyond The Club", famous: false },
    update: {},
  });
  for (const tag of crewTags) {
    await prisma.subRanking.upsert({
      where: { tag },
      create: { tag, kind: "CREW", placeName: "", famous: false },
      update: {},
    });
  }

  const closedStart = new Date(isoWeekStart(week.isoYear, week.isoWeek).getTime() - 7 * 24 * 60 * 60 * 1000);
  const closed = isoWeek(closedStart);
  const featuredAthletes = ["caio-mendes", "theo-lambert", "rafael-nunes", "joao-vasques", "kenji-aoki", "mateo-cruz"] as const;
  for (const [index, slug] of featuredAthletes.entries()) {
    const athlete = bySlug.get(slug);
    if (!athlete) continue;
    await prisma.entry.create({
      data: {
        athleteId: athlete.id,
        themeId: barrelId,
        seasonId: activeSeason.id,
        environment: "OCEAN",
        videoUrl: `https://video.gsr.surf/demo/tube/featured-${slug}`,
        spot: "Pipeline",
        spotTag: "pipeline",
        isoYear: closed.isoYear,
        isoWeek: closed.isoWeek,
        tollCents: 0,
        status: "PLACED",
        category: "OPEN",
        sex: "M",
        weeklyPlace: index + 1,
        ...fixtureFingerprint(`seed-featured-${slug}`),
        placement: { create: { boardId: board.id, athleteId: athlete.id, place: 9 + index } },
      },
    });
  }

  const extraFeatured: { slug: string; spot: string; tag: string }[] = [
    { slug: "noah-keller", spot: "J-Bay", tag: "jbay" },
    { slug: "marina-alves", spot: "Arpoador", tag: "arpoador" },
    { slug: "ana-luz", spot: "Mavericks", tag: "mavericks" },
    { slug: "helena-prado", spot: "Arpoador", tag: "arpoador" },
    { slug: "sergio-bahia", spot: "Mavericks", tag: "mavericks" },
  ];
  const aerialId = activeThemes.get("aerial");
  if (aerialId) {
    const aerialBoard = await prisma.board.create({
      data: { themeId: aerialId, category: "OPEN", sex: "M" },
    });
    const aerialBoardW = await prisma.board.create({
      data: { themeId: aerialId, category: "OPEN", sex: "W" },
    });
    let menPlace = 0;
    let womenPlace = 0;
    for (const row of extraFeatured) {
      const athlete = bySlug.get(row.slug);
      if (!athlete) continue;
      const sex = athlete.sex;
      const place = sex === "W" ? ++womenPlace : ++menPlace;
      await prisma.entry.create({
        data: {
          athleteId: athlete.id,
          themeId: aerialId,
          seasonId: activeSeason.id,
          environment: "OCEAN",
          videoUrl: `https://video.gsr.surf/demo/aerial/featured-${row.slug}`,
          spot: row.spot,
          spotTag: row.tag,
          isoYear: closed.isoYear,
          isoWeek: closed.isoWeek,
          tollCents: 0,
          status: "PLACED",
          category: "OPEN",
          sex,
          weeklyPlace: place,
          ...fixtureFingerprint(`seed-featured-spot-${row.slug}`),
          placement: {
            create: {
              boardId: sex === "W" ? aerialBoardW.id : aerialBoard.id,
              athleteId: athlete.id,
              place,
            },
          },
        },
      });
    }
  }

  await seedQaMinors(prisma, passwordHash);

  const qaNote =
    minAge === 18
      ? "Under-18 accounts, waves, judge duties, and guardian rows were skipped."
      : "QA ages: qa.pending@gsr.surf (15, waiting) and qa.accepted@gsr.surf (17, accepted). No under-13 account.";
  console.log(
    `Seeded Season ${SEASON_ONE.vintage}. Demo credentials are provided privately; never commit passwords. ${qaNote}`,
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
