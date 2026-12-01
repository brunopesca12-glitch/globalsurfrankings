import { ageBand, bandNeedsGuardian, meetsMinimumAge } from "@/lib/age";
import { readMinimumAge, type MinimumAge } from "@/lib/min-age";

export type DobPlan =
  | { outcome: "reject"; error: string }
  | { outcome: "erase" }
  | { outcome: "pending" }
  | { outcome: "keep"; signedUpMinor: boolean };

/**
 * Desk-only. A new date re-runs the age bands. A reason is required.
 * A date below the configured floor is erased, as a date under 13 was before this branch.
 * Floor 0 has nobody below it.
 */
export function planDobCorrection(input: {
  previousIso: string;
  nextIso: string;
  todayIso: string;
  hasGuardianConsent: boolean;
  reason: string;
  minAge?: MinimumAge;
}): DobPlan {
  if (input.reason.trim().length < 8) return { outcome: "reject", error: "Write the reason for this change." };
  const next = ageBand(input.nextIso, input.todayIso);
  if (!next) return { outcome: "reject", error: "Enter a valid date of birth." };
  const minAge = input.minAge ?? readMinimumAge();
  if (!meetsMinimumAge(input.nextIso, input.todayIso, minAge)) return { outcome: "erase" };
  const previous = ageBand(input.previousIso, input.todayIso);
  const wasMinor = previous != null && previous !== "18+";
  if (bandNeedsGuardian(next)) {
    if (!input.hasGuardianConsent) return { outcome: "pending" };
    return { outcome: "keep", signedUpMinor: true };
  }
  return { outcome: "keep", signedUpMinor: wasMinor };
}
