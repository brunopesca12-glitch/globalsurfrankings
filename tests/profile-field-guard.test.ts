import { beforeEach, describe, expect, it, vi } from "vitest";
import { birthIsoForAge, saoPauloToday } from "@/lib/age";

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
  created: null as { data: Record<string, unknown> } | null,
}));

vi.mock("next/cache", () => ({
  revalidatePath: () => undefined,
  revalidateTag: () => undefined,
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
        return null;
      },
      update: async (args: { where: { id: string }; data: Record<string, unknown> }) => {
        db.athleteUpdate = args;
        return args.data;
      },
      create: async (args: { data: Record<string, unknown> }) => {
        db.created = args;
        return { id: "created" };
      },
    },
    user: {
      findUnique: async () => db.account,
      update: async () => ({ id: "user-1" }),
    },
    subRankingRemoval: {
      findMany: async () => [],
    },
  },
}));

import { completeAthleteProfile, updateProfile } from "@/app/actions/profile";

function onDate(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

function fields(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const adultBirth = onDate(birthIsoForAge(30, saoPauloToday()));
const minorBirth = onDate(birthIsoForAge(15, saoPauloToday()));

describe("profile update ignores fields the adult form does not show", () => {
  beforeEach(() => {
    db.session = { user: { id: "user-1" } };
    db.athleteUpdate = null;
    db.created = null;
    db.athlete = {
      id: "ath-1",
      userId: "user-1",
      slug: "ada",
      country: "BR",
      sex: "M",
      birthDate: adultBirth,
      displayName: "Ada",
    };
    db.account = {
      id: "user-1",
      name: "Ada",
      birthDate: adultBirth,
      accountStatus: "ACTIVE",
      signedUpMinor: false,
      publicOptIn: false,
      athlete: { id: "ath-1" },
    };
  });

  it("keeps the stored country when country, sex, or another field is forged", async () => {
    const result = await updateProfile(
      { error: null, saved: false },
      fields({
        displayName: "Ada Lima",
        city: "Rio",
        club: "Reef",
        country: "us",
        sex: "W",
        birthDate: "2001-01-01",
        verification: "VERIFIED_PRO",
        bio: "A note",
        hashtags: "ipanema",
        locale: "en",
      }),
    );
    expect(result).toEqual({ error: null, saved: true });
    expect(db.athleteUpdate?.data).toMatchObject({
      displayName: "Ada Lima",
      city: "Rio",
      club: "Reef",
      country: "BR",
      bio: "A note",
      hashtags: ["ipanema"],
    });
    expect(db.athleteUpdate?.data).not.toHaveProperty("sex");
    expect(db.athleteUpdate?.data).not.toHaveProperty("birthDate");
    expect(db.athleteUpdate?.data).not.toHaveProperty("verification");
    expect(db.athlete?.sex).toBe("M");
    expect(db.athlete?.country).toBe("BR");
  });

  it("still accepts a country when the stored one is missing and the form asks", async () => {
    db.athlete = { ...db.athlete!, country: "" };
    const result = await updateProfile(
      { error: null, saved: false },
      fields({ displayName: "Ada", city: "Lisbon", club: "", country: "pt", locale: "en" }),
    );
    expect(result).toEqual({ error: null, saved: true });
    expect(db.athleteUpdate?.data.country).toBe("PT");
    expect(db.athleteUpdate?.data.city).toBe("Lisbon");
  });
});

describe("a minor profile does not save country, city, club, note, or hashtags", () => {
  beforeEach(() => {
    db.session = { user: { id: "user-1" } };
    db.athleteUpdate = null;
    db.created = null;
    db.athlete = {
      id: "ath-1",
      userId: "user-1",
      slug: "lia",
      country: "BR",
      sex: "W",
      birthDate: minorBirth,
      displayName: "Lia",
    };
    db.account = {
      id: "user-1",
      name: "Lia",
      birthDate: minorBirth,
      accountStatus: "ACTIVE",
      signedUpMinor: true,
      publicOptIn: false,
      athlete: { id: "ath-1" },
    };
  });

  it("ignores those fields on update and keeps the stored country", async () => {
    const result = await updateProfile(
      { error: null, saved: false },
      fields({
        displayName: "Lia",
        city: "Ubatuba",
        club: "Hang Loose",
        country: "us",
        sex: "M",
        bio: "Secret note",
        hashtags: "secretag",
        birthDate: "2001-01-01",
        locale: "en",
      }),
    );
    expect(result).toEqual({ error: null, saved: true });
    expect(db.athleteUpdate?.data).toMatchObject({
      displayName: "Lia",
      city: null,
      club: null,
      country: "BR",
      bio: null,
      hashtags: [],
    });
    expect(db.athleteUpdate?.data).not.toHaveProperty("sex");
    expect(db.athlete?.sex).toBe("W");
    expect(db.athlete?.country).toBe("BR");
  });

  it("ignores them when the profile is first opened after the guardian accepts", async () => {
    db.athlete = null;
    db.account = { ...db.account!, athlete: null };
    const result = await completeAthleteProfile(
      { error: null, saved: false },
      fields({
        sex: "W",
        country: "us",
        city: "Ubatuba",
        club: "Hang Loose",
        bio: "Secret note",
        hashtags: "secretag",
        locale: "pt",
      }),
    );
    expect(result).toEqual({ error: null, saved: true });
    expect(db.created?.data).toMatchObject({
      displayName: "Lia",
      sex: "W",
      country: "",
      city: null,
      club: null,
      hashtags: [],
    });
    expect(db.created?.data).not.toHaveProperty("bio");
    expect(db.created?.data.country).not.toBe("US");
  });
});
