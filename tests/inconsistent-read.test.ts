import { describe, expect, it } from "vitest";
import { isInconsistentRelationRead, retryInconsistentRead } from "@/lib/inconsistent-read";

const race = new Error(
  "Invalid `prisma.athlete.findMany()` invocation: Inconsistent query result: Field user is required to return data, got `null` instead.",
);

describe("retryInconsistentRead", () => {
  it("retries the Prisma read that lost a required user between queries", async () => {
    let calls = 0;
    const value = await retryInconsistentRead(async () => {
      calls += 1;
      if (calls === 1) throw race;
      return "full";
    });
    expect(value).toBe("full");
    expect(calls).toBe(2);
  });

  it("does not retry a different failure", async () => {
    await expect(
      retryInconsistentRead(async () => {
        throw new Error("connection refused");
      }),
    ).rejects.toThrow("connection refused");
  });

  it("recognizes the inconsistent relation message", () => {
    expect(isInconsistentRelationRead(race)).toBe(true);
    expect(isInconsistentRelationRead(new Error("nope"))).toBe(false);
  });
});
