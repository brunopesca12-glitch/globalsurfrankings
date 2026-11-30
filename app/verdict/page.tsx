import type { Metadata } from "next";
import Link from "next/link";
import { themeBySlug } from "@/lib/catalogue";
import { prisma } from "@/lib/db";
import { publishedWavePoints, shownPlace } from "@/lib/format";
import { groupWeeklyLeaderboard } from "@/lib/leaderboard";
import { weekKey } from "@/lib/iso-week";
import { mondayCountdown } from "@/lib/season-clock";
import { preseasonPageTitle, utcCalendarDay } from "@/lib/seasons";

export const metadata: Metadata = { title: "Monday's verdict" };

export default async function VerdictPage() {
  const run = await prisma.verdictRun.findFirst({
    orderBy: { createdAt: "desc" },
    include: {
      verdicts: {
        include: {
          entry: {
            include: {
              athlete: true,
              theme: true,
              placement: true,
            },
          },
        },
      },
    },
  });

  const seen = new Set<string>();
  const rows = (run?.verdicts ?? []).filter((verdict) => {
    if (seen.has(verdict.entryId)) return false;
    seen.add(verdict.entryId);
    return verdict.entry.placement != null;
  });
  rows.sort((a, b) => (a.entry.placement?.place ?? 99) - (b.entry.placement?.place ?? 99));

  return (
    <div className="mx-auto max-w-xl px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">{preseasonPageTitle(utcCalendarDay(new Date())) ?? "Monday drop"}</p>
      <h1 className="mt-3 font-serif text-5xl leading-none">The verdict.</h1>
      <p className="mt-4 text-ink/75">
        {mondayCountdown(new Date())} Each modality is its own contest. Judges compare the waves. The verdict is
        published on Monday at 12:00 São Paulo time.
      </p>
      {rows.length === 0 ? (
        <p className="mt-10 text-ink/60">Nothing has been published yet.</p>
      ) : (
        <div className="mt-10 space-y-10">
          {[...groupWeeklyLeaderboard(
            rows.map((verdict) => ({
              id: verdict.entryId,
              modalityKey: verdict.entry.theme.slug,
              isoYear: verdict.entry.isoYear,
              isoWeek: verdict.entry.isoWeek,
              place: verdict.entry.placement?.place ?? 99,
              verdict,
            })),
          ).entries()]
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([key, waves]) => {
              const sample = waves[0]!;
              const title = themeBySlug(sample.modalityKey)?.name ?? sample.verdict.entry.theme.name;
              return (
                <section key={key}>
                  <h2 className="font-serif text-3xl">{title}</h2>
                  <p className="text-sm text-ink/60">{weekKey(sample.isoYear, sample.isoWeek)}</p>
                  <ol className="mt-3 space-y-3">
                    {waves.map((wave) => (
                      <li key={wave.id} className="border border-line bg-white px-4 py-4">
                        <p className="font-serif text-3xl">
                          {shownPlace({
                            place: wave.place,
                            points: publishedWavePoints(wave.verdict.entry),
                          })}
                        </p>
                        <p className="mt-1">
                          <Link href={`/athlete/${wave.verdict.entry.athlete.slug}`} className="hover:text-ocean">
                            {wave.verdict.entry.athlete.displayName}
                          </Link>
                        </p>
                        <Link href={`/videos/${wave.id}/share`} className="mt-3 inline-block text-sm text-ocean">
                          Story card
                        </Link>
                        <Link href={`/videos/${wave.id}/receipt`} className="mt-3 ml-4 inline-block text-sm text-ocean">
                          Receipt
                        </Link>
                      </li>
                    ))}
                  </ol>
                </section>
              );
            })}
        </div>
      )}
      <p className="mt-8 text-sm">
        <Link href="/lineup" className="text-ocean">
          The Lineup
        </Link>
      </p>
    </div>
  );
}
