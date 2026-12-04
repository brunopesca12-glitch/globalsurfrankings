import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { setJudgeNamePublic } from "@/app/actions/judge-home";
import { auth } from "@/lib/auth";
import { ensureWeeklyQueue } from "@/lib/judge-queue";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { entryWeekLabel } from "@/lib/season-clock";
import { athleteAccess } from "@/lib/minor-privacy";
import { copy, longDatePt } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { meanAbsoluteDeviation } from "@/lib/tribunal";

export async function generateMetadata(): Promise<Metadata> {
  return { title: copy(await getLocale()).judgingHistory };
}

export default async function JudgeHistoryPage() {
  const session = await auth();
  const locale = await getLocale();
  if (!session?.user) return redirectToSignIn(locale);
  const t = copy(locale);
  const queue = await ensureWeeklyQueue(session.user.id);
  if (!queue.college) redirect("/judge");

  const [mine, shared, viewer] = await Promise.all([
    prisma.ballot.findMany({
      where: { userId: session.user.id, status: "SEALED" },
      orderBy: { sealedAt: "desc" },
      take: 40,
      select: {
        id: true,
        place: true,
        sealedAt: true,
        isoYear: true,
        isoWeek: true,
        entry: { select: { placement: { select: { place: true } } } },
      },
    }),
    prisma.ballot.findMany({
      where: {
        college: queue.college,
        status: "SEALED",
        place: { not: null },
        user: { judgeNamePublic: true },
        entry: { placement: { isNot: null } },
      },
      select: {
        userId: true,
        place: true,
        user: {
          select: {
            name: true,
            birthDate: true,
            judgeNamePublic: true,
            accountStatus: true,
            signedUpMinor: true,
            publicOptIn: true,
            athlete: { select: { birthDate: true } },
          },
        },
        entry: { select: { placement: { select: { place: true } } } },
      },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        birthDate: true,
        accountStatus: true,
        signedUpMinor: true,
        publicOptIn: true,
        athlete: { select: { birthDate: true } },
      },
    }),
  ]);
  const canPublishName = viewer
    ? athleteAccess({
        birthDate: viewer.athlete?.birthDate ?? viewer.birthDate,
        accountStatus: viewer.accountStatus,
        signedUpMinor: viewer.signedUpMinor,
        publicOptIn: viewer.publicOptIn,
      }).judgeNamePublic
    : false;

  const board = new Map<string, { name: string; pairs: { ballotPlace: number; finalPlace: number }[] }>();
  for (const row of shared) {
    if (row.place == null || !row.entry.placement) continue;
    const named = athleteAccess({
      birthDate: row.user.athlete?.birthDate ?? row.user.birthDate,
      accountStatus: row.user.accountStatus,
      signedUpMinor: row.user.signedUpMinor,
      publicOptIn: row.user.publicOptIn,
    });
    if (!row.user.judgeNamePublic || !named.judgeNamePublic) continue;
    const current = board.get(row.userId) ?? { name: row.user.name, pairs: [] };
    current.pairs.push({ ballotPlace: row.place, finalPlace: row.entry.placement.place });
    board.set(row.userId, current);
  }
  const leaders = [...board.entries()]
    .map(([id, row]) => ({ id, name: row.name, mean: meanAbsoluteDeviation(row.pairs), ballots: row.pairs.length }))
    .filter((row) => row.mean != null)
    .sort((a, b) => a.mean! - b.mean! || b.ballots - a.ballots || a.name.localeCompare(b.name));

  return (
    <div className="mx-auto max-w-3xl px-5 py-8 md:py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">{t.yourRecord}</p>
      <h1 className="mt-2 font-serif text-5xl">{t.yourComparisons}</h1>
      <p className="mt-3 text-sm text-ink/70">
        <Link href="/judge" className="text-ocean">
          {t.backWeek}
        </Link>
      </p>

      <ul className="mt-8 divide-y divide-line border border-line bg-white">
        {mine.length === 0 ? <li className="px-4 py-4 text-sm text-ink/70">{t.noneSaved}</li> : null}
        {mine.map((ballot) => {
          const monday = ballot.entry.placement?.place ?? null;
          const delta = ballot.place != null && monday != null ? Math.abs(ballot.place - monday) : null;
          return (
            <li key={ballot.id} className="px-4 py-3 text-sm">
              <p>
                {entryWeekLabel(ballot.isoYear, ballot.isoWeek, new Date())}
                {ballot.sealedAt
                  ? ` · ${locale === "pt" ? longDatePt(ballot.sealedAt.toISOString().slice(0, 10)) : formatDate(ballot.sealedAt.toISOString().slice(0, 10))}`
                  : ""}
              </p>
              <p className="text-ink/70">
                {t.yourPlace} {ballot.place ?? "—"}. {t.monday} {monday ?? t.notPublished}.
                {delta != null ? ` ${t.offBy} ${delta}.` : ""}
              </p>
            </li>
          );
        })}
      </ul>

      <section className="mt-12">
        <h2 className="font-serif text-3xl">{t.judges}</h2>
        <p className="mt-2 text-sm text-ink/70">
          {t.namesOpt} {queue.namePublic ? t.nameOn : t.nameHidden}
        </p>
        {canPublishName ? (
        <form action={setJudgeNamePublic} className="mt-3">
          <input type="hidden" name="public" value={queue.namePublic ? "no" : "yes"} />
          <button className="min-h-11 border border-ocean px-4 py-2 text-sm text-ocean" type="submit">
            {queue.namePublic ? t.hideName : t.showName}
          </button>
        </form>
        ) : null}
        <ol className="mt-4 divide-y divide-line border border-line bg-white">
          {leaders.length === 0 ? <li className="px-4 py-4 text-sm text-ink/70">{t.noNames}</li> : null}
          {leaders.map((row, index) => (
            <li key={row.id} className="flex items-baseline justify-between gap-3 px-4 py-3 text-sm">
              <span>
                {index + 1}. {row.name}
              </span>
              <span className="text-ink/60">
                {row.mean?.toFixed(1)} · {row.ballots}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
