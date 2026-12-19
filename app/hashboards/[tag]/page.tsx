import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { CategoryCode, Sex } from "@prisma/client";
import { DEMO_THEME_SLUG, themeBySlug } from "@/lib/catalogue";
import { CATEGORY_LABEL } from "@/lib/category";
import { getHashtagBoard, listHashtags } from "@/lib/data";
import { sexLabel } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { keepPtPath } from "@/lib/locale-path";
import { RankingColumn } from "@/components/RankingColumn";
import { auth } from "@/lib/auth";
import { getAthleteByUser } from "@/lib/data";
import { sequenceColumns } from "@/lib/ranking-columns";
import { tagRows } from "@/lib/tag-rows";
import { normalizeHashtag } from "@/lib/leaderboard";
import { isPublicSubrankingTag, withoutReservedSubrankingTags } from "@/lib/reserved-subranking-tags";
import { subRankingCopy } from "@/lib/sub-ranking-copy";
import { rankingDivisions } from "@/lib/ranking-divisions";
import { SubrankingRemovalPanel } from "@/components/SubrankingRemovalPanel";
import { loadRemovalPanel } from "@/lib/subranking-removal-store";

export const metadata: Metadata = { title: "Sub-ranking" };

export default async function HashboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ tag: string }>;
  searchParams: Promise<{ category?: string; sex?: string }>;
}) {
  const locale = await getLocale();
  const copy = subRankingCopy(locale);
  const { tag: raw } = await params;
  const query = await searchParams;
  const tag = normalizeHashtag(decodeURIComponent(raw));
  if (!tag || !isPublicSubrankingTag(tag)) notFound();
  const theme = themeBySlug(DEMO_THEME_SLUG)!;
  const category = (query.category as CategoryCode) || "OPEN";
  const sex: Sex = query.sex === "W" ? "W" : "M";
  const allowed = (theme.categories as readonly string[]).includes(category) ? category : "OPEN";
  const board = tag ? await getHashtagBoard(tag, allowed, sex) : null;
  const tags = withoutReservedSubrankingTags(await listHashtags());
  const session = await auth().catch(() => null);
  const viewer = session?.user?.id ? ((await getAthleteByUser(session.user.id).catch(() => null))?.id ?? null) : null;
  const removal = session?.user?.id && tag ? await loadRemovalPanel(session.user.id, session.user.role, tag) : null;

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-12 md:px-10">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">
        <Link href="/hashboards" className="hover:text-ocean">
          {copy.listTitle}
        </Link>
      </p>
      <h1 className="mt-2 font-serif text-5xl">#{tag || "—"}</h1>
      <p className="mt-4 max-w-2xl text-ink/80">{copy.tagLead(locale === "pt" ? theme.namePt : theme.name)}</p>
      {removal ? <SubrankingRemovalPanel view={removal} /> : null}
      <div className="mt-6 flex flex-wrap gap-2 text-sm">
        {tags.map((item) => (
          <Link
            key={item}
            href={`/hashboards/${item}?category=${allowed}&sex=${sex}`}
            className={`border px-2 py-1 hover:border-ocean ${item === tag ? "border-ocean bg-ocean text-paper" : "border-line"}`}
          >
            #{item}
          </Link>
        ))}
        {tags.length === 0 ? <span className="text-ink/60">No hashtags on the circuit yet.</span> : null}
      </div>
      <p className="mt-4 text-xs uppercase tracking-wider text-ink/55">Division · gender division</p>
      <div className="mt-2 flex flex-wrap gap-2 text-sm">
        {rankingDivisions("en").filter((division) => (theme.categories as readonly string[]).includes(division.category)).map((division) => (
          <Link
            key={division.id}
            href={`/hashboards/${tag}?category=${division.category}&sex=${division.sex}`}
            className={`border px-2 py-1 ${division.category === allowed && division.sex === sex ? "border-ocean bg-ocean text-paper" : "border-line"}`}
          >
            {division.label}
          </Link>
        ))}
      </div>
      {!board ? (
        <p className="mt-8 text-sm text-ink/60">The demo board is not in the database yet.</p>
      ) : (
        <>
          <p className="mt-8 text-sm text-ink/60">
            World N on this board = {board.placedAthletes} athletes placed. Hashtag N = {board.rows.length}.
          </p>
          {board.rows.length === 0 ? (
            <p className="mt-3 rounded-[10px] border border-[#d9dde0] bg-[#f4f6f6] px-3 py-6 text-sm text-ink/60">
              Nobody with #{tag} on this board yet.{" "}
              <Link href={keepPtPath("/profile", locale)} className="text-ocean">
                Add it on your profile
              </Link>{" "}
              or{" "}
              <Link href="/enter" className="text-ocean">
                enter a wave
              </Link>
              .
            </p>
          ) : (
            // Bruno 08/12 22:50: one sub-ranking only, poured into three columns in sequence.
            <div className="mt-3 grid gap-4 md:grid-cols-3" data-testid="tag-columns">
              {sequenceColumns(tagRows(board, viewer)).map((column, index) => (
                <RankingColumn
                  key={index}
                  testId={`tag-column-${index + 1}`}
                  title={index === 0 ? `#${tag}` : `#${tag} · ${column[0]?.place ?? ""}–${column.at(-1)?.place ?? ""}`}
                  subtitle={`${CATEGORY_LABEL[allowed]} ${sexLabel(sex)}`}
                  rows={column}
                  emptyLabel=""
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
