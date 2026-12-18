"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { getLocale } from "@/lib/locale";
import { auth } from "@/lib/auth";
import { clearLegacyWatch, type WatchCookie } from "@/lib/judge-watch";
import { judgeMediaRefusesBallot } from "@/lib/judge-media-guard";
import { LOCALE_COOKIE, signInHref } from "@/lib/locale-path";
import { parseRankOrder } from "@/lib/comparison";
import { placeOutcomeState, type PlaceState } from "@/lib/place-confirm";
import { waveLeftJudging, applyBallotComparison, placeOnStack, placeOnStackResult, saveRankingOrder, sealFinishedBallot, undoBallotComparison, undoStackPlacement } from "@/lib/judge-queue";
import { parsePairField } from "@/lib/pair-answers";

/**
 * Where a refused save goes. When the wave left judging (its ballot is gone, or its minor surfer
 * has no active guardian consent) the page says so and shows the refreshed desk. Any other
 * refusal keeps the generic "not saved" notice.
 */
async function refusedTarget(userId: string, ballotIds: readonly string[]): Promise<string> {
  for (const id of ballotIds) {
    if (await waveLeftJudging(userId, id)) return "/judge/ballot?error=left";
  }
  return "/judge/ballot?error=1";
}

export async function castComparison(formData: FormData) {
  const session = await auth();
  if (!session?.user) return redirectToSignIn(await getLocale());
  const ballotId = String(formData.get("ballotId") ?? "");
  const raw = String(formData.get("comparison") ?? "");
  if (raw !== "better" && raw !== "worse") redirect("/judge/ballot?error=1");
  if (await judgeMediaRefusesBallot(session.user.id, ballotId)) redirect(await refusedTarget(session.user.id, [ballotId]));
  const jar = await cookies();
  clearLegacyWatch(jar);
  const watched = jar.getAll() as WatchCookie[];
  const outcome = await applyBallotComparison(session.user.id, ballotId, raw, watched);
  if (outcome === "sealed") redirect("/judge/ballot?sealed=1");
  if (outcome === "closed") redirect("/judge/ballot?error=week");
  if (outcome === "rejected") redirect(await refusedTarget(session.user.id, [ballotId]));
  redirect("/judge/ballot");
}

export async function sealPlacement(formData: FormData) {
  const session = await auth();
  if (!session?.user) return redirectToSignIn(await getLocale());
  const ballotId = String(formData.get("ballotId") ?? "");
  if (await judgeMediaRefusesBallot(session.user.id, ballotId)) redirect(await refusedTarget(session.user.id, [ballotId]));
  const jar = await cookies();
  clearLegacyWatch(jar);
  const outcome = await sealFinishedBallot(session.user.id, ballotId, jar.getAll());
  if (outcome === "sealed") redirect("/judge/ballot?sealed=1");
  if (outcome === "closed") redirect("/judge/ballot?error=week");
  redirect(await refusedTarget(session.user.id, [ballotId]));
}

export async function placeWave(formData: FormData) {
  const session = await auth();
  if (!session?.user) return redirectToSignIn(await getLocale());
  const ballotId = String(formData.get("ballotId") ?? "");
  const place = Number(formData.get("place"));
  if (await judgeMediaRefusesBallot(session.user.id, ballotId)) redirect(await refusedTarget(session.user.id, [ballotId]));
  const jar = await cookies();
  clearLegacyWatch(jar);
  const outcome = await placeOnStack(session.user.id, ballotId, place, jar.getAll());
  if (outcome === "sealed") redirect(`/judge/ballot?sealed=1&place=${place}`);
  if (outcome === "closed") redirect("/judge/ballot?error=week");
  if (outcome === "early") redirect("/judge/ballot?error=watch");
  redirect(await refusedTarget(session.user.id, [ballotId]));
}

/**
 * The list screen's confirm. Same checks as `placeWave`, but it returns a state
 * instead of redirecting: the form shows a refusal on screen, and on success the
 * browser loads the saved screen itself. It never throws to the page, so a
 * failed save cannot leave a blank screen.
 */
