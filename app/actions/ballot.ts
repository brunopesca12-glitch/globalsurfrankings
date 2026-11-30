"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { watchedClips, watchSecret, WATCH_COOKIE } from "@/lib/judge-watch";
import { applyBallotComparison, placeOnStack, saveRankingOrder, sealFinishedBallot, undoBallotComparison, undoStackPlacement } from "@/lib/judge-queue";

export async function castComparison(formData: FormData) {
  const session = await auth();
  if (!session?.user) redirect("/sign-in");
  const ballotId = String(formData.get("ballotId") ?? "");
  const raw = String(formData.get("comparison") ?? "");
  if (raw !== "better" && raw !== "worse") redirect("/judge/ballot?error=1");
  const jar = await cookies();
  const watched = watchedClips(jar.get(WATCH_COOKIE)?.value, session.user.id, watchSecret());
  const outcome = await applyBallotComparison(session.user.id, ballotId, raw, watched);
  if (outcome === "sealed") redirect("/judge/ballot?sealed=1");
  if (outcome === "rejected") redirect("/judge/ballot?error=1");
  redirect("/judge/ballot");
}

export async function sealPlacement(formData: FormData) {
  const session = await auth();
  if (!session?.user) redirect("/sign-in");
  const ballotId = String(formData.get("ballotId") ?? "");
  const jar = await cookies();
  const clips = watchedClips(jar.get(WATCH_COOKIE)?.value, session.user.id, watchSecret());
  const outcome = await sealFinishedBallot(session.user.id, ballotId, clips);
  if (outcome === "sealed") redirect("/judge/ballot?sealed=1");
  redirect("/judge/ballot?error=1");
}

export async function placeWave(formData: FormData) {
  const session = await auth();
  if (!session?.user) redirect("/sign-in");
  const ballotId = String(formData.get("ballotId") ?? "");
  const place = Number(formData.get("place"));
  const jar = await cookies();
  const clips = watchedClips(jar.get(WATCH_COOKIE)?.value, session.user.id, watchSecret());
  const outcome = await placeOnStack(session.user.id, ballotId, place, clips);
  if (outcome === "sealed") redirect(`/judge/ballot?sealed=1&place=${place}`);
  redirect("/judge/ballot?error=1");
}

export async function undoPlacement(formData: FormData) {
  const session = await auth();
  if (!session?.user) redirect("/sign-in");
  const ballotId = String(formData.get("ballotId") ?? "");
  const outcome = await undoStackPlacement(session.user.id, ballotId);
  if (outcome === "rejected") redirect("/judge/ballot?error=1");
  redirect("/judge/ballot");
}

export async function saveRanking(formData: FormData) {
  const session = await auth();
  if (!session?.user) redirect("/sign-in");
  const ballotId = String(formData.get("ballotId") ?? "");
  const order = String(formData.get("order") ?? "");
  const jar = await cookies();
  const clips = watchedClips(jar.get(WATCH_COOKIE)?.value, session.user.id, watchSecret());
  const outcome = await saveRankingOrder(session.user.id, ballotId, order, clips);
  if (outcome === "saved") redirect("/judge/ballot?sealed=1");
  redirect("/judge/ballot?error=1");
}

export async function undoComparison(formData: FormData) {
  const session = await auth();
  if (!session?.user) redirect("/sign-in");
  const ballotId = String(formData.get("ballotId") ?? "");
  const outcome = await undoBallotComparison(session.user.id, ballotId);
  if (outcome === "rejected") redirect("/judge/ballot?error=1");
  redirect("/judge/ballot");
}
