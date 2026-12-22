import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { getAthleteByUser } from "@/lib/data";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { normalizeHashtag } from "@/lib/leaderboard";
import { isPublicSubrankingTag } from "@/lib/reserved-subranking-tags";
import { rankingDivisions } from "@/lib/ranking-divisions";
import { SubrankingRemovalPanel } from "@/components/SubrankingRemovalPanel";
import { loadRemovalPanel } from "@/lib/subranking-removal-store";
import { loadSubRankingPanel } from "@/lib/subranking-board";
import { prisma } from "@/lib/db";
import { CREW_COLOR, SPOT_COLOR, famousSpotPlaceName } from "@/lib/subranking-kinds";
import { formatPoints } from "@/lib/format";
import { countryName } from "@/lib/countries";
import { JoinCrewButton } from "@/components/JoinCrewButton";

export const metadata: Metadata = { title: "Sub-ranking" };

export default async function HashboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ tag: string }>;
  searchParams: Promise<{ category?: string; sex?: string; division?: string }>;
}) {
  const locale = await getLocale();
  const { tag: raw } = await params;
  const query = await searchParams;
  const tag = normalizeHashtag(decodeURIComponent(raw));
  if (!tag || !isPublicSubrankingTag(tag)) notFound();

  const stored = await prisma.subRanking.findUnique({ where: { tag } }).catch(() => null);
  const kind = stored?.kind ?? (famousSpotPlaceName(tag) ? "SPOT" : "CREW");
  const divisions = rankingDivisions(locale);
  const chosen = divisions.find((item) => item.id === query.division) ?? divisions.find((item) => item.category === query.category && item.sex === (query.sex === "W" ? "W" : "M")) ?? divisions[0]!;

  const session = await auth().catch(() => null);
  const athlete = session?.user?.id ? await getAthleteByUser(session.user.id).catch(() => null) : null;
  const member = Boolean(athlete?.hashtags.some((item) => normalizeHashtag(item) === tag));
  const panel = await loadSubRankingPanel({
    tag,
    kind,
    category: chosen.category,
    sex: chosen.sex,
    viewerId: athlete?.id ?? null,
    member,
  });
  const removal = session?.user?.id ? await loadRemovalPanel(session.user.id, session.user.role, tag) : null;
  const color = kind === "SPOT" ? SPOT_COLOR : CREW_COLOR;

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-12 md:px-10">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">
        <Link href="/hashboards" className="hover:text-ocean">
          Sub-rankings
        </Link>
      </p>
      <p className="mt-3 inline-block rounded-[5px] px-2 py-1 text-[11px] font-extrabold tracking-[0.12em]" style={{ color, background: kind === "SPOT" ? "#E9F0FD" : "#FDF0E6" }}>
        {kind}
      </p>
      <h1 className="mt-2 font-serif text-5xl">#{tag}</h1>
      <p className="mt-4 max-w-2xl text-ink/80">{panel.explainer}</p>
      {kind === "CREW" && session?.user && !member ? (
        <div className="mt-4">
          <JoinCrewButton tag={tag} locale={locale} />
        </div>
      ) : null}
      {removal ? <SubrankingRemovalPanel view={removal} /> : null}
      <div className="mt-6 flex flex-wrap gap-2 text-sm">
        {divisions.map((division) => (
          <Link
            key={division.id}
            href={`/hashboards/${tag}?division=${division.id}`}
            className={`border px-2 py-1 ${division.id === chosen.id ? "border-[#0b0d0e] bg-[#c8ff3d]" : "border-[#e3e6e8] bg-[#f3f5f6]"}`}
          >
            {division.label}
          </Link>
        ))}
      </div>
      <table className="mt-6 w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-[#d9dde0] text-[13px] uppercase tracking-[0.12em] text-[#59636a]">
            <th className="py-3 pr-3">#</th>
            <th className="py-3 pr-3">Surfer</th>
            <th className="py-3 pr-3">Country</th>
            <th className="py-3 pr-3">{kind === "SPOT" ? "Best modality here" : "Best modality"}</th>
            {kind === "SPOT" ? <th className="py-3 pr-3">Waves</th> : null}
            <th className="py-3 text-right">Points</th>
          </tr>
        </thead>
        <tbody>
          {panel.rows.map((row) => (
            <tr key={row.athleteId} className={`border-b border-[#f0f2f3] ${row.me ? "bg-[#F3FFD6] font-bold" : ""}`}>
              <td className="py-3 pr-3">{row.place}</td>
              <td className="py-3 pr-3">
                {row.publicProfile ? <Link href={keepPtPath(`/athlete/${row.slug}`, locale)}>{row.me ? `You · ${row.name}` : row.name}</Link> : row.name}
              </td>
              <td className="py-3 pr-3">{row.country ? countryName(row.country, locale) : "–"}</td>
              <td className="py-3 pr-3">{row.bestModality || "–"}</td>
              {kind === "SPOT" ? <td className="py-3 pr-3">{row.waves}</td> : null}
              <td className="py-3 text-right">{formatPoints(row.points)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {panel.rows.length === 0 ? <p className="mt-4 text-sm text-ink/60">No ranked waves in this sub-ranking yet.</p> : null}
    </div>
  );
}
