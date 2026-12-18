import type { Answer } from "@/lib/desktop-ux";

/**
 * Pairwise answers stored with a desktop placement.
 * `neighbor` means the wave already in the list is better.
 * `incoming` means the new wave is better.
 * An answer above the slot must prefer the neighbor. An answer below must prefer the new wave.
 * Ballots sealed without this field (the list on a phone, an empty list, anything sealed before
 * these rows existed) stay in the historical canonical shape: college, entry, place.
 */

export type PairSlot = "above" | "below";

export type PairWrite = {
  neighborEntryId: string;
  slot: PairSlot;
  answer: Answer;
};

const ID = /^[A-Za-z0-9_-]+$/;

export function parsePairField(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

/**
 * The answers for this slot, or null when they are missing, extra, or they contradict the slot.
 * `undefined` on the server means the client did not send answers (legacy seal). An array means
 * the desktop confirm did, and it has to match the neighbors of the place being sealed.
 */
export function acceptedPairs(
  raw: unknown,
  aboveEntryId: string | null,
  belowEntryId: string | null,
): PairWrite[] | null {
  if (!Array.isArray(raw)) return null;
  const expected: PairWrite[] = [];
  if (aboveEntryId != null) {
    if (!ID.test(aboveEntryId)) return null;
    expected.push({ neighborEntryId: aboveEntryId, slot: "above", answer: "neighbor" });
  }
  if (belowEntryId != null) {
    if (!ID.test(belowEntryId)) return null;
    expected.push({ neighborEntryId: belowEntryId, slot: "below", answer: "incoming" });
  }
  if (raw.length !== expected.length) return null;
  const used = new Set<string>();
  for (const need of expected) {
    const found = raw.some((item) => {
      if (item == null || typeof item !== "object") return false;
      const record = item as Record<string, unknown>;
      const neighbor = record.neighbor ?? record.neighborEntryId;
      return neighbor === need.neighborEntryId && record.slot === need.slot && record.answer === need.answer && !used.has(need.neighborEntryId);
    });
    if (!found) return null;
    used.add(need.neighborEntryId);
  }
  return expected;
}

export function pairsField(
  stack: readonly { id: string }[],
  place: number,
  answers: Readonly<Record<string, Answer>>,
): string {
  const rows: { neighbor: string; slot: PairSlot; answer: Answer }[] = [];
  if (place > 1) {
    const above = stack[place - 2];
    const answer = above ? answers[above.id] : undefined;
    if (above && answer) rows.push({ neighbor: above.id, slot: "above", answer });
  }
  if (place <= stack.length) {
    const below = stack[place - 1];
    const answer = below ? answers[below.id] : undefined;
    if (below && answer) rows.push({ neighbor: below.id, slot: "below", answer });
  }
  return JSON.stringify(rows);
}

type PairText = { answer: string; neighbor: string; slot: string };

/** One sealed item in RFC 8785 key order. No pairs: the historical `college, entry, place` text. */
export function canonicalBallotItem(item: {
  college: string;
  entry: string;
  place: number;
  pairs?: readonly PairText[];
}): string {
  const pairs = [...(item.pairs ?? [])].sort((a, b) =>
    a.slot < b.slot ? -1 : a.slot > b.slot ? 1 : a.neighbor < b.neighbor ? -1 : a.neighbor > b.neighbor ? 1 : 0,
  );
  const pairText =
    pairs.length === 0
      ? ""
      : `,"pairs":[${pairs
          .map((pair) => `{"answer":${JSON.stringify(pair.answer)},"neighbor":${JSON.stringify(pair.neighbor)},"slot":${JSON.stringify(pair.slot)}}`)
          .join(",")}]`;
  return `{"college":${JSON.stringify(item.college)},"entry":${JSON.stringify(item.entry)}${pairText},"place":${item.place}}`;
}
