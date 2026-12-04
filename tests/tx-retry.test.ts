import { describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { idempotentTransaction, isRetryableTxError, SHORT_TX_OPTIONS } from "@/lib/tx-retry";

function known(code: string) {
  return new Prisma.PrismaClientKnownRequestError("tx", { code, clientVersion: "test" });
}

function client(results: Array<Error | string>) {
  const calls: unknown[] = [];
  const $transaction = vi.fn(async (body: unknown, options: unknown) => {
    calls.push(options);
    const next = results.shift();
    if (next instanceof Error) throw next;
    void body;
    return next;
  });
  return { $transaction: $transaction as never, calls };
}

describe("idempotentTransaction", () => {
  it("asks Prisma for a longer maxWait and timeout than the 2 s and 5 s defaults", () => {
    expect(SHORT_TX_OPTIONS.maxWait).toBeGreaterThan(2_000);
    expect(SHORT_TX_OPTIONS.timeout).toBeGreaterThan(5_000);
  });

  it("retries once when the transaction cannot start (P2028)", async () => {
    const c = client([known("P2028"), "ok"]);
    await expect(idempotentTransaction(async () => "x", c)).resolves.toBe("ok");
    expect(c.calls).toEqual([SHORT_TX_OPTIONS, SHORT_TX_OPTIONS]);
  });

  it("retries once on a write conflict (P2034)", async () => {
    const c = client([known("P2034"), "ok"]);
    await expect(idempotentTransaction(async () => "x", c)).resolves.toBe("ok");
  });

  it("gives up after the second P2028", async () => {
    const c = client([known("P2028"), known("P2028"), "never"]);
    await expect(idempotentTransaction(async () => "x", c)).rejects.toMatchObject({ code: "P2028" });
    expect(c.calls).toHaveLength(2);
  });

  it("does not retry any other error", async () => {
    for (const error of [known("P2002"), known("P1001"), new Error("boom")]) {
      const c = client([error, "never"]);
      await expect(idempotentTransaction(async () => "x", c)).rejects.toBe(error);
      expect(c.calls).toHaveLength(1);
    }
    expect(isRetryableTxError(new Error("P2028"))).toBe(false);
  });
});
