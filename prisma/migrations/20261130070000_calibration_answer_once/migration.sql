-- One signed-in answer per calibration duel. Guest rows keep a null user id, and Postgres unique indexes allow those.
DELETE FROM "CalibrationAnswer" AS later
USING "CalibrationAnswer" AS earlier
WHERE later."userId" IS NOT NULL
  AND later."duelId" = earlier."duelId"
  AND later."userId" = earlier."userId"
  AND (
    later."createdAt" > earlier."createdAt"
    OR (later."createdAt" = earlier."createdAt" AND later."id" > earlier."id")
  );

CREATE UNIQUE INDEX "CalibrationAnswer_duelId_userId_key" ON "CalibrationAnswer"("duelId", "userId");
