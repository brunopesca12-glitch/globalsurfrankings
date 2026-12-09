import type { ColumnRow } from "@/lib/ranking-columns";

/** One sub-ranking as a Rankings-style column (components/RankingColumn). */
export type SubRankingColumn = {
  tag: string;
  subtitle: string;
  rows: ColumnRow[];
  mine: ColumnRow | null;
  seeHref: string;
};
