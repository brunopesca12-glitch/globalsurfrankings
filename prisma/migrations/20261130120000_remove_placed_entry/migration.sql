-- The new status is not used in this migration. Postgres can add it inside the migration transaction.
ALTER TYPE "EntryStatus" ADD VALUE 'REMOVED';

CREATE TABLE "EntryRemoval" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "removedById" TEXT NOT NULL,
    "removedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT NOT NULL,

    CONSTRAINT "EntryRemoval_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EntryRemoval_entryId_idx" ON "EntryRemoval"("entryId");

ALTER TABLE "EntryRemoval" ADD CONSTRAINT "EntryRemoval_removedById_fkey" FOREIGN KEY ("removedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
