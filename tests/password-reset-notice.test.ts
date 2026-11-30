import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  mail: { sent: true } as { sent: true } | { sent: false; reason: "rejected"; errorType?: string },
}));

vi.mock("next/headers", () => ({
  headers: async () => ({ get: () => null }),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: async () => state.user },
    passwordResetToken: {
      deleteMany: async () => ({ count: 0 }),
      create: async () => ({ id: "token-row" }),
    },
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
  },
}));

vi.mock("@/lib/mailer", () => ({
  sendResetEmail: async () => state.mail,
}));

import { requestPasswordReset } from "@/app/actions/password";

const SENT = "If that email has an account, we sent a reset link. It expires in 60 minutes and works once.";
const email = "ada@example.com";

function form() {
  const data = new FormData();
  data.set("email", email);
  return data;
}

describe("password reset notice", () => {
  const savedKey = process.env.RESEND_API_KEY;

  afterEach(() => {
    state.user = null;
    state.mail = { sent: true };
    if (savedKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = savedKey;
    vi.restoreAllMocks();
  });

  it("returns the same notice for an unknown account, a sent email, and a failed send", async () => {
    process.env.RESEND_API_KEY = "key";
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const missing = await requestPasswordReset({ error: null, notice: null }, form());

    state.user = { id: "user-1" };
    state.mail = { sent: true };
    const sent = await requestPasswordReset({ error: null, notice: null }, form());

    state.mail = { sent: false, reason: "rejected", errorType: "http_500" };
    const failed = await requestPasswordReset({ error: null, notice: null }, form());

    expect(missing).toEqual({ error: null, notice: SENT });
    expect(sent).toEqual(missing);
    expect(failed).toEqual(missing);
    expect(error).toHaveBeenCalledTimes(1);
    const logged = JSON.stringify(error.mock.calls[0]);
    expect(logged).toContain("user-1");
    expect(logged).toContain("http_500");
    expect(logged).not.toContain(email);
    expect(logged).not.toContain("Ada");
  });
});
