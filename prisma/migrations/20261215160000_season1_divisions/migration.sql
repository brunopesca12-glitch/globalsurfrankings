-- Season 1 divisions: 60+, sub-18 and sub-15 (items 9b and 9c, Bruno 15/12 14:58).
-- PACOTE_DEV_PENDENTE.md line 454: "Incluir também 60+ masculino e 60+ feminino na Season 1".
-- PACOTE_DEV_PENDENTE.md line 463: "Season 1 ganha sub-18 e sub-15, masculino e feminino".
-- 50+ reuses MASTERS_50, which the enum already holds. Additive only: no row is changed.
ALTER TYPE "CategoryCode" ADD VALUE IF NOT EXISTS 'MASTERS_60';
ALTER TYPE "CategoryCode" ADD VALUE IF NOT EXISTS 'U18';
ALTER TYPE "CategoryCode" ADD VALUE IF NOT EXISTS 'U15';
