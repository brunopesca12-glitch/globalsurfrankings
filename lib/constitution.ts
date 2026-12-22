/**
 * Constitutional constants from the GSR white paper v11.9 and term sheet.
 * Season One is 1 January 2027 – 31 October 2027. Weekly points are Art. 19.
 * Changing these is a governance act, not a product tweak.
 * The house never competes. Ocean athletes are never charged.
 * The platform mirrors the escrow. It does not hold or pay the purse.
 */

export const OCEAN_ENTRY_TOLL_CENTS = 0;
export const POOL_TOLL_CENTS = 2_000;
/** One wave per athlete, per modality, per competition week. Pool modalities count. The week key is `submissionWeek`. */
export const WAVES_PER_MODALITY_PER_ISO_WEEK = 1;

/** 84% of a theme ticket, all of it to surfers: competitors plus surfer-judges. */
export const SURFER_RAIL_BPS = 8_400;
export const ATHLETE_RAIL_BPS = SURFER_RAIL_BPS;
/** 78% prize money. */
export const COMPETITOR_RAIL_BPS = 7_800;
/**
 * 6% judges' fee. Professionals and Legends are the only paid colleges, 3% each.
 * Public, Ranked, and Chamber are never paid. Payouts stay behind GSR_PAYOUTS_ENABLED.
 */
export const JUDGE_RAIL_BPS = 600;
export const PROFESSIONALS_RAIL_BPS = 300;
export const LEGENDS_RAIL_BPS = 300;
export const PLATFORM_RAIL_BPS = 1_600;

/** Seventeen modalities, judged all season. */
export const FOUNDING_THEME_COUNT = 17;
/**
 * Printed week count, used only as a calendar index.
 * Season One's Mondays are counted from the calendar, not from this constant.
 * This constant is a week count, not an amount.
 */
export const FOUNDING_WEEKS = 52;

/** Of the 78% prize money: 53% season tables, 36% weekly race, 11% world champions' fund. */
export const PURSE_WEIGHTS = {
  seasonTable: 5_300,
  weekly: 3_600,
  overall: 1_100,
} as const;

/**
 * Distinct judges, summed across colleges, before a wave's verdict is valid.
 * A college does not have its own quorum.
 */
export const VERDICT_JUDGE_QUORUM = 3;
/**
 * Placements of other athletes' waves that release every wave this athlete sent in that competition week.
 */
export const WEEKLY_PLACEMENTS = 3;
/**
 * Ballots in one competition week. The white paper calls the duty about fifteen minutes;
 * eight ballots is the queue this MVP draws.
 */
export const WEEKLY_JUDGING_BALLOTS = 8;
/** Chamber is the top fifth of each modality table, rounded up, and at least one athlete. */
export const CHAMBER_FRACTION = 0.2;

export const CLUB_SERVICE_FEE_BPS = 2_000;

/** Art. 19. 1st place on a weekly board. The table is not scaled by field size. */
export const POINTS_BASE = 1_000;
/** Art. 19. 1st through 22nd. 23rd onward is PARTICIPATION_POINTS. The 20% cutoff is not a points rule. */
export const PLACEMENT_POINTS = [
  POINTS_BASE,
  571,
  393,
  321,
  250,
  179,
  125,
  89,
  64,
  43,
  37,
  32,
  27,
  23,
  20,
  17,
  15,
  13,
  11,
  9,
  8,
  7,
] as const;
/** Art. 19. 23rd onward, any valid wave. */
export const PARTICIPATION_POINTS = 5;

/** Podium curve, shares of the six. Sum 100. On a large field this is 80% of the table. */
export const PODIUM_CURVE = [35, 20, 14, 12, 10, 9] as const;
/** Large-field podium, basis points of the edition table (28% … 7.2%). Sum 8_000. */
export const LARGE_FIELD_PODIUM_BPS = [2_800, 1_600, 1_120, 960, 800, 720] as const;
/** Places 7 through the top fifth share this slice of the table, equally, capped at sixth. */
export const TAIL_POOL_BPS = 2_000;
export const SIXTH_CAP_BPS = 720;
export const PAID_FIELD_FRACTION = 0.2;

export type EditionId = "OPEN_M" | "OPEN_W" | "MASTERS_40_M" | "MASTERS_40_W";

export type Edition = {
  id: EditionId;
  category: "OPEN" | "MASTERS_40";
  sex: "M" | "W";
  label: string;
  /**
   * Basis points of the title's season table. The four divisions sum to 10_000.
   * The rule is pro-rata to each division's field; before any field exists the
   * divisions are weighted equally.
   */
  shareBps: number;
};

