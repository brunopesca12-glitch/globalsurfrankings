import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Invite = {
  id: string;
  token: string;
  college: "LEGENDS" | "PROFESSIONALS";
  email: string | null;
  note: string;
  createdAt: Date;
  expiresAt: Date | null;
  acceptedAt: Date | null;
  acceptedById: string | null;
};

const state = vi.hoisted(() => ({
  session: null as null | { user: { id: string; role: string } },
  invites: [] as Invite[],
  seats: [] as { userId: string; college: string; createdAt: Date }[],
  ballots: [] as { userId: string; status: string; sealedAt: Date | null }[],
  calls: [] as string[],
  inviteFindManyArgs: null as unknown,
}));

vi.mock("@/lib/auth", () => ({ auth: async () => state.session }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/lib/locale", () => ({ getLocale: async () => "en" }));
vi.mock("@/lib/sign-in-redirect", () => ({
  redirectToSignIn: async () => {
    throw new Error("REDIRECT_SIGN_IN");
  },
}));
vi.mock("@/lib/desk", () => ({
  getDeskOverview: async () => ({
    waiting: 0,
    runs: [],
    people: [
      { userId: "u-acc", name: "Test Accepted", email: "accepted@test.local", college: "LEGENDS", legends: true, professionals: false },
      { userId: "u-idle", name: "Test Idle", email: "idle@test.local", college: "LEGENDS", legends: true, professionals: false },
      { userId: "u-desk", name: "Test Desk", email: "desk@test.local", college: "PROFESSIONALS", legends: false, professionals: true },
      { userId: "u-pub", name: "Test Public", email: "public@test.local", college: "PUBLIC", legends: false, professionals: false },
    ],
  }),
}));
vi.mock("@/lib/db", () => ({
  prisma: {
    judgeInvite: {
      findMany: async (args: unknown) => {
        state.calls.push("invite.findMany");
        state.inviteFindManyArgs = args;
        return state.invites.map(({ token: _token, note: _note, ...rest }) => rest);
      },
      findUnique: async ({ where }: { where: { id: string } }) => state.invites.find((row) => row.id === where.id) ?? null,
      create: async ({ data }: { data: Partial<Invite> & { token: string; college: Invite["college"] } }) => {
        state.calls.push("invite.create");
        const row: Invite = {
          id: `inv-${state.invites.length + 1}`,
          token: data.token,
          college: data.college,
          email: data.email ?? null,
          note: data.note ?? "",
          createdAt: new Date(),
          expiresAt: data.expiresAt ?? null,
          acceptedAt: null,
          acceptedById: null,
        };
        state.invites.push(row);
        return row;
      },
      updateMany: async ({ where, data }: { where: { id: string; acceptedAt: null }; data: { expiresAt: Date } }) => {
        state.calls.push("invite.updateMany");
        let count = 0;
        for (const row of state.invites) {
          const open = row.acceptedAt === null && (row.expiresAt === null || row.expiresAt.getTime() > Date.now());
          if (row.id === where.id && open) {
            row.expiresAt = data.expiresAt;
            count += 1;
          }
        }
        return { count };
      },
    },
    collegeSeat: { findMany: async () => state.seats },
    ballot: {
      groupBy: async () => {
        const by = new Map<string, { count: number; last: Date | null }>();
        for (const b of state.ballots.filter((row) => row.status === "SEALED")) {
          const cur = by.get(b.userId) ?? { count: 0, last: null };
          cur.count += 1;
          if (b.sealedAt && (!cur.last || b.sealedAt > cur.last)) cur.last = b.sealedAt;
          by.set(b.userId, cur);
        }
        return [...by].map(([userId, v]) => ({ userId, _count: { _all: v.count }, _max: { sealedAt: v.last } }));
      },
    },
  },
}));

import { deactivateCollegeInvite, generateCollegeInvite, revealCollegeInviteLink } from "@/app/actions/college-invites";
import CollegesPage from "@/app/admin/colleges/page";
import { getCollegeComposition, inviteState } from "@/lib/college-composition";

const NOW = new Date("2026-12-09T15:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);
const admin = { user: { id: "admin-1", role: "ADMIN", amr: "passkey" } };
const mk = (over: Partial<Invite> & { id: string; token: string }): Invite => ({
  college: "LEGENDS",
  email: null,
  note: "",
  createdAt: daysAgo(40),
  expiresAt: null,
  acceptedAt: null,
  acceptedById: null,
  ...over,
});

beforeEach(() => {
  state.session = admin;
  state.calls = [];
  state.invites = [
    mk({ id: "i-pending", token: "SECRETTOKEN-pending-aaaa" }),
    mk({ id: "i-accepted", token: "SECRETTOKEN-accepted-bbbb", email: "accepted@test.local", acceptedAt: daysAgo(20), acceptedById: "u-acc" }),
    mk({ id: "i-idle", token: "SECRETTOKEN-idle-cccc", acceptedAt: daysAgo(35), acceptedById: "u-idle" }),
    mk({ id: "i-off", token: "SECRETTOKEN-off-dddd", expiresAt: daysAgo(1) }),
    mk({ id: "i-pro", token: "SECRETTOKEN-pro-eeee", college: "PROFESSIONALS" }),
  ];
  state.seats = [
    { userId: "u-acc", college: "LEGENDS", createdAt: daysAgo(20) },
    { userId: "u-idle", college: "LEGENDS", createdAt: daysAgo(35) },
    { userId: "u-desk", college: "PROFESSIONALS", createdAt: daysAgo(3) },
  ];
  state.ballots = [
    { userId: "u-acc", status: "SEALED", sealedAt: daysAgo(2) },
    { userId: "u-acc", status: "OPEN", sealedAt: null },
    { userId: "u-idle", status: "SEALED", sealedAt: daysAgo(90) },
  ];
});

describe("college composition", () => {
  it("derives invited, accepted, not accepted and deactivated", () => {
    expect(inviteState({ acceptedAt: null, expiresAt: null }, NOW)).toBe("PENDING");
    expect(inviteState({ acceptedAt: daysAgo(1), expiresAt: null }, NOW)).toBe("ACCEPTED");
    expect(inviteState({ acceptedAt: null, expiresAt: daysAgo(1) }, NOW)).toBe("DEACTIVATED");
    expect(inviteState({ acceptedAt: null, expiresAt: new Date(NOW.getTime() + 1000) }, NOW)).toBe("PENDING");
  });

  it("lists invited, accepted (judging and not), not accepted, deactivated and desk-seated rows", async () => {
    const colleges = await getCollegeComposition(NOW);
    const legends = colleges.find((c) => c.college === "LEGENDS")!;
    expect(legends.kind).toBe("invite");
    if (legends.kind !== "invite") throw new Error("kind");
    const by = (id: string) => legends.rows.find((r) => r.inviteId === id)!;
    expect(by("i-pending").state).toBe("PENDING");
    expect(by("i-pending").judging).toBe(false);
    expect(by("i-accepted").state).toBe("ACCEPTED");
    expect(by("i-accepted").member?.email).toBe("accepted@test.local");
    expect(by("i-accepted").judging).toBe(true);
    expect(by("i-accepted").sealedBallots).toBe(1);
    expect(by("i-idle").state).toBe("ACCEPTED");
    expect(by("i-idle").judging).toBe(false);
    expect(by("i-off").state).toBe("DEACTIVATED");
    expect(legends.counts).toEqual({ invited: 4, accepted: 2, pending: 1, judging: 1 });

    const pros = colleges.find((c) => c.college === "PROFESSIONALS")!;
    if (pros.kind !== "invite") throw new Error("kind");
    expect(pros.rows.find((r) => r.state === "SEATED_BY_DESK")?.member?.email).toBe("desk@test.local");
    const pub = colleges.find((c) => c.college === "PUBLIC")!;
    expect(pub.kind).toBe("members");
    if (pub.kind === "members") expect(pub.rows.map((r) => r.userId)).toEqual(["u-pub"]);
  });

  it("never reads or returns the token", async () => {
    const colleges = await getCollegeComposition(NOW);
    const select = (state.inviteFindManyArgs as { select: Record<string, boolean> }).select;
    expect(select.token).toBeUndefined();
    expect(JSON.stringify(colleges)).not.toContain("SECRETTOKEN");
  });
});

describe("admin-only access", () => {
  for (const [label, session] of [
    ["a non-admin athlete", { user: { id: "u1", role: "ATHLETE" } }],
    ["a signed-out visitor", null],
  ] as const) {
    it(`refuses the actions for ${label} and touches nothing`, async () => {
      state.session = session as typeof state.session;
      const before = JSON.stringify(state.invites);
      expect(await generateCollegeInvite("LEGENDS")).toEqual({ ok: false, error: "forbidden" });
      expect(await revealCollegeInviteLink("i-pending")).toEqual({ ok: false, error: "forbidden" });
      expect(await deactivateCollegeInvite("i-pending")).toEqual({ ok: false, error: "forbidden" });
      expect(state.calls).toEqual([]);
      expect(JSON.stringify(state.invites)).toBe(before);
    });
  }

  it("refuses the page for a non-admin without loading any college data", async () => {
    state.session = { user: { id: "u1", role: "ATHLETE" } };
    const page = await CollegesPage();
    const html = renderToStaticMarkup(page as React.ReactElement);
    expect(html).toContain("Admin only");
    expect(html).not.toContain("Legends");
    expect(state.calls).toEqual([]);
  });

  it("sends a signed-out visitor to sign in", async () => {
    state.session = null;
    await expect(CollegesPage()).rejects.toThrow("REDIRECT_SIGN_IN");
    expect(state.calls).toEqual([]);
  });

  it("renders the page for an admin with no token in the markup", async () => {
    const page = await CollegesPage();
    const html = renderToStaticMarkup(page as React.ReactElement);
    expect(html).toContain("Legends");
    expect(html).toContain("Invited, not accepted");
    expect(html).toContain("Deactivate invite");
    expect(html).not.toContain("SECRETTOKEN");
    expect(html).not.toContain("/invite/");
  });
});

describe("generate, copy and deactivate", () => {
  it("creates an invite with no expiry and returns the link path", async () => {
    const result = await generateCollegeInvite("PROFESSIONALS");
    expect(result.ok).toBe(true);
    const created = state.invites.at(-1)!;
    expect(created.expiresAt).toBeNull();
    expect(created.email).toBeNull();
    expect(created.college).toBe("PROFESSIONALS");
    expect(result).toEqual({ ok: true, path: `/invite/${created.token}` });
  });

  it("refuses a college that is not by invite and a bad email", async () => {
    expect(await generateCollegeInvite("PUBLIC")).toEqual({ ok: false, error: "invalid" });
    expect(await generateCollegeInvite("LEGENDS", "not-an-email")).toEqual({ ok: false, error: "invalid" });
    expect(state.calls).toEqual([]);
  });

  it("deactivate fills expiresAt with now and keeps the row", async () => {
    const before = state.invites.length;
    const result = await deactivateCollegeInvite("i-pending");
    expect(result).toEqual({ ok: true });
    expect(state.invites).toHaveLength(before);
    const row = state.invites.find((r) => r.id === "i-pending")!;
    expect(row.expiresAt).not.toBeNull();
    expect(Math.abs(row.expiresAt!.getTime() - Date.now())).toBeLessThan(5000);
    expect(row.token).toBe("SECRETTOKEN-pending-aaaa");
  });

  it("leaves an accepted or already deactivated invite exactly as it was", async () => {
    const accepted = JSON.stringify(state.invites.find((r) => r.id === "i-accepted"));
    const off = JSON.stringify(state.invites.find((r) => r.id === "i-off"));
    expect(await deactivateCollegeInvite("i-accepted")).toEqual({ ok: false, error: "not_open" });
    expect(await deactivateCollegeInvite("i-off")).toEqual({ ok: false, error: "not_open" });
    expect(JSON.stringify(state.invites.find((r) => r.id === "i-accepted"))).toBe(accepted);
    expect(JSON.stringify(state.invites.find((r) => r.id === "i-off"))).toBe(off);
  });

  it("gives the link only for an open invite", async () => {
    expect(await revealCollegeInviteLink("i-pending")).toEqual({ ok: true, path: "/invite/SECRETTOKEN-pending-aaaa" });
    expect(await revealCollegeInviteLink("i-accepted")).toEqual({ ok: false, error: "not_open" });
    expect(await revealCollegeInviteLink("i-off")).toEqual({ ok: false, error: "not_open" });
    expect(await revealCollegeInviteLink("nope")).toEqual({ ok: false, error: "not_found" });
  });
});
