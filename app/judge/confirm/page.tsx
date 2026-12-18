import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PairwiseStage } from "@/components/desktop/PairwiseStage";
import { auth } from "@/lib/auth";
import { judgingCreditsForUser } from "@/lib/entry-hold";
import { prisma } from "@/lib/db";
import { shownEdition, shownEvent } from "@/lib/edition-label";
import { loadJudgeStack } from "@/lib/judge-queue";
import { getLocale } from "@/lib/locale";
import { redirectToSignIn } from "@/lib/sign-in-redirect";

export const metadata: Metadata = { title: "Confirm your pick" };

export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ ballot?: string; place?: string }>;
}) {
  const session = await auth();
  const locale = await getLocale();
  if (!session?.user) return redirectToSignIn(locale);
  const query = await searchParams;
  const ballotId = query.ballot ?? "";
  const place = Number(query.place);
  const back = locale === "pt" ? "/pt/judge" : "/judge";
  if (!ballotId || !Number.isInteger(place) || place < 1) redirect(back);
  const stack = await loadJudgeStack(session.user.id, ballotId);
  if (!stack) redirect(back);
  // A seal re-renders this page. The ballot is no longer OPEN, so leave before a pair can form
  // against the wave that was just placed.
  if (stack.status !== "OPEN") {
    if (stack.status === "SEALED" && stack.place != null && stack.place > 0) {
      redirect(`${back}?placed=${stack.place}&undo=${encodeURIComponent(ballotId)}`);
    }
    redirect(back);
  }
  const balance = await judgingCreditsForUser(prisma, session.user.id).catch(() => null);
  const category = `${shownEvent(stack.event, locale)} · ${shownEdition(stack.edition, locale)}`.toUpperCase();
  const incomingId = stack.entryId;
  return (
    <PairwiseStage
      locale={locale}
      category={category}
      ballotId={ballotId}
      initialPlace={place}
      incoming={{ id: incomingId, src: `/judge/media/${ballotId}/drawn` }}
      stack={stack.tiles
        .filter((tile) => tile.entryId !== incomingId)
        .map((tile) => ({ id: tile.entryId, src: `/judge/media/stack/${tile.entryId}` }))}
      earned={(balance?.sealed ?? 0) % 3 === 2}
      backHref={back}
    />
  );
}
