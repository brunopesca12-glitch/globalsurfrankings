/**
 * Old College values mapped by what the seat did, not by the reused names.
 * CHAMBER was the champions' seat, RANKED the pro-circuit seat,
 * UPPER the automatic top of a table, ATHLETES anyone who had entered.
 */
export const COLLEGE_FORWARD = {
  CHAMBER: "LEGENDS",
  RANKED: "PROFESSIONALS",
  UPPER: "CHAMBER",
  ATHLETES: "RANKED",
  PUBLIC: "PUBLIC",
} as const;

export const COLLEGE_ROLLBACK = {
  LEGENDS: "CHAMBER",
  PROFESSIONALS: "RANKED",
  CHAMBER: "UPPER",
  RANKED: "ATHLETES",
  PUBLIC: "PUBLIC",
} as const;

export const COLLEGE_COLUMNS = [
  { table: "User", column: "collegeOverride", nullable: true },
  { table: "CollegeSeat", column: "college", nullable: false },
  { table: "Ballot", column: "college", nullable: false },
  { table: "JudgeInvite", column: "college", nullable: false },
  { table: "CollegeVerdict", column: "college", nullable: false },
] as const;

export function forwardCollege(value: keyof typeof COLLEGE_FORWARD): (typeof COLLEGE_FORWARD)[keyof typeof COLLEGE_FORWARD] {
  return COLLEGE_FORWARD[value];
}

export function rollbackCollege(value: keyof typeof COLLEGE_ROLLBACK): (typeof COLLEGE_ROLLBACK)[keyof typeof COLLEGE_ROLLBACK] {
  return COLLEGE_ROLLBACK[value];
}