export const EDITIONS: readonly Edition[] = [
  { id: "OPEN_M", category: "OPEN", sex: "M", label: "Open — Men", shareBps: 2_500 },
  { id: "OPEN_W", category: "OPEN", sex: "W", label: "Open — Women", shareBps: 2_500 },
  { id: "MASTERS_40_M", category: "MASTERS_40", sex: "M", label: "Masters 40+ — Men", shareBps: 2_500 },
  { id: "MASTERS_40_W", category: "MASTERS_40", sex: "W", label: "Masters 40+ — Women", shareBps: 2_500 },
] as const;

export function splitTicketCents(ticketCents: number): {
  athleteCents: number;
  competitorCents: number;
  judgeCents: number;
  professionalsCents: number;
  legendsCents: number;
  platformCents: number;
} {
  if (!Number.isInteger(ticketCents) || ticketCents < 0) {
    throw new Error("ticketCents must be a non-negative integer");
  }
  const [athleteCents, platformCents] = allocateByWeights(ticketCents, [SURFER_RAIL_BPS, PLATFORM_RAIL_BPS]);
  const [competitorCents, judgeCents] = allocateByWeights(athleteCents!, [COMPETITOR_RAIL_BPS, JUDGE_RAIL_BPS]);
  const [professionalsCents, legendsCents] = allocateByWeights(judgeCents!, [PROFESSIONALS_RAIL_BPS, LEGENDS_RAIL_BPS]);
  return {
    athleteCents: athleteCents!,
    competitorCents: competitorCents!,
    judgeCents: judgeCents!,
    professionalsCents: professionalsCents!,
    legendsCents: legendsCents!,
    platformCents: platformCents!,
  };
}

export function allocateByWeights(total: number, weights: readonly number[]): number[] {
  if (!Number.isInteger(total) || total < 0) {
    throw new Error("total must be a non-negative integer");
  }
  if (weights.length === 0) return [];
  if (weights.some((weight) => !Number.isInteger(weight) || weight < 0)) {
    throw new Error("weights must be non-negative integers");
  }
  const sum = weights.reduce((acc, weight) => acc + weight, 0);
  if (sum === 0) return weights.map(() => 0);
  const exact = weights.map((weight) => (weight * total) / sum);
  const floors = exact.map((value) => Math.floor(value));
  const remainder = total - floors.reduce((acc, value) => acc + value, 0);
  const order = exact
    .map((value, index) => ({ index, fraction: value - floors[index]! }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  const shares = [...floors];
  for (let i = 0; i < remainder; i += 1) {
    shares[order[i]!.index] += 1;
  }
  return shares;
}

/** Splits the 78% prize money. The 6% judges' fee is not part of this purse. */
export function splitAffixedPurse(competitorCents: number): {
  seasonTableCents: number;
  weeklyCents: number;
  overallCents: number;
} {
  const [seasonTableCents, weeklyCents, overallCents] = allocateByWeights(competitorCents, [
    PURSE_WEIGHTS.seasonTable,
    PURSE_WEIGHTS.weekly,
    PURSE_WEIGHTS.overall,
  ]);
  return { seasonTableCents: seasonTableCents!, weeklyCents: weeklyCents!, overallCents: overallCents! };
}

export function editionSeasonTableCents(seasonTableCents: number, shareBps: number): number {
  if (!Number.isInteger(shareBps) || shareBps < 0) {
    throw new Error("shareBps must be a non-negative integer");
  }
  return Math.floor((seasonTableCents * shareBps) / 10_000);
}

/**
 * Upload rules stated by Bruno on 08/12/2026 (t692u) and authorised for this file by Kai (15:46).
 * (a) Only action in the water: no footage out of the water (walking in, walking on the sand, chatting).
 * (b) "As long as there is action, bystanders are irrelevant": other surfers paddling, in the lineup, or a second surfer on the wave (a burn) are always allowed.
 */
export const UPLOAD_RULES = {
  waterOnly: {
    en: "Only action in the water: the video cannot show footage out of the water, such as a surfer walking into the water, walking on the sand, or chatting.",
    pt: "Só ação dentro da água: o vídeo não pode ter imagem fora da água, como surfista entrando na água, andando na areia ou conversando.",
  },
  bystanders: {
    en: "As long as there is action, bystanders are irrelevant: other surfers paddling, in the lineup, or a second surfer on the same wave (a burn) are always allowed.",
    pt: "Desde que haja ação, os coadjuvantes são irrelevantes: outros surfistas remando, no outside ou um segundo surfista na mesma onda (uma burn) são sempre permitidos.",
  },
} as const;
