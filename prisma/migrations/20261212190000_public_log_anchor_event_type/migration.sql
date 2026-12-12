-- Public log: the stamp (anchor) of a block is an event type of its own (Art. 50 / Apêndice A,
-- ORDEM 12/12 item 6). Adds one value to the enum. Nothing is written with it in this migration.
ALTER TYPE "PublicLogEventType" ADD VALUE IF NOT EXISTS 'anchor';
