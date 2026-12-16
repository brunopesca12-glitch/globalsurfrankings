/**
 * LOCAL ONLY fixture for tests/e2e-local/two-column-ballot.spec.ts. Not the seed, never staging
 * or production: it refuses any DATABASE_URL that is not on localhost / 127.0.0.1.
 * Makes one judge with STACK (default 37) sealed waves in Best Tube · Men's Open and OPEN (default 4)
 * open ballots after them. Clips are cropped, trimmed and lightly graded copies of the e2e upload fixture,
 * stored as EntryMedia bytes. Names are synthetic. Prints the judge's email; the password is
 * GD64_JUDGE_PASSWORD (default "gd64-local-judge").
 *   DATABASE_URL=postgresql://…@127.0.0.1:…/db npx tsx tests/e2e-local/fixture-large-stack.ts
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import ffmpegPath from "ffmpeg-static";
import { hashSync } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { judgingWeek } from "../../lib/iso-week";

const url = process.env.DATABASE_URL ?? "";
if (!/^postgres(ql)?:\/\/[^@]*@(127\.0\.0\.1|localhost)(:\d+)?\//.test(url)) throw new Error("refused: DATABASE_URL is not a local database");
const prisma = new PrismaClient();
const STACK = Number(process.env.STACK ?? 37);
const OPEN = Number(process.env.OPEN ?? 4);
const FIRST = ["Tomás", "Iker", "Mateus", "Kenji", "Luca", "Noa", "Rafa", "Joaquín", "Malik", "Teo", "Ivo", "Santi", "Kai-Lan", "Duarte", "Elio", "Nahuel", "Bento", "Ciro", "Oren", "Yuri"];
const LAST = ["Arriaga", "Okafor", "Lindqvist", "Moreau", "Tanaka", "Quispe", "Halvorsen", "Barros", "Ndiaye", "Castellanos", "Ferraz", "Ishikawa", "Valdés", "Kowalczyk", "Amaru", "Sørensen"];
const name = (i: number) => `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`;

async function main() {
  const week = judgingWeek(new Date());
  const season = await prisma.season.upsert({
    where: { vintage: 2027 }, update: {},
    create: { vintage: 2027, name: "Founding Season", startsOn: new Date("2026-11-01"), endsOn: new Date("2027-10-31"), ageAsOf: new Date("2027-10-31") },
  });
  const theme = await prisma.theme.upsert({
    where: { seasonId_slug: { seasonId: season.id, slug: "best-tube" } }, update: {},
    create: { seasonId: season.id, slug: "best-tube", name: "Best Tube", namePt: "Best Tube", finaleOn: new Date("2027-10-31"), sortOrder: 1, open: true, junior: false, masters40: true, masters50: false, oceanOnly: false, poolOnly: false },
  });
  const pw = hashSync(process.env.GD64_JUDGE_PASSWORD ?? "gd64-local-judge", 8);
  const judge = await prisma.user.create({
    data: { email: `gd64-judge-${Date.now()}@example.invalid`, name: "Lorena Vidal", passwordHash: pw, role: "ATHLETE", judgeOnboardedAt: new Date(),
      athlete: { create: { displayName: "Lorena Vidal", slug: `gd64-lorena-${Date.now()}`, sex: "W", birthDate: new Date("1992-05-02"), country: "AR", verification: "VERIFIED", hashtags: [] } } },
  });
  const dir = mkdtempSync(path.join(tmpdir(), "gd64-clips-"));
  const source = path.join(__dirname, "..", "e2e-staging", "fixtures", "bruno-b17-wave.mp4");
  const clips = Array.from({ length: 12 }, (_, i) => {
    const out = path.join(dir, `clip-${i + 1}.mp4`);
    const crop = 60 + ((i * 7) % 35);
    const brightness = (((i % 7) - 3) * 0.02).toFixed(2);
    const grain = 4 + (i % 8);
    execFileSync(ffmpegPath as unknown as string, ["-y", "-loglevel", "error", "-ss", ((i * 0.37) % 3).toFixed(2), "-i", source, "-t", "6",
      "-vf", `crop=iw*${crop}/100:ih*${crop}/100,scale=1280:720,setsar=1,eq=brightness=${brightness},noise=alls=${grain}:allf=t`, "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-movflags", "+faststart", out]);
    return readFileSync(out);
  });
  async function entry(i: number) {
    const u = await prisma.user.create({
      data: { email: `gd64-surfer-${i}-${Date.now()}@example.invalid`, name: name(i), passwordHash: pw, role: "ATHLETE",
        athlete: { create: { displayName: name(i), slug: `gd64-s${i}-${Date.now()}`, sex: "M", birthDate: new Date("1995-01-01"), country: "BR", verification: "VERIFIED", hashtags: [] } } },
      include: { athlete: true },
    });
    const e = await prisma.entry.create({
      data: { athleteId: u.athlete!.id, themeId: theme.id, seasonId: season.id, environment: "OCEAN", videoUrl: "pending", isoYear: week.isoYear, isoWeek: week.isoWeek, tollCents: 0, status: "SUBMITTED", category: "OPEN", sex: "M" },
    });
    await prisma.entryMedia.create({ data: { entryId: e.id, mimeType: "video/mp4", bytes: clips[i % clips.length] } });
    await prisma.entry.update({ where: { id: e.id }, data: { videoUrl: `/media/entries/${e.id}` } });
    return e;
  }
  const t0 = Date.now() - 3 * 3600_000;
  for (let i = 0; i < STACK; i += 1) {
    const e = await entry(i);
    await prisma.ballot.create({ data: { userId: judge.id, entryId: e.id, college: "PUBLIC", isoYear: week.isoYear, isoWeek: week.isoWeek, status: "SEALED", place: i + 1, sealedAt: new Date(t0 + i * 1000), boardEntryIds: [], lo: 0, hi: 0, createdAt: new Date(t0 + i * 1000) } });
  }
  for (let j = 0; j < OPEN; j += 1) {
    const e = await entry(STACK + j);
    await prisma.ballot.create({ data: { userId: judge.id, entryId: e.id, college: "PUBLIC", isoYear: week.isoYear, isoWeek: week.isoWeek, status: "OPEN", boardEntryIds: [], lo: 0, hi: 0, createdAt: new Date(Date.now() + j * 1000) } });
  }
  console.log(JSON.stringify({ judge: judge.email, stack: STACK, open: OPEN, week }));
}
main().finally(() => prisma.$disconnect());