export async function placeWaveState(_previous: PlaceState, formData: FormData): Promise<PlaceState> {
  let locale: "en" | "pt" = "en";
  try {
    locale = await getLocale();
    const session = await auth();
    if (!session?.user) {
      const jar = await cookies();
      const head = await headers();
      const path = signInHref({
        pathname: locale === "pt" ? "/pt" : "/",
        cookie: jar.get(LOCALE_COOKIE)?.value,
        acceptLanguage: head.get("accept-language"),
      });
      return { status: "signin", href: path };
    }
    const ballotId = String(formData.get("ballotId") ?? "");
    const place = Number(formData.get("place"));
    if (await judgeMediaRefusesBallot(session.user.id, ballotId)) {
      return { status: "error", code: (await waveLeftJudging(session.user.id, ballotId)) ? "left" : "notSaved" };
    }
    const jar = await cookies();
    clearLegacyWatch(jar);
    const pairField = formData.get("pairs");
    let pairs: unknown = undefined;
    if (pairField != null && String(pairField) !== "") {
      pairs = parsePairField(String(pairField));
      if (pairs == null) return { status: "error", code: "notSaved" };
    }
    const result = await placeOnStackResult(session.user.id, ballotId, place, jar.getAll(), Date.now(), pairs);
    if (result.outcome === "rejected" && (await waveLeftJudging(session.user.id, ballotId))) {
      // Not "Try again": the wave is no longer in this judge's queue. The screen moves on.
      return { status: "error", code: "left" };
    }
    // No cache revalidation here. A seal is followed by a full page load (PlaceBoard: window.location.assign),
    // which drops the client router cache and renders /judge fresh. Revalidating made this action
    // re-render the whole ballot page (~25 queries) into its response, and the browser threw that away.
    const outcome = placeOutcomeState(
      result.outcome,
      locale,
      place,
      result.outcome === "early" ? result.remainingMs : undefined,
    );
    if (String(formData.get("desk") ?? "") === "desktop" && outcome.status === "sealed") {
      const base = locale === "pt" ? "/pt/judge" : "/judge";
      const earned = String(formData.get("earned") ?? "") === "1" ? "&earned=1" : "";
      return { status: "sealed", href: `${base}?placed=${place}&undo=${encodeURIComponent(ballotId)}${earned}` };
    }
    return outcome;
  } catch (error) {
    console.error("placeWaveState failed", error instanceof Error ? error.message : error);
    return { status: "error", code: "notSaved" };
  }
}

export async function undoPlacement(formData: FormData) {
  const session = await auth();
  if (!session?.user) return redirectToSignIn(await getLocale());
  const ballotId = String(formData.get("ballotId") ?? "");
  const outcome = await undoStackPlacement(session.user.id, ballotId);
  if (outcome === "closed") redirect("/judge/ballot?error=closed");
  if (outcome === "used") redirect("/judge/ballot?error=undo");
  if (outcome === "rejected") redirect(await refusedTarget(session.user.id, [ballotId]));
  redirect("/judge/ballot");
}

export async function saveRanking(formData: FormData) {
  const session = await auth();
  if (!session?.user) return redirectToSignIn(await getLocale());
  const ballotId = String(formData.get("ballotId") ?? "");
  const order = String(formData.get("order") ?? "");
  const ranked = [ballotId, ...(parseRankOrder(order) ?? []).filter((token) => token.kind === "ballot").map((token) => token.id)];
  if (await judgeMediaRefusesBallot(session.user.id, ballotId)) redirect(await refusedTarget(session.user.id, ranked));
  const jar = await cookies();
  clearLegacyWatch(jar);
  const outcome = await saveRankingOrder(session.user.id, ballotId, order, jar.getAll());
  if (outcome === "saved") redirect("/judge/ballot?sealed=1");
  if (outcome === "closed") redirect("/judge/ballot?error=week");
  redirect(await refusedTarget(session.user.id, ranked));
}

export async function undoComparison(formData: FormData) {
  const session = await auth();
  if (!session?.user) return redirectToSignIn(await getLocale());
  const ballotId = String(formData.get("ballotId") ?? "");
  const outcome = await undoBallotComparison(session.user.id, ballotId);
  if (outcome === "rejected") redirect(await refusedTarget(session.user.id, [ballotId]));
  redirect("/judge/ballot");
}
