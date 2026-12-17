import { createHash, createHmac, randomBytes } from "node:crypto";
import { eyeLevel, type EyeLevel } from "@/lib/eye";
import { ordinalMedian } from "@/lib/median";

export const DEFAULT_VERDICT_QUORUM = 7;
export const DEFAULT_CALIBRATION_MINIMUM = 1;

export type HoldDecision = "rank" | "quorum";

export function verdictQuorum(env: NodeJS.ProcessEnv = process.env): number {
  return positiveInt(env.GSR_VERDICT_QUORUM, DEFAULT_VERDICT_QUORUM);
}

export function calibrationMinimum(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.GSR_CALIBRATION_MINIMUM?.trim();
  if (!raw) return DEFAULT_CALIBRATION_MINIMUM;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) return DEFAULT_CALIBRATION_MINIMUM;
  return value;
}

/**
 * Server-only. Never send this to the browser, never log it, never print it.
 * Production fails closed when it is missing. Other environments return "" so a
 * published fallback secret is never used.
 */
export function receiptHmacSecret(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env.GSR_RECEIPT_HMAC_SECRET?.trim() ?? "";
  if (raw.length > 0) return raw;
  if (env.VERCEL_ENV === "production") {
    throw new Error("GSR_RECEIPT_HMAC_SECRET is not set");
  }
  return "";
}

function positiveInt(raw: string | undefined, fallback: number): number {
  const value = Number(raw?.trim());
  if (!Number.isInteger(value) || value < 1) return fallback;
  return value;
}

export type QuorumJudge = {
  userId: string;
  /** Reputation only. A verdict does not require calibration. */
  calibrated?: boolean;
  qualified?: boolean;
  /** Art. 15. The athlete's own ranking does not count. */
  own?: boolean;
  /** Art. 39. A voided ballot does not count. */
  voided?: boolean;
};

/** Distinct judges who placed the wave. Calibration is not a gate. */
export function quorumCount(judges: readonly QuorumJudge[]): number {
  const ids = new Set<string>();
  for (const judge of judges) {
    if (!judge.userId || judge.own || judge.voided) continue;
    ids.add(judge.userId);
  }
  return ids.size;
}

/** Once the quorum is in, that panel's place is the verdict. Agreement does not send it back. */
export function mondayGate(input: { judges: readonly QuorumJudge[]; quorum: number }): HoldDecision {
  if (quorumCount(input.judges) < input.quorum) return "quorum";
  return "rank";
}

export type PairTally = { subjectId: string; probeId: string; better: number; worse: number };

export type DuelAgreement = {
  subjectId: string;
  probeId: string;
  agree: number;
  total: number;
  majority: "BETTER" | "WORSE";
};

export function duelAgreements(pairs: readonly PairTally[]): DuelAgreement[] {
  return pairs
    .map((pair) => {
      const total = pair.better + pair.worse;
      const betterWins = pair.better >= pair.worse;
      return {
        subjectId: pair.subjectId,
        probeId: pair.probeId,
        agree: betterWins ? pair.better : pair.worse,
        total,
        majority: betterWins ? ("BETTER" as const) : ("WORSE" as const),
      };
    })
    .filter((pair) => pair.total > 0);
}

/**
 * Lowest agreement among duels seen by two or more judges.
 * With no shared duel, the share of judges who landed on the median place.
 */
/** Zero votes must not read as full agreement. */
export function agreementCopy(voteCount: number, agreement: number, locale: "en" | "pt" = "en"): string {
  const word = locale === "pt" ? "Concordância" : "Agreement";
  if (!Number.isFinite(voteCount) || voteCount <= 0) return `${word} —.`;
  return `${word} ${Math.round(agreement * 100)}%.`;
}

export function waveAgreement(duels: readonly DuelAgreement[], places: readonly number[]): number {
  const shared = duels.filter((duel) => duel.total >= 2);
  if (shared.length > 0) {
    return Math.min(...shared.map((duel) => duel.agree / duel.total));
  }
  if (places.length === 0) return 1;
  const median = ordinalMedian(places);
  if (median == null) return 1;
  return places.filter((place) => place === median).length / places.length;
}

export function isOutlier(input: { place: number | null; median: number | null }): boolean {
  if (input.place == null || input.median == null) return false;
  return Math.abs(input.place - input.median) >= 3;
}

/**
 * A code for one judge on one wave. It changes on the next wave, so votes cannot be
 * linked across time. The pepper stays on the server and is not part of the public line.
 */
export function waveJudgeCode(userId: string, waveId: string, secret: string): string {
  if (!secret) throw new Error("GSR_RECEIPT_HMAC_SECRET is not set");
  return `J-${createHmac("sha256", secret).update(`${userId}|${waveId}`).digest("hex").slice(0, 8).toUpperCase()}`;
}

export function newNonce(): string {
  return randomBytes(16).toString("hex");
}

export type CanonicalVote = {
  voteId: string;
  subjectId: string;
  probeId: string;
  choice: "BETTER" | "WORSE";
  timestamp: string;
  nonce: string;
};

/**
 * The public line that is hashed. It has the vote, the two waves, the choice, the time,
 * and a random nonce. It does not contain a judge id or a code, so the hash cannot be
 * searched for a person. The nonce is revealed with the line so the hash can be checked.
 */
export function canonicalVote(vote: CanonicalVote): string {
  return [vote.voteId, vote.subjectId, vote.probeId, vote.choice, vote.timestamp, vote.nonce].join("|");
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function voteHash(vote: CanonicalVote): string {
  return sha256Hex(canonicalVote(vote));
}

/**
 * Sorted leaves. A parent is SHA-256 of `left|right`. An odd leaf is paired
 * with itself. An empty list hashes the empty string.
 * `chainTx` on the stored root is unused until a later on-chain anchor.
 */
export function merkleRoot(leaves: readonly string[]): string {
  const level = [...leaves].map((leaf) => leaf.toLowerCase()).sort();
  if (level.length === 0) return sha256Hex("");
  let layer = level;
  while (layer.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < layer.length; i += 2) {
      const left = layer[i]!;
      const right = layer[i + 1] ?? left;
      next.push(sha256Hex(`${left}|${right}`));
    }
    layer = next;
  }
  return layer[0]!;
}

export function holdCopy(reason: string | null | undefined, _quorum: number, locale: "en" | "pt" = "en"): string | null {
  if (reason === "QUORUM") {
    return locale === "pt"
      ? "Esta onda ainda não tem colocação. Ela passa para a próxima segunda."
      : "This wave is not ranked yet. It rolls to next Monday.";
  }
  return null;
}

/** "Verdict final" only after the quorum of qualified judges is in. */
export function finalLine(judges: number, quorum = DEFAULT_VERDICT_QUORUM, locale: "en" | "pt" = "en"): string | null {
  if (!Number.isInteger(judges) || judges < quorum) return null;
  if (locale === "pt") {
    const noun = judges === 1 ? "juiz qualificado" : "juízes qualificados";
    return `Julgada por ${judges} ${noun}.`;
  }
  const noun = judges === 1 ? "judge" : "judges";
  return `Judged by ${judges} qualified ${noun}.`;
}

export function levelName(score: number): EyeLevel {
  return eyeLevel(score);
}
