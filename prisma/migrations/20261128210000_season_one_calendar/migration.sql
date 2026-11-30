-- Season One calendar. Corrects the name and dates written by
-- 20261104180000_founding_season_seven_titles.
-- Data-only: updates existing rows. No rows are deleted, no columns dropped.
-- Vintage 2026 is updated only when a preseason row is already there.
-- Revert: set vintage 2027 back to 'Founding Season 2027–28', starts 2027-03-01,
-- ends and ageAsOf 2028-02-29, and set that season's theme finales to 2028-02-29.
-- Set vintage 2026 back to ends and ageAsOf 2027-02-28 if that row was shortened.

UPDATE "Season"
SET "name" = 'Season One',
    "startsOn" = DATE '2027-01-01',
    "endsOn" = DATE '2027-10-31',
    "ageAsOf" = DATE '2027-10-31',
    "countsForRanking" = true
WHERE "vintage" = 2027;

UPDATE "Theme" AS theme
SET "finaleOn" = DATE '2027-10-31'
FROM "Season" AS season
WHERE theme."seasonId" = season."id"
  AND season."vintage" = 2027;

UPDATE "Season"
SET "name" = 'Preseason 2026',
    "startsOn" = DATE '2026-12-01',
    "endsOn" = DATE '2026-12-31',
    "ageAsOf" = DATE '2026-12-31',
    "countsForRanking" = false
WHERE "vintage" = 2026;

UPDATE "Theme" AS theme
SET "finaleOn" = DATE '2026-12-31'
FROM "Season" AS season
WHERE theme."seasonId" = season."id"
  AND season."vintage" = 2026;
