-- Constitution S1 colleges. Swap-safe: the new type is filled from the old
-- text in one transaction, then the old type is dropped. CHAMBER and RANKED
-- are reused with new meanings, so rows are never updated in place on the old type.
--
-- Old function -> new value:
--   CHAMBER (champions' seat)      -> LEGENDS
--   RANKED (pro-circuit seat)      -> PROFESSIONALS
--   UPPER (automatic table top)    -> CHAMBER
--   ATHLETES (entered this season) -> RANKED
--   PUBLIC                         -> PUBLIC
--
-- Columns: User.collegeOverride, CollegeSeat.college, Ballot.college,
-- JudgeInvite.college, CollegeVerdict.college.

CREATE TYPE "College_new" AS ENUM ('PUBLIC', 'RANKED', 'CHAMBER', 'PROFESSIONALS', 'LEGENDS');

CREATE FUNCTION "gsr_college_forward"(value text) RETURNS "College_new" AS $$
  SELECT CASE value
    WHEN 'CHAMBER' THEN 'LEGENDS'
    WHEN 'RANKED' THEN 'PROFESSIONALS'
    WHEN 'UPPER' THEN 'CHAMBER'
    WHEN 'ATHLETES' THEN 'RANKED'
    WHEN 'PUBLIC' THEN 'PUBLIC'
    ELSE NULL
  END::"College_new";
$$ LANGUAGE sql IMMUTABLE;

ALTER TABLE "User" ALTER COLUMN "collegeOverride" TYPE "College_new" USING "gsr_college_forward"("collegeOverride"::text);
ALTER TABLE "CollegeSeat" ALTER COLUMN "college" TYPE "College_new" USING "gsr_college_forward"("college"::text);
ALTER TABLE "Ballot" ALTER COLUMN "college" TYPE "College_new" USING "gsr_college_forward"("college"::text);
ALTER TABLE "JudgeInvite" ALTER COLUMN "college" TYPE "College_new" USING "gsr_college_forward"("college"::text);
ALTER TABLE "CollegeVerdict" ALTER COLUMN "college" TYPE "College_new" USING "gsr_college_forward"("college"::text);

DROP FUNCTION "gsr_college_forward"(text);
DROP TYPE "College";
ALTER TYPE "College_new" RENAME TO "College";
