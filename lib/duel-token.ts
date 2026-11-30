/** Resets the watch state when either side of the pair changes. */
export function feedWatchToken(card: {
  kind: "idle" | "seat" | "live" | "calibration";
  ballotId?: string;
  duelId?: string;
  src?: string;
  leftSrc?: string;
  rightSrc?: string;
}): string {
  if (card.kind === "idle") return "idle";
  if (card.kind === "seat") return card.ballotId ?? "";
  return `${card.kind === "live" ? card.ballotId : card.duelId}:${card.leftSrc ?? ""}:${card.rightSrc ?? ""}`;
}
