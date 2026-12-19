import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { birthIsoForAge, saoPauloToday } from "@/lib/age";
import { DISPLAY_NAME_COOLDOWN_MS, displayNameCooldownMessage, displayNameUnlockAt } from "@/lib/display-name";

const db = vi.hoisted(() => ({
  session: { user: { id: "user-1" } } as { user: { id: string } } | null,
  athlete: null as null | {
    id: string;
    userId: string;
    slug: string;
    country: string;
    sex: "M" | "W";
    birthDate: Date;
    displayName: string;
    displayNameChangedAt: Date | null;
  },
  account: null as null | {
    id: string;
    name: string;
    birthDate: Date | null;
    accountStatus: "ACTIVE" | "PENDING_GUARDIAN";
    signedUpMinor: boolean;
    publicOptIn: boolean;
    athlete: { id: string } | null;
  },
  athleteUpdate: null as { where: { id: string }; data: Record<string, unknown> } | null,
  userUpdate: null as { where: { id: string }; data: Record<string, unknown> } | null,
  revalidatedPaths: [] as string[],
  revalidatedTags: [] as string[],
}));

vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => {
    db.revalidatedPaths.push(path);
  },
  revalidateTag: (tag: string) => {
    db.revalidatedTags.push(tag);
  },
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

vi.mock("@/lib/auth", () => ({
  auth: async () => db.session,
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    athlete: {
      findUnique: async (args: { where: { userId?: string; slug?: string } }) => {
        if (args.where.userId) return db.athlete;
        if (args.where.slug && db.athlete?.slug === args.where.slug) return db.athlete;
        return null;
      },
      update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
        db.athleteUpdate = args;
        if (db.athlete) {
          if (typeof args.data.displayName === "string") db.athlete.displayName = args.data.displayName;
          if (args.data.displayNameChangedAt instanceof Date) {
            db.athlete.displayNameChangedAt = args.data.displayNameChangedAt;
          }
        }
        return args.data;
      },
    },
    user: {
      findUnique: async () => db.account,
      update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
        db.userUpdate = args;
        return { id: "user-1" };
      },
    },
    subRankingRemoval: {
      findMany: async () => [],
    },
  },
}));

import { updateProfile } from "@/app/actions/profile";

function onDate(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

function fields(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const adultBirth = onDate(birthIsoForAge(30, saoPauloToday()));
const now = new Date("2026-12-19T15:00:00.000Z");

function profileFields(displayName: string, extra: Record<string, string> = {}): FormData {
  return fields({
    displayName,
    city: "Ubatuba",
    club: "Local",
    bio: "",
    hashtags: "",
    locale: "en",
    ...extra,
  });
}

describe("athlete display name edits", () => {
  afterEach(() => {
    delete process.env.GSR_TEST_NOW;
  });

  beforeEach(() => {
    process.env.GSR_TEST_NOW = now.toISOString();
    db.session = { user: { id: "user-1" } };
    db.athleteUpdate = null;
    db.userUpdate = null;
    db.revalidatedPaths = [];
    db.revalidatedTags = [];
    db.athlete = {
      id: "ath-1",
      userId: "user-1",
      slug: "pesca12",
      country: "BR",
      sex: "M",
      birthDate: adultBirth,
      displayName: "pesca12",
      displayNameChangedAt: null,
    };
    db.account = {
      id: "user-1",
      name: "pesca12",
      birthDate: adultBirth,
      accountStatus: "ACTIVE",
      signedUpMinor: false,
      publicOptIn: false,
      athlete: { id: "ath-1" },
    };
  });

  it("updates the display name, stamps the cooldown, and keeps the handle", async () => {
    const result = await updateProfile({ error: null, saved: false }, profileFields("Bruno Pesca"));
    expect(result).toEqual({ error: null, saved: true });
    expect(db.athleteUpdate?.data.displayName).toBe("Bruno Pesca");
    expect(db.athleteUpdate?.data.displayNameChangedAt).toEqual(now);
    expect(db.athleteUpdate?.data).not.toHaveProperty("slug");
    expect(db.athlete?.slug).toBe("pesca12");
    expect(db.athlete?.displayName).toBe("Bruno Pesca");
    expect(db.userUpdate?.data.name).toBe("Bruno Pesca");
    expect(db.revalidatedPaths).toContain("/athlete/pesca12");
    expect(db.revalidatedPaths).toContain("/athlete/pesca12/card.png");
    expect(db.revalidatedPaths).toContain("/ranking");
    expect(db.revalidatedTags).toContain("athlete-card");
    expect(db.revalidatedTags).toContain("athlete-card-pesca12");
  });

  it("blocks another change inside 30 days and names the next date", async () => {
    db.athlete = {
      ...db.athlete!,
      displayName: "Bruno Pesca",
      displayNameChangedAt: now,
    };
    const result = await updateProfile({ error: null, saved: false }, profileFields("Bruno P."));
    expect(result.saved).toBe(false);
    expect(result.error).toBe(displayNameCooldownMessage(displayNameUnlockAt(now), "en"));
    expect(result.error).toContain("18 January 2027");
    expect(db.athleteUpdate).toBeNull();
    expect(db.athlete?.displayName).toBe("Bruno Pesca");
    expect(db.athlete?.slug).toBe("pesca12");
  });

  it("allows a change after 30 days", async () => {
    const changedAt = new Date(now.getTime() - DISPLAY_NAME_COOLDOWN_MS);
    db.athlete = {
      ...db.athlete!,
      displayName: "Bruno Pesca",
      displayNameChangedAt: changedAt,
    };
    const result = await updateProfile({ error: null, saved: false }, profileFields("Bruno Costa"));
    expect(result).toEqual({ error: null, saved: true });
    expect(db.athlete?.displayName).toBe("Bruno Costa");
    expect(db.athlete?.displayNameChangedAt).toEqual(now);
    expect(db.athlete?.slug).toBe("pesca12");
  });

  it("does not consume the cooldown when the trimmed name is unchanged", async () => {
    const result = await updateProfile({ error: null, saved: false }, profileFields("  pesca12  "));
    expect(result).toEqual({ error: null, saved: true });
    expect(db.athleteUpdate?.data.displayName).toBe("pesca12");
    expect(db.athleteUpdate?.data).not.toHaveProperty("displayNameChangedAt");
    expect(db.athlete?.displayNameChangedAt).toBeNull();
    expect(db.athlete?.slug).toBe("pesca12");
  });

  it("rejects an empty or too-long display name", async () => {
    const empty = await updateProfile({ error: null, saved: false }, profileFields("   "));
    expect(empty).toEqual({ error: "Check the fields.", saved: false });
    expect(db.athleteUpdate).toBeNull();

    const tooLong = await updateProfile({ error: null, saved: false }, profileFields("A".repeat(81)));
    expect(tooLong).toEqual({ error: "Check the fields.", saved: false });
    expect(db.athleteUpdate).toBeNull();
    expect(db.athlete?.displayName).toBe("pesca12");
    expect(db.athlete?.slug).toBe("pesca12");
  });
});
