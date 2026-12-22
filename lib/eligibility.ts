import type { College } from "@/lib/median";
import { COLLEGE_SEAT_LABEL, resolveCollege } from "@/lib/tribunal";

export type EligibilityInput = {
  role: "ATHLETE" | "ADMIN";
  hasAthlete: boolean;
  seatedLegends: boolean;
  seatedProfessionals: boolean;
  chamber: boolean;
  ranked: boolean;
  override: College | null;
  minor?: boolean;
};

export type CollegeClaim = {
  college: College;
  seated: boolean;
  because: string;
};

export type Eligibility = {
  college: College | null;
  label: string | null;
  why: string;
  qualify: string | null;
  claims: CollegeClaim[];
};

const CLAIM_COPY: Record<College, { yes: string; no: string }> = {
  LEGENDS: {
    yes: "You hold a Legends seat. It lasts for life.",
    no: "Legends is a named list. The desk invites a world champion or a league title champion.",
  },
  PROFESSIONALS: {
    yes: "You hold a Professionals seat. A ranking by the World Surf League (WSL), by national surfing federations, by S League (Japan), or by an equivalent from other countries, confirmed by the desk, opens it.",
    no: "Professionals is for judges ranked by the World Surf League (WSL), by national surfing federations, by S League (Japan), or by an equivalent from other countries, confirmed by the desk.",
  },
  CHAMBER: {
    yes: "You are in the top 20% of a modality's season table this week.",
    no: "Chamber is the top 20% of each modality table, rounded up, at least one athlete. It is recalculated every week.",
  },
  RANKED: {
    yes: "You submitted a wave this season, so you sit in Ranked.",
    no: "Submit a wave this season and you join Ranked.",
  },
  PUBLIC: {
    yes: "Every surf fan who does not compete may judge. Each ballot is scored for accuracy against Monday's verdict.",
    no: "A surf fan who does not compete sits in Public.",
  },
};

/**
 * One college per person. The desk may override. Otherwise the order is
 * Legends, Professionals, Chamber, Ranked, Public.
 */
export function eligibilityFor(input: EligibilityInput): Eligibility {
  const college = resolveCollege({
    role: input.role,
    seatedLegends: input.seatedLegends,
    seatedProfessionals: input.seatedProfessionals,
    chamber: input.chamber,
    ranked: input.ranked,
    override: input.override,
    hasAthlete: input.hasAthlete,
    minor: input.minor,
  });

  const automatic: Record<College, boolean> = {
    LEGENDS: input.seatedLegends,
    PROFESSIONALS: input.seatedProfessionals,
    CHAMBER: input.chamber,
    RANKED: input.ranked,
    PUBLIC: input.role !== "ADMIN",
  };

  const claims: CollegeClaim[] = (Object.keys(CLAIM_COPY) as College[]).map((name) => ({
    college: name,
    seated: input.override === name || (input.override == null && college === name),
    because:
      input.override === name
        ? `The desk assigned the ${COLLEGE_SEAT_LABEL[name]}.`
        : CLAIM_COPY[name][automatic[name] ? "yes" : "no"],
  }));

  if (input.override && college) {
    return {
      college,
      label: COLLEGE_SEAT_LABEL[college],
      why: `The desk seated you in the ${COLLEGE_SEAT_LABEL[college]}. That override stands until the desk clears it.`,
      qualify: null,
      claims,
    };
  }

  if (!college) {
    const qualify =
      input.role === "ADMIN"
        ? "The desk does not judge. An invitation to Legends or Professionals is how this account sits."
        : "Every surf fan who does not compete sits in Public. A wave this season opens Ranked.";
    return {
      college: null,
      label: null,
      why: input.role === "ADMIN" ? "This account is the desk, and it has no judging seat." : "This account has no athlete profile yet.",
      qualify,
      claims,
    };
  }

  return {
    college,
    label: COLLEGE_SEAT_LABEL[college],
    why: CLAIM_COPY[college].yes,
    qualify: null,
    claims,
  };
}
