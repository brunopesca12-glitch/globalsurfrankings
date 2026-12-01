-- Additive. Existing rows stay NORMAL. A minor account is stored as LOW.
DO $$ BEGIN
  CREATE TYPE "ReviewPriority" AS ENUM ('LOW', 'NORMAL');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "Entry" ADD COLUMN IF NOT EXISTS "reviewPriority" "ReviewPriority" NOT NULL DEFAULT 'NORMAL';
