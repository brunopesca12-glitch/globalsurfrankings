import { beforeEach, describe, expect, it, vi } from "vitest";

const bag = vi.hoisted(() => ({
  session: null as { user: { id: string; role: "ADMIN" | "ATHLETE" } } | null,
  cookies: new Map<string, string>([
    ["gsr-passkey-challenge", "challenge"],
    ["gsr-passkey-pending", "pending-1"],
  ]),
  createdUsers: [] as { email: string; role: string }[],
  createdPasskeys: [] as { userId: string; credentialId: string }[],
  tickets: [] as string[],
  signIns: [] as unknown[],
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (bag.cookies.has(name) ? { value: bag.cookies.get(name) } : undefined),
    delete: (name: string) => {
      bag.cookies.delete(name);
    },
  }),
  headers: async () => new Headers({ host: "staging.gsr.surf", "x-forwarded-proto": "https" }),
}));

vi.mock("@/lib/auth", () => ({
  auth: async () => bag.session,
  signIn: async (...args: unknown[]) => {
    bag.signIns.push(args);
  },
}));

vi.mock("@/lib/passkey", async () => {
  const actual = await vi.importActual<typeof import("@/lib/passkey")>("@/lib/passkey");
  return {
    ...actual,
    verifyRegistration: async () => ({
      verified: true,
      registrationInfo: {
        credentialID: "abcdefghijklmnopqrstuvwxyz",
        credentialPublicKey: new Uint8Array([1, 2, 3]),
        counter: 0,
      },
    }),
  };
});

vi.mock("@/lib/passkey-ticket", () => ({
  issuePasskeyLoginTicket: async (userId: string) => {
    bag.tickets.push(userId);
    return "ticket";
  },
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: {
      create: async ({ data }: { data: { email: string; role: string } }) => {
        bag.createdUsers.push({ email: data.email, role: data.role });
        return { id: "new-athlete" };
      },
      findUnique: async () => ({ id: "admin-1", email: "bruno@gsr.surf", role: "ADMIN" }),
    },
    passkeyCredential: {
      create: async ({ data }: { data: { userId: string; credentialId: string } }) => {
        bag.createdPasskeys.push({ userId: data.userId, credentialId: data.credentialId });
        return data;
      },
    },
  },
}));

import { POST } from "@/app/api/passkey/register/verify/route";

describe("signed-out passkey registration", () => {
  beforeEach(() => {
    bag.session = null;
    bag.cookies = new Map([
      ["gsr-passkey-challenge", "challenge"],
      ["gsr-passkey-pending", "pending-1"],
    ]);
    bag.createdUsers = [];
    bag.createdPasskeys = [];
    bag.tickets = [];
    bag.signIns = [];
  });

  it("creates only a new athlete and cannot attach the passkey to the admin", async () => {
    const response = await POST(
      new Request("https://staging.gsr.surf/api/passkey/register/verify", {
        method: "POST",
        body: JSON.stringify({ response: { id: "abc" } }),
      }),
    );
    expect(response.status).toBe(200);
    expect(bag.createdUsers).toEqual([
      { email: "passkey-abcdefghijklmnopqrstuvwx@passkey.gsr.surf", role: "ATHLETE" },
    ]);
    expect(bag.createdPasskeys).toEqual([{ userId: "new-athlete", credentialId: "abcdefghijklmnopqrstuvwxyz" }]);
    expect(bag.createdPasskeys[0]?.userId).not.toBe("admin-1");
    expect(bag.createdUsers[0]?.email).not.toBe("bruno@gsr.surf");
  });
});
