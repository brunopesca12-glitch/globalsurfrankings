/** Desk order. Time only. Priority is not a sort key, so a minor is not sent to the back. */
export function reviewQueue<T extends { createdAt: Date }>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || 0);
}

export const REVIEW_QUEUE_ORDER = { createdAt: "desc" } as const;
