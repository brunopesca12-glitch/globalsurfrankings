import { JudgeQueue } from "@/components/desktop/JudgeQueue";
import { judgingCreditsForUser } from "@/lib/entry-hold";
import { prisma } from "@/lib/db";
import { shownEdition, shownEvent } from "@/lib/edition-label";
import { ensureWeeklyQueue, loadJudgeStack } from "@/lib/judge-queue";
import type { Locale } from "@/lib/locale-path";
import { THEMES } from "@/lib/catalogue";

export async function JudgeDesk({
  userId,
  locale,
  placed,
  undo,
  earned,
  intent,
}: {
  userId: string;
  locale: Locale;
  placed: number | null;
  undo: string;
  earned: boolean;
  intent: boolean;
}) {
  const queue = await ensureWeeklyQueue(userId);
  const balance = await judgingCreditsForUser(prisma, userId).catch(() => null);
  const toward = (balance?.sealed ?? queue.sealed) % 3;
  const credits = balance?.available ?? 0;
  if (!queue.ballot) {
    return <JudgeQueue locale={locale} mode="empty" credits={credits} intent={intent} />;
  }
  const stack = await loadJudgeStack(userId, queue.ballot.id);
  if (!stack) {
    return <JudgeQueue locale={locale} mode="empty" credits={credits} intent={intent} />;
  }
  const category = `${shownEvent(stack.event, locale)} · ${shownEdition(stack.edition, locale)}`.toUpperCase();
  const theme = THEMES.find((item) => item.name === stack.event || item.namePt === stack.event);
  const oneLiner = (locale === "pt" ? theme?.oneLinerPt : theme?.oneLiner) ?? "";
  return (
    <JudgeQueue
      locale={locale}
      mode="list"
      category={category}
      oneLiner={oneLiner}
      ballotId={queue.ballot.id}
      incomingSrc={`/judge/media/${queue.ballot.id}/drawn`}
      incomingEntryId={stack.entryId}
      tiles={stack.tiles
        .filter((tile) => tile.entryId !== stack.entryId)
        .map((tile) => ({
          rank: tile.rank,
          entryId: tile.entryId,
          src: `/judge/media/stack/${tile.entryId}`,
        }))}
      toward={toward}
      credits={credits}
      justPlaced={placed}
      undoId={undo}
      earned={earned}
      intent={intent}
    />
  );
}
