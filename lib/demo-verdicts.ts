/** A placed wave with no qualified judge must not read as a final verdict. */
export function falseFinalVerdict(input: { status: "SUBMITTED" | "PLACED"; qualifiedJudges: number }): boolean {
  return input.status === "PLACED" && input.qualifiedJudges === 0;
}

/** The tier alone is not a completed check. */
export function unverifiedBadge(verifiedAt: Date | null): boolean {
  return verifiedAt == null;
}
