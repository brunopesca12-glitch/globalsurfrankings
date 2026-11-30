-- Idempotent. The defense clock stays null until the notice is delivered.
ALTER TABLE "ConductCase" ADD COLUMN IF NOT EXISTS "noticeDeliveredAt" TIMESTAMP(3);
ALTER TABLE "ConductCase" ALTER COLUMN "defenseDueAt" DROP NOT NULL;
