-- Idempotent. An open case is archived when the account is deleted during the defense window.
ALTER TYPE "ConductStatus" ADD VALUE IF NOT EXISTS 'ARCHIVED';
