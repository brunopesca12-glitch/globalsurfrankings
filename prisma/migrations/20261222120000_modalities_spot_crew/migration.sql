-- Additive: Spot/Crew kinds, wave-to-Spot link, seventeen modality rows.
-- Old theme slugs are remapped in place so existing entries keep their themeId.

CREATE TYPE "SubRankingKind" AS ENUM ('SPOT', 'CREW');

ALTER TABLE "Entry" ADD COLUMN "spotTag" TEXT;
CREATE INDEX "Entry_spotTag_idx" ON "Entry"("spotTag");

CREATE TABLE "SubRanking" (
    "tag" TEXT NOT NULL,
    "kind" "SubRankingKind" NOT NULL,
    "placeName" TEXT NOT NULL DEFAULT '',
    "famous" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SubRanking_pkey" PRIMARY KEY ("tag")
);
CREATE INDEX "SubRanking_kind_idx" ON "SubRanking"("kind");

-- Remap the seven former slugs onto the new catalogue.
UPDATE "Theme" SET slug = 'tube', name = 'Tube', "namePt" = 'Tubo' WHERE slug = 'best-tube';
UPDATE "Theme" SET slug = 'aerial', name = 'Aerial', "namePt" = 'Aéreo' WHERE slug = 'best-aerial';
UPDATE "Theme" SET slug = 'big-wave-paddle-in', name = 'Big Wave Paddle-In', "namePt" = 'Onda Grande Remada' WHERE slug = 'biggest-paddle-in';
UPDATE "Theme" SET slug = 'small-beach-break', name = 'Small Beach Break', "namePt" = 'Beach Break Pequeno' WHERE slug = 'best-small-wave';
UPDATE "Theme" SET slug = 'frontside-lines', name = 'Frontside Lines', "namePt" = 'Linhas de Frontside' WHERE slug = 'frontside';
UPDATE "Theme" SET slug = 'backside-lines', name = 'Backside Lines', "namePt" = 'Linhas de Backside' WHERE slug = 'backside';
UPDATE "Theme" SET slug = 'pool-tube', name = 'Pool Tube', "namePt" = 'Tubo de Piscina', "oceanOnly" = false, "poolOnly" = true WHERE slug = 'wave-pool';

-- Insert the ten new modalities on every season that already has themes.
INSERT INTO "Theme" ("id", "seasonId", "slug", "name", "namePt", "finaleOn", "sortOrder", "open", "junior", "masters40", "masters50", "oceanOnly", "poolOnly", "proposed", "note")
SELECT
  'theme_' || s.id || '_' || v.slug,
  s.id,
  v.slug,
  v.name,
  v."namePt",
  s."endsOn",
  v."sortOrder",
  true,
  false,
  true,
  false,
  v."oceanOnly",
  v."poolOnly",
  false,
  v.note
FROM "Season" s
CROSS JOIN (
  VALUES
    ('tube-of-consequence', 'Tube of Consequence', 'Tubo de Consequência', 2, true, false, 'A tube over shallow reef or rock, where a fall means injury. Judged on depth, time inside, the exit and the risk.'),
    ('step-off-tube', 'Step-Off Tube', 'Tubo de Step-Off', 3, true, false, 'A tube entered from a tow rope or a ski step-off. Judged on depth, time inside, the exit and the risk. 18+.'),
    ('big-frontside-lines', 'Big Frontside Lines', 'Linhas Grandes de Frontside', 5, true, false, 'Point or reef break, overhead or bigger, surfer facing the wave. Judged on the line and the commitment at that size.'),
    ('big-backside-lines', 'Big Backside Lines', 'Linhas Grandes de Backside', 7, true, false, 'Point or reef break, overhead or bigger, surfer with the back to the wave. Judged on the line and the commitment at that size.'),
    ('beach-break', 'Beach Break', 'Beach Break', 8, true, false, 'Any beach-break wave, any size. Judged on the whole wave.'),
    ('overhead-beach-break', 'Overhead Beach Break', 'Beach Break Overhead', 9, true, false, 'Beach break, wave face above the surfer''s head. Judged on the whole wave at that size.'),
    ('big-wave-tow-in', 'Big Wave Tow-In', 'Onda Grande de Reboque', 13, true, false, 'The biggest wave caught on a tow. 18+. Judged on size and commitment.'),
    ('pool-frontside-lines', 'Pool Frontside Lines', 'Linhas de Frontside na Piscina', 15, false, true, 'Wave pool, surfer facing the wave. Judged on the line: speed, power, flow.'),
    ('pool-backside-lines', 'Pool Backside Lines', 'Linhas de Backside na Piscina', 16, false, true, 'Wave pool, surfer with the back to the wave. Judged on the line: speed, power, flow.'),
    ('pool-aerial', 'Pool Aerial', 'Aéreo de Piscina', 17, false, true, 'Wave pool. Judged on the air: height, rotation and landing.')
) AS v(slug, name, "namePt", "sortOrder", "oceanOnly", "poolOnly", note)
WHERE EXISTS (SELECT 1 FROM "Theme" t WHERE t."seasonId" = s.id)
  AND NOT EXISTS (SELECT 1 FROM "Theme" t WHERE t."seasonId" = s.id AND t.slug = v.slug);

UPDATE "Theme" SET "sortOrder" = 1 WHERE slug = 'tube';
UPDATE "Theme" SET "sortOrder" = 4 WHERE slug = 'frontside-lines';
UPDATE "Theme" SET "sortOrder" = 6 WHERE slug = 'backside-lines';
UPDATE "Theme" SET "sortOrder" = 10 WHERE slug = 'small-beach-break';
UPDATE "Theme" SET "sortOrder" = 11 WHERE slug = 'aerial';
UPDATE "Theme" SET "sortOrder" = 12 WHERE slug = 'big-wave-paddle-in';
UPDATE "Theme" SET "sortOrder" = 14 WHERE slug = 'pool-tube';

INSERT INTO "SubRanking" ("tag", "kind", "placeName", "famous")
VALUES
  ('pipeline', 'SPOT', 'Pipeline and Backdoor', true),
  ('mavericks', 'SPOT', 'Mavericks', true),
  ('jbay', 'SPOT', 'J-Bay', true),
  ('teahupoo', 'SPOT', 'Teahupo''o', true),
  ('nazare', 'SPOT', 'Nazaré', true),
  ('arpoador', 'SPOT', 'Arpoador', true)
ON CONFLICT ("tag") DO UPDATE SET
  "kind" = 'SPOT',
  "placeName" = EXCLUDED."placeName",
  "famous" = true;
