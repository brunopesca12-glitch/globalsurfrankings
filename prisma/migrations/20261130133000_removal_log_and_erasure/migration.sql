-- Drop the admin foreign key. The id stays as text, so deleting that account does not delete the log.
ALTER TABLE "EntryRemoval" DROP CONSTRAINT "EntryRemoval_removedById_fkey";

ALTER TABLE "EntryRemoval" ADD COLUMN "detail" TEXT NOT NULL DEFAULT '';
ALTER TABLE "EntryRemoval" ADD COLUMN "retainUntil" TIMESTAMP(3);
UPDATE "EntryRemoval" SET "retainUntil" = "removedAt" + interval '5 years' WHERE "retainUntil" IS NULL;
ALTER TABLE "EntryRemoval" ALTER COLUMN "retainUntil" SET NOT NULL;

ALTER TABLE "ConductCase" ADD COLUMN "charge" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ConductCase" ADD COLUMN "chargeDetail" TEXT NOT NULL DEFAULT '';

CREATE TABLE "AccountErasure" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "eraseAfter" TIMESTAMP(3) NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccountErasure_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AccountErasure_userId_key" ON "AccountErasure"("userId");
