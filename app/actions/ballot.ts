"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { getLocale } from "@/lib/locale";
import { auth } from "@/lib/auth";
import { clearLegacyWatch, type WatchCookie } from "@/lib/judge-watch";
import { judgeMediaRefusesBallot } from "@/lib/judge-media-guard";
import { applyBallotComparison, placeOnStack, saveRankingOrder, sealFinishedBallot, undoBallotComparison, undoStackPlacement } from "@/lib/judge-queue";

export async function castComparison(formData: FormData) {
  const session = await auth();
  if (!session?.user) return redirectToSignIn(await getLocale());
  const ballotId = String(formData.get("ballotId") ?? "");
  const raw = String(formData.get("comparison") ?? "");
  if (raw !== "better" && raw !== "worse") redirect("/judge/ballot?error=1");
  if (await judgeMediaRefusesBallot(session.user.id, ballotId)) redirect("/judge/ballot?error=1");
  const jar = await cookies();
  clearLegacyWatch(jar);
  const watched = jar.getAll() as WatchCookie[];
  const outcome = await applyBallotComparison(session.user.id, ballotId, raw, watched);
  if (outcome === "sealed") redirect("/judge/ballot?sealed=1");
  if (outcome === "closed") redirect("/judge/ballot?error=week");
  if (outcome === "rejected") redirect("/judge/ballot?error=1");
  redirect("/judge/ballot");
}

export async function sealPlacement(formData: FormData) {
  const session = await auth();
  if (!session?.user) return redirectToSignIn(await getLocale());
  const ballotId = String(formData.get("ballotId") ?? "");
  if (await judgeMediaRefusesBallot(session.user.id, ballotId)) redirect("/judge/ballot?error=1");
  const jar = await cookies();
  clearLegacyWatch(jar);
  const outcome = await sealFinishedBallot(session.user.id, ballotId, jar.getAll());
  if (outcome === "sealed") redirect("/judge/ballot?sealed=1");
  if (outcome === "closed") redirect("/judge/ballot?error=week");
  redirect("/judge/ballot?error=1");
}

export async function placeWave(formData: FormData) {
  const session = await auth();
  if (!session?.user) return redirectToSignIn(await getLocale());
  const ballotId = String(formData.get("ballotId") ?? "");
  const place = Number(formData.get("place"));
  if (await judgeMediaRefusesBallot(session.user.id, ballotId)) redirect("/judge/ballot?error=1");
  const jar = await cookies();
  clearLegacyWatch(jar);
  const outcome = await placeOnStack(session.user.id, ballotId, place, jar.getAll());
  if (outcome === "sealed") redirect(`/judge/ballot?sealed=1&place=${place}`);
  if (outcome === "closed") redirect("/judge/ballot?error=week");
  if (outcome === "early") redirect("/judge/ballot?error=watch");
  redirect("/judge/ballot?error=1");
}

export async function undoPlacement(formData: FormData) {
  const session = await auth();
  if (!session?.user) return redirectToSignIn(await getLocale());
  const ballotId = String(formData.get("ballotId") ?? "");
  const outcome = await undoStackPlacement(session.user.id, ballotId);
  if (outcome === "closed") redirect("/judge/ballot?error=closed");
  if (outcome === "used") redirect("/judge/ballot?error=undo");
  if (outcome === "rejected") redirect("/judge/ballot?error=1");
  redirect("/judge/ballot");
}

export async function saveRanking(formData: FormData) {
  const session = await auth();
  if (!session?.user) return redirectToSignIn(await getLocale());
  const ballotId = String(formData.get("ballotId") ?? "");
  const order = String(formData.get("order") ?? "");
  if (await judgeMediaRefusesBallot(session.user.id, ballotId)) redirect("/judge/ballot?error=1");
  const jar = await cookies();
  clearLegacyWatch(jar);
  const outcome = await saveRankingOrder(session.user.id, ballotId, order, jar.getAll());
  if (outcome === "saved") redirect("/judge/ballot?sealed=1");
  if (outcome === "closed") redirect("/judge/ballot?error=week");
  redirect("/judge/ballot?error=1");
}

export async function undoComparison(formData: FormData) {
  const session = await auth();
  if (!session?.user) return redirectToSignIn(await getLocale());
  const ballotId = String(formData.get("ballotId") ?? "");
  const outcome = await undoBallotComparison(session.user.id, ballotId);
  if (outcome === "rejected") redirect("/judge/ballot?error=1");
  redirect("/judge/ballot");
}
