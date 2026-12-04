-- Inverse of prisma/migrations/20261204140000_college_s1/migration.sql.
-- New -> old:
--   LEGENDS        -> CHAMBER
--   PROFESSIONALS  -> RANKED
--   CHAMBER        -> UPPER
--   RANKED         -> ATHLETES
--   PUBLIC         -> PUBLIC
--
-- This is the structural inverse of the forward map. Rows created after the
-- forward migration under the new meanings would be labeled with the old
-- function if this file is applied. Run it only to undo the migration itself.
--
-- Columns: User.collegeOverride, CollegeSeat.college, Ballot.college,
-- JudgeInvite.college, CollegeVerdict.college.

CREATE TYPE "College_old" AS ENUM ('CHAMBER', 'RANKED', 'ATHLETES', 'UPPER', 'PUBLIC');

CREATE FUNCTION "gsr_college_rollback"(value text) RETURNS "College_old" AS $$
  SELECT CASE value
    WHEN 'LEGENDS' THEN 'CHAMBER'
    WHEN 'PROFESSIONALS' THEN 'RANKED'
    WHEN 'CHAMBER' THEN 'UPPER'
    WHEN 'RANKED' THEN 'ATHLETES'
    WHEN 'PUBLIC' THEN 'PUBLIC'
    ELSE NULL
  END::"College_old";
$$ LANGUAGE sql IMMUTABLE;

ALTER TABLE "User" ALTER COLUMN "collegeOverride" TYPE "College_old" USING "gsr_college_rollback"("collegeOverride"::text);
ALTER TABLE "CollegeSeat" ALTER COLUMN "college" TYPE "College_old" USING "gsr_college_rollback"("college"::text);
ALTER TABLE "Ballot" ALTER COLUMN "college" TYPE "College_old" USING "gsr_college_rollback"("college"::text);
ALTER TABLE "JudgeInvite" ALTER COLUMN "college" TYPE "College_old" USING "gsr_college_rollback"("college"::text);
ALTER TABLE "CollegeVerdict" ALTER COLUMN "college" TYPE "College_old" USING "gsr_college_rollback"("college"::text);

DROP FUNCTION "gsr_college_rollback"(text);
DROP TYPE "College";
ALTER TYPE "College_old" RENAME TO "College";
