-- Video bytes move to private Blob. The byte columns stay and become optional.
-- DROP NOT NULL relaxes the constraint. It does not drop the column, existing rows, or their bytes.
-- No backfill. Rows that already store bytes keep them.

-- AlterTable
ALTER TABLE "EntryMedia" ADD COLUMN     "blobPath" TEXT,
ALTER COLUMN "bytes" DROP NOT NULL;

-- AlterTable
ALTER TABLE "PrivateFootage" ADD COLUMN     "blobPath" TEXT,
ALTER COLUMN "bytes" DROP NOT NULL;
