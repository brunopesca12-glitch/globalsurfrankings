import { ageBand } from "@/lib/age";

export type DobPlan =
  | { outcome: "reject"; error: string }
  | { outcome: "erase" }
  | { outcome: "pending" }
  | { outcome: "keep"; signedUpMinor: boolean };

/** Desk-only. A new date re-runs the age bands. A reason is required. */
export function planDobCorrection(input: {
  previousIso: string;
  nextIso: string;
  todayIso: string;
  hasGuardianConsent: boolean;
  reason: string;
}): DobPlan {
  if (input.reason.trim().length < 8) return { outcome: "reject", error: "Write the reason for this change." };
  const next = ageBand(input.nextIso, input.todayIso);
  if (!next) return { outcome: "reject", error: "Enter a valid date of birth." };
  if (next === "under-13") return { outcome: "erase" };
  const previous = ageBand(input.previousIso, input.todayIso);
  const wasMinor = previous != null && previous !== "18+";
  if (next === "13-15" || next === "16-17") {
    if (!input.hasGuardianConsent) return { outcome: "pending" };
    return { outcome: "keep", signedUpMinor: true };
  }
  return { outcome: "keep", signedUpMinor: wasMinor };
}
