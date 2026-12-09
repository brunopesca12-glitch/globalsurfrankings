import { BoardName } from "@/components/BoardName";
import { LocaleHref } from "@/components/LocaleSwitch";
import { formatPoints } from "@/lib/format";
import type { ColumnRow } from "@/lib/ranking-columns";

function Line({ row }: { row: ColumnRow }) {
  return (
    <li
      data-testid={row.me ? "ranking-column-me" : "ranking-column-row"}
      className={`flex min-h-11 items-center gap-3 rounded-[10px] border px-3 py-2 ${row.me ? "border-[#0b0d0e] bg-[#c8ff3d]" : "border-[#d9dde0] bg-[#f4f6f6]"}`}
    >
      <span className="w-7 text-center font-serif text-[20px] text-[#59636a]">{row.place}</span>
      <span className={`min-w-0 flex-1 truncate font-serif text-[17px] uppercase leading-tight ${row.me ? "font-bold" : ""}`}>
        {row.me ? (
          <strong className="font-bold">
            <BoardName name={row.name} slug={row.slug} publicProfile={row.publicProfile} />
          </strong>
        ) : (
          <BoardName name={row.name} slug={row.slug} publicProfile={row.publicProfile} />
        )}
      </span>
      <span className="text-right">
        <span className="block font-serif text-[18px] leading-none">{formatPoints(row.points)}</span>
        <span className="text-[10px] uppercase tracking-wider text-[#59636a]">pts</span>
      </span>
    </li>
  );
}

/** One ranking column of the 3-column layout (Bruno 08/12 22:49; global column highlighted 09/12 10:02). */
export function RankingColumn({
  title,
  subtitle,
  rows,
  mine = null,
  seeHref,
  seeLabel,
  highlight = false,
  emptyLabel,
  testId,
}: {
  title: string;
  subtitle?: string;
  rows: ColumnRow[];
  mine?: ColumnRow | null;
  seeHref?: string;
  seeLabel?: string;
  highlight?: boolean;
  emptyLabel: string;
  testId?: string;
}) {
  return (
    <section
      data-testid={testId}
      data-highlight={highlight ? "global" : undefined}
      className={`min-w-0 rounded-[14px] ${highlight ? "border border-[#c9e88a] bg-[#f3fbe2] p-3" : "p-3"}`}
    >
      <h2 className="inline-block rounded-md border border-[#0b0d0e] bg-[#c8ff3d] px-2.5 py-1 font-serif text-[22px] uppercase leading-tight text-[#0b0d0e]">
        {title}
      </h2>
      {subtitle ? <p className="mt-1.5 text-[12px] text-[#59636a]">{subtitle}</p> : null}
      <ol className="mt-2 space-y-1.5">
        {rows.length === 0 ? (
          <li className="rounded-[10px] border border-[#d9dde0] bg-[#f4f6f6] px-3 py-4 text-[13px] text-[#59636a]">{emptyLabel}</li>
        ) : (
          rows.map((row) => <Line key={row.athleteId} row={row} />)
        )}
      </ol>
      {mine ? (
        <ol className="mt-1.5 space-y-1.5" aria-label="Your place">
          <li aria-hidden className="px-3 text-[#59636a]">…</li>
          <Line row={mine} />
        </ol>
      ) : null}
      {seeHref && seeLabel ? (
        <LocaleHref href={seeHref} className="mt-2 inline-flex min-h-11 items-center gap-1 text-[13px] text-[#3f6b00] underline">
          {seeLabel} →
        </LocaleHref>
      ) : null}
    </section>
  );
}
