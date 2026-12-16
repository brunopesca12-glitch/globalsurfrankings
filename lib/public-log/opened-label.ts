import { prisma } from "@/lib/db";

type OpeningContent = { commitment?: string; judge?: string; ballot?: string };

export type OpenedBallotRow = { id: string; judge: string; ballot: string; commitment: string };

/**
 * The label stored when the ballot was opened. Receipt and verify show this string, so a judge under 18
 * stays on the code that was written into the log even if a later birthday would otherwise reveal a name.
 */
export async function openedJudgeByUser(userIds: readonly string[]): Promise<Map<string, string>> {
  const ids = [...new Set(userIds.filter(Boolean))];
  const labels = new Map<string, string>();
  if (ids.length === 0) return labels;
  const [versions, events] = await Promise.all([
    prisma.ballotVersion.findMany({ where: { userId: { in: ids } }, select: { userId: true, commitment: true } }),
    prisma.publicLogEvent.findMany({ where: { type: "ballot_opening" }, select: { content: true } }),
  ]);
  const byCommitment = new Map<string, string>();
  for (const event of events) {
    const content = JSON.parse(event.content) as OpeningContent;
    if (content.commitment && content.judge) byCommitment.set(content.commitment, content.judge);
  }
  for (const version of versions) {
    const judge = byCommitment.get(version.commitment);
    if (judge) labels.set(version.userId, judge);
  }
  return labels;
}

/** Every opened ballot, including one written at close and not yet sealed into a block. */
export async function loadOpenedBallots(): Promise<OpenedBallotRow[]> {
  const events = await prisma.publicLogEvent.findMany({
    where: { type: "ballot_opening" },
    orderBy: { id: "asc" },
    select: { id: true, content: true },
  });
  return events.flatMap((event) => {
    const content = JSON.parse(event.content) as OpeningContent;
    if (!content.judge || !content.ballot) return [];
    return [{ id: event.id.toString(), judge: content.judge, ballot: content.ballot, commitment: content.commitment ?? event.id.toString() }];
  });
}

