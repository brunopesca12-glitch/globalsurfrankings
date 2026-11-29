import { describe, expect, it } from "vitest";
import { previewMigratePlan } from "../scripts/preview-migrate-plan.mjs";

const PRODUCTION = "postgresql://gsr:gsr@db.example:5432/gsr";
const PREVIEW = "postgresql://gsr:gsr@preview.example:5432/gsr";
const PLACEHOLDER = "postgresql://placeholder:placeholder@database.invalid:5432/placeholder_migrate";

describe("preview migrate plan", () => {
  it("skips when preview has no separate database", () => {
    expect(previewMigratePlan(PRODUCTION, "")).toBe("skip");
  });

  it("refuses to migrate the production URL", () => {
    expect(previewMigratePlan(PRODUCTION, PRODUCTION)).toBe("refuse");
    expect(previewMigratePlan(PRODUCTION, "not a url")).toBe("refuse");
  });

  it("skips the database.invalid placeholder and migrates a real preview host", () => {
    expect(previewMigratePlan(PRODUCTION, PLACEHOLDER)).toBe("skip-placeholder");
    expect(previewMigratePlan(PRODUCTION, PREVIEW)).toBe("migrate");
  });
});
