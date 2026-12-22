import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  tickets: new Map<string, { id: string; userId: string; tokenHash: string; expiresAt: Date; usedAt: Date | null; user: { id: string; email: string; name: string; role: "ADMIN" | "ATHLETE"; bannedAt: null; bannedUntil: null } }>(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    passkeyLoginTicket: {
      create: async ({ data }: { data: { userId: string; tokenHash: string; expiresAt: Date } }) => {
        const user = {
          id: data.userId,
          email: "desk@example.com",
          name: "Desk",
          role: "ADMIN" as const,
          bannedAt: null,
          bannedUntil: null,
        };
        db.tickets.set(data.tokenHash, { id: "t1", usedAt: null, user, ...data });
        return data;
      },
      findUnique: async ({ where }: { where: { tokenHash: string } }) => db.tickets.get(where.tokenHash) ?? null,
      updateMany: async ({ where, data }: { where: { id: string; usedAt: null; expiresAt: { gt: Date } }; data: { usedAt: Date } }) => {
        const row = [...db.tickets.values()].find((item) => item.id === where.id);
        if (!row || row.usedAt || row.expiresAt.getTime() <= where.expiresAt.gt.getTime()) return { count: 0 };
        row.usedAt = data.usedAt;
        return { count: 1 };
      },
    },
  },
}));

import { consumePasskeyLoginTicket, issuePasskeyLoginTicket } from "@/lib/passkey-ticket";

describe("passkey login ticket", () => {
  beforeEach(() => db.tickets.clear());

  it("rejects a direct credentials call that sends a user id and no valid ticket", async () => {
    await expect(consumePasskeyLoginTicket({ userId: "admin-1" })).resolves.toBeNull();
    await expect(consumePasskeyLoginTicket({ ticket: "", userId: "admin-1" })).resolves.toBeNull();
    await expect(consumePasskeyLoginTicket({ ticket: "not-a-real-ticket" })).resolves.toBeNull();
  });

  it("opens a session only once for a ticket issued after verification", async () => {
    const ticket = await issuePasskeyLoginTicket("admin-1");
    const first = await consumePasskeyLoginTicket({ ticket });
    expect(first).toMatchObject({ id: "admin-1", role: "ADMIN" });
    await expect(consumePasskeyLoginTicket({ ticket })).resolves.toBeNull();
  });
});
