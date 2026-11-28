import { afterEach, describe, expect, it } from "vitest";
import { readSeedDemoPassword } from "../prisma/demo-password";

const KEY = "SEED_DEMO_PASSWORD";

describe("readSeedDemoPassword", () => {
  const previous = process.env[KEY];

  afterEach(() => {
    if (previous === undefined) delete process.env[KEY];
    else process.env[KEY] = previous;
  });

  it("has no default when the variable is missing", () => {
    delete process.env[KEY];
    expect(() => readSeedDemoPassword()).toThrow(/no default, including in production/);
  });

  it("returns only the private environment value", () => {
    process.env[KEY] = "  local-only-value  ";
    expect(readSeedDemoPassword()).toBe("local-only-value");
  });
});
