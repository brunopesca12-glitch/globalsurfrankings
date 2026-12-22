"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { normalizeHashtag } from "@/lib/leaderboard";
import {
  appointSubRankingKeeper,
  decideRemovalAppeal,
  markDoesNotBelong,
  requestRemovalAppeal,
  type AppealDecisionResult,
  type AppealRequestResult,
  type MarkResult,
} from "@/lib/subranking-removal-store";

function refresh(tag: string) {
  const normalized = normalizeHashtag(tag);
  revalidatePath("/hashboards");
  revalidatePath("/ranking");
  revalidatePath("/profile");
  revalidatePath("/pt/profile");
  if (normalized) revalidatePath(`/hashboards/${normalized}`);
}

export async function markSubRankingMember(tag: string, targetAthleteId: string): Promise<MarkResult> {
  const session = await auth().catch(() => null);
  if (!session?.user?.id) return { ok: false, error: "sign-in" };
  const result = await markDoesNotBelong(session.user.id, tag, targetAthleteId);
  if (result.ok) refresh(tag);
  return result;
}

export async function markSubRankingMemberForm(formData: FormData): Promise<void> {
  await markSubRankingMember(String(formData.get("tag") ?? ""), String(formData.get("targetId") ?? ""));
}

export async function requestSubRankingAppeal(tag: string, note: string): Promise<AppealRequestResult | { ok: false; error: "sign-in" }> {
  const session = await auth().catch(() => null);
  if (!session?.user?.id) return { ok: false, error: "sign-in" };
  const result = await requestRemovalAppeal(session.user.id, tag, note);
  if (result.ok) refresh(tag);
  return result;
}

export async function requestSubRankingAppealForm(formData: FormData): Promise<void> {
  await requestSubRankingAppeal(String(formData.get("tag") ?? ""), String(formData.get("note") ?? ""));
}

export async function decideSubRankingAppeal(input: {
  tag: string;
  athleteId: string;
  outcome: "restore" | "uphold";
  badFaithAthleteIds: readonly string[];
}): Promise<AppealDecisionResult | { ok: false; error: "sign-in" }> {
  const session = await auth().catch(() => null);
  if (!session?.user?.id) return { ok: false, error: "sign-in" };
  const result = await decideRemovalAppeal({
    keeperUserId: session.user.id,
    tagRaw: input.tag,
    athleteId: input.athleteId,
    outcome: input.outcome,
    badFaithAthleteIds: input.badFaithAthleteIds,
  });
  if (result.ok) refresh(input.tag);
  return result;
}

export async function decideSubRankingAppealForm(formData: FormData): Promise<void> {
  const outcome = formData.get("outcome") === "uphold" ? "uphold" : "restore";
  await decideSubRankingAppeal({
    tag: String(formData.get("tag") ?? ""),
    athleteId: String(formData.get("athleteId") ?? ""),
    outcome,
    badFaithAthleteIds: formData.getAll("badFaith").map(String),
  });
}

export async function appointSubRankingKeeperAction(tag: string, keeperUserId?: string): Promise<{ ok: true } | { ok: false; error: "sign-in" | "forbidden" | "missing" }> {
  const session = await auth().catch(() => null);
  if (!session?.user?.id) return { ok: false, error: "sign-in" };
  if (session.user.role !== "ADMIN" || session.user.amr !== "passkey") return { ok: false, error: "forbidden" };
  const result = await appointSubRankingKeeper(tag, keeperUserId || session.user.id);
  if (result.ok) refresh(tag);
  return result;
}

export async function appointSubRankingKeeperForm(formData: FormData): Promise<void> {
  await appointSubRankingKeeperAction(String(formData.get("tag") ?? ""));
}
