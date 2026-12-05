"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { redirectToSignIn } from "@/lib/sign-in-redirect";
import { getLocale } from "@/lib/locale";
import { auth } from "@/lib/auth";
import { clearLegacyWatch, type WatchCookie } from "@/lib/judge-watch";
import { judgeMediaRefusesBallot } from "@/lib/judge-media-guard";
import { LOCALE_COOKIE, signInHref } from "@/lib/locale-path";
import { phaseLog } from "@/lib/phase-log";
import { placeOutcomeState, type PlaceState } from "@/lib/place-confirm";
import { applyBallotComparison, placeOnStack, placeOnStackResult, saveRankingOrder, sealFinishedBallot, undoBallotComparison, undoStackPlacement } from "@/lib/judge-queue";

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

/**
 * The list screen's confirm. Same checks as `placeWave`, but it returns a state
 * instead of redirecting: the form shows a refusal on screen, and on success the
 * browser loads the saved screen itself. It never throws to the page, so a
 * failed save cannot leave a blank screen.
 */
export async function placeWaveState(_previous: PlaceState, formData: FormData): Promise<PlaceState> {
  let locale: "en" | "pt" = "en";
  const log = phaseLog("placeWaveState");
  try {
    locale = await getLocale();
    const session = await auth();
    log.mark("auth");
    if (!session?.user) {
      log.outcome("signin");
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
    const refused = await judgeMediaRefusesBallot(session.user.id, ballotId);
    log.mark("mediaGuard");
    if (refused) {
      log.outcome("refused");
      return { status: "error", code: "notSaved" };
    }
    const jar = await cookies();
    clearLegacyWatch(jar);
    const result = await placeOnStackResult(session.user.id, ballotId, place, jar.getAll());
    log.mark("place");
    log.outcome(result.outcome);
    if (result.outcome === "sealed") {
      revalidatePath("/judge", "layout");
      revalidatePath("/pt/judge", "layout");
    }
    return placeOutcomeState(
      result.outcome,
      locale,
      place,
      result.outcome === "early" ? result.remainingMs : undefined,
    );
  } catch (error) {
    console.error("placeWaveState failed", error instanceof Error ? error.message : error);
    log.outcome("error");
    return { status: "error", code: "notSaved" };
  } finally {
    log.done();
  }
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
