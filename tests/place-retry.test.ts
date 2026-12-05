import { beforeEach, describe, expect, it, vi } from "vitest";

// GD-45 A1: the retry after a save whose answer was lost. A seal that was recorded must come back
// as "sealed" (Saved), with no write, and a wrong place or someone else's ballot is still refused.
type Where = { id?: string; userId?: string; status?: string; place?: number };
const rows = [{ id: "b1", userId: "judge", status: "SEALED", place: 2 }];
const writes: string[] = [];
const findFirst = vi.fn(async ({ where }: { where: Where }) => {
  return rows.find((row) => Object.entries(where).every(([key, value]) => (row as Record<string, unknown>)[key] === value)) ?? null;
});
const prisma = {
  ballot: {
    findFirst,
    update: vi.fn(async () => void writes.push("update")),
    create: vi.fn(async () => void writes.push("create")),
    delete: vi.fn(async () => void writes.push("delete")),
    deleteMany: vi.fn(async () => void writes.push("deleteMany")),
  },
  $transaction: vi.fn(async () => {
    writes.push("transaction");
    return { outcome: "rejected" };
  }),
};
vi.mock("@/lib/db", () => ({ prisma }));

describe("retry after the seal was recorded", () => {
  beforeEach(() => {
    writes.length = 0;
    findFirst.mockClear();
  });

  it("answers sealed for the same judge, ballot and place, and writes nothing", async () => {
    const { placeOnStackResult } = await import("@/lib/judge-queue");
    expect(await placeOnStackResult("judge", "b1", 2, [])).toEqual({ outcome: "sealed" });
    expect(await placeOnStackResult("judge", "b1", 2, [])).toEqual({ outcome: "sealed" });
    expect(writes).toEqual([]);
  });

  it("still refuses another place, another judge, an unknown ballot, and a bad place", async () => {
    const { placeOnStackResult } = await import("@/lib/judge-queue");
    expect(await placeOnStackResult("judge", "b1", 1, [])).toEqual({ outcome: "rejected" });
    expect(await placeOnStackResult("someone-else", "b1", 2, [])).toEqual({ outcome: "rejected" });
    expect(await placeOnStackResult("judge", "nope", 2, [])).toEqual({ outcome: "rejected" });
    expect(await placeOnStackResult("judge", "b1", Number.NaN, [])).toEqual({ outcome: "rejected" });
    expect(writes).toEqual([]);
  });
});
