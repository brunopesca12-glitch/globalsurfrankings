import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { birthIsoForAge, saoPauloToday } from "@/lib/age";
import { judgingWeek } from "@/lib/iso-week";
import { barePathLocale } from "@/lib/locale-path";

const bag = vi.hoisted(() => ({
  headerLocale: "en" as string | null,
  cookie: undefined as string | undefined,
  accept: null as string | null,
  session: null as { user: { id: string; role: "ATHLETE" | "ADMIN" } } | null,
  account: null as {
    accountStatus: "ACTIVE" | "PENDING_GUARDIAN";
    birthDate: Date | null;
    role: "ATHLETE" | "ADMIN";
    signedUpMinor: boolean;
    publicOptIn: boolean;
  } | null,
  athlete: null as {
    id: string;
    slug?: string;
    displayName: string;
    sex: "M" | "W";
    birthDate: Date;
    country: string;
    city: string | null;
    club: string | null;
    bio: string | null;
    hashtags: string[];
    walletNetwork: string | null;
    walletAddress: string | null;
    verification: "VERIFIED";
    verifiedAt: Date | null;
    entries: { isoYear: number; isoWeek: number }[];
  } | null,
}));

vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {},
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => children ?? href,
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (name === "gsr-locale" && bag.cookie ? { value: bag.cookie } : undefined),
  }),
  headers: async () => ({
    get: (name: string) => {
      if (name === "x-gsr-locale") return bag.headerLocale;
      if (name === "accept-language") return bag.accept;
      return null;
    },
  }),
}));

vi.mock("@/lib/auth", () => ({ auth: async () => bag.session }));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: async () => bag.account },
  },
}));

vi.mock("@/lib/data", () => ({
  getAthleteByUser: async () => bag.athlete,
  getSeasonRankings: async () => new Map(),
  pointsForAthlete: () => 0,
}));

vi.mock("@/lib/judge-queue", () => ({
  ensureWeeklyQueue: async () => ({ dutyRemaining: 0, dutyWaived: false, open: 0 }),
}));

vi.mock("@/lib/entry-hold", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/entry-hold")>()),
  judgingCreditsForUser: async () => ({
    sealed: 0, earned: 0, spent: 0, available: 0, owed: 0, toNext: 3, needForNewWave: 3,
  }),
}));

import ProfilePage from "@/app/profile/page";
import { ProfilePanel } from "@/components/owner/ProfilePanel";

const signedIn = { user: { id: "user-1", role: "ATHLETE" as const } };

function onDate(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

const minorBirth = onDate(birthIsoForAge(15, saoPauloToday()));
const adultBirth = onDate(birthIsoForAge(30, saoPauloToday()));

/**
 * GD-108: the public athlete page is the card. /profile keeps the owner edit panel.
 */
async function ownerProfile(): Promise<ReactNode> {
  const locale = bag.headerLocale === "pt" ? "pt" : "en";
  return ProfilePanel({ locale, session: bag.session!, account: bag.account!, athlete: bag.athlete as never });
}

async function outcome(run: () => Promise<ReactNode>) {
  try {
    const node = await run();
    return { url: "", html: renderToStaticMarkup(node) };
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT:")) {
      return { url: error.message.slice("REDIRECT:".length), html: "" };
    }
    throw error;
  }
}

describe("bare /profile locale", () => {
  beforeEach(() => {
    bag.headerLocale = "en";
    bag.cookie = undefined;
    bag.accept = null;
    bag.session = null;
    bag.account = null;
    bag.athlete = null;
  });

  it("uses the gsr-locale cookie, then Accept-Language, then English", () => {
    expect(barePathLocale({ cookie: "pt" })).toBe("pt");
    expect(barePathLocale({ acceptLanguage: "pt-BR,pt;q=0.9,en;q=0.8" })).toBe("pt");
    expect(barePathLocale({ cookie: "en", acceptLanguage: "pt-BR" })).toBe("en");
    expect(barePathLocale({})).toBe("en");
    expect(barePathLocale({ acceptLanguage: "en-US,en;q=0.9,pt;q=0.8" })).toBe("en");
  });

  it("redirects /profile to /profile when the cookie or Accept-Language says Portuguese", async () => {
    bag.cookie = "pt";
    bag.session = signedIn;
    bag.account = {
      accountStatus: "ACTIVE",
      birthDate: new Date("1990-01-01"),
      role: "ATHLETE",
      signedUpMinor: false,
      publicOptIn: true,
    };
    bag.athlete = {
      id: "ath",
      displayName: "Kai",
      sex: "M",
      birthDate: new Date("1990-01-01"),
      country: "US",
      city: null,
      club: null,
      bio: null,
      hashtags: [],
      walletNetwork: null,
      walletAddress: null,
      verification: "VERIFIED",
      verifiedAt: null,
      entries: [],
    };
    await expect(ProfilePage()).resolves.toBeTruthy();

    bag.cookie = undefined;
    bag.accept = "pt-BR,pt;q=0.9,en;q=0.8";
    await expect(ProfilePage()).resolves.toBeTruthy();
  });

  it("stays in English when the cookie is English or nothing says Portuguese", async () => {
    bag.cookie = "en";
    bag.accept = "pt-BR";
    expect((await outcome(() => ProfilePage())).url).toBe("/sign-in");

    bag.cookie = undefined;
    bag.accept = null;
    expect((await outcome(() => ProfilePage())).url).toBe("/sign-in");

    bag.headerLocale = "pt";
    bag.cookie = "en";
    expect((await outcome(() => ProfilePage())).url).toBe("/sign-in");
  });
});

describe("a minor profile hides country, city, club, note, and hashtags", () => {
  beforeEach(() => {
    bag.headerLocale = "en";
    bag.cookie = "en";
    bag.accept = null;
    bag.session = signedIn;
    bag.account = {
      accountStatus: "ACTIVE",
      birthDate: minorBirth,
      role: "ATHLETE",
      signedUpMinor: true,
      publicOptIn: false,
    };
    bag.athlete = {
      id: "ath-1",
      slug: "ath-1",
      displayName: "Lia",
      sex: "W",
      birthDate: minorBirth,
      country: "BR",
      city: "Ubatuba",
      club: "Hang Loose",
      bio: "Secret note about the minor",
      hashtags: ["secretag"],
      walletNetwork: null,
      walletAddress: null,
      verification: "VERIFIED",
      verifiedAt: null,
      entries: [],
    };
  });

  it("does not show those fields in English or Portuguese, including Country Brazil", async () => {
    const english = await outcome(() => ownerProfile());
    expect(english.url).toBe("");
    expect(english.html).toContain("Lia");
    expect(english.html).not.toContain("Country Brazil.");
    expect(english.html).not.toContain("Ubatuba");
    expect(english.html).not.toContain("Hang Loose");
    expect(english.html).not.toContain("Secret note about the minor");
    expect(english.html).not.toContain("secretag");
    expect(english.html).not.toContain('name="country"');
    expect(english.html).not.toContain('name="city"');
    expect(english.html).not.toContain('name="club"');
    expect(english.html).not.toContain('name="bio"');
    expect(english.html).not.toContain('name="hashtags"');

    bag.headerLocale = "pt";
    const portuguese = await outcome(() => ownerProfile());
    expect(portuguese.url).toBe("");
    expect(portuguese.html).toContain("Lia");
    expect(portuguese.html).not.toContain("País Brasil.");
    expect(portuguese.html).not.toContain("Ubatuba");
    expect(portuguese.html).not.toContain("Hang Loose");
    expect(portuguese.html).not.toContain("Secret note about the minor");
    expect(portuguese.html).not.toContain("secretag");
    expect(portuguese.html).not.toContain('name="country"');
    expect(portuguese.html).not.toContain('name="city"');
    expect(portuguese.html).not.toContain('name="club"');
    expect(portuguese.html).not.toContain('name="bio"');
    expect(portuguese.html).not.toContain('name="hashtags"');
  });

  it("asks only for a gender division after the guardian accepts", async () => {
    bag.athlete = null;
    const english = await outcome(() => ProfilePage());
    expect(english.url).toBe("");
    expect(english.html).toContain('name="sex"');
    expect(english.html).not.toContain('name="country"');
    expect(english.html).not.toContain('name="city"');
    expect(english.html).not.toContain('name="club"');

    bag.headerLocale = "pt";
    const portuguese = await outcome(() => ProfilePage());
    expect(portuguese.html).toContain('name="sex"');
    expect(portuguese.html).not.toContain('name="country"');
    expect(portuguese.html).not.toContain('name="city"');
    expect(portuguese.html).not.toContain('name="club"');
  });
});

describe("profile duty copy", () => {
  beforeEach(() => {
    bag.headerLocale = "en";
    bag.cookie = "en";
    bag.accept = null;
    bag.session = signedIn;
    bag.account = {
      accountStatus: "ACTIVE",
      birthDate: adultBirth,
      role: "ATHLETE",
      signedUpMinor: false,
      publicOptIn: false,
    };
    bag.athlete = {
      id: "ath-1",
      slug: "ada",
      displayName: "Ada",
      sex: "M",
      birthDate: adultBirth,
      country: "BR",
      city: "",
      club: "",
      bio: "",
      hashtags: [],
      walletNetwork: null,
      walletAddress: null,
      verification: "VERIFIED",
      verifiedAt: null,
      entries: [],
    };
  });

  it("shows 3 of 3 without the pile phrase when this week has no wave", async () => {
    const english = await outcome(() => ownerProfile());
    expect(english.html).toContain("Country Brazil.");
    expect(english.html).toContain("0 of 3");
    expect(english.html).toContain("Submit my wave");
    expect(english.html).not.toContain("3 of 3");
    expect(english.html).not.toContain("your wave is in");

    bag.headerLocale = "pt";
    const portuguese = await outcome(() => ownerProfile());
    expect(portuguese.html).toContain("0 de 3");
    expect(portuguese.html).toContain("Enviar minha onda");
    expect(portuguese.html).not.toContain("3 de 3");
    expect(portuguese.html).not.toContain("sua onda entrou");
  });

  it("keeps the pile phrase when the surfer has a wave this week", async () => {
    // Open judging week, not submissionWeek: on Sat/Sun the submission clock has already rolled.
    const week = judgingWeek(new Date());
    bag.athlete = { ...bag.athlete!, entries: [{ isoYear: week.isoYear, isoWeek: week.isoWeek }] };
    const english = await outcome(() => ownerProfile());
    expect(english.html).toContain("3 of 3 — your wave is in");

    bag.headerLocale = "pt";
    const portuguese = await outcome(() => ownerProfile());
    expect(portuguese.html).toContain("3 de 3 — sua onda entrou");
  });

  it("lets the owner edit display name and keeps the handle fixed", async () => {
    const english = await outcome(() => ownerProfile());
    expect(english.html).toContain("Display name");
    expect(english.html).toContain("once every 30 days");
    expect(english.html).toContain("@ada");
    expect(english.html).toContain("/athlete/ada");
    expect(english.html).toContain('name="displayName"');

    bag.headerLocale = "pt";
    const portuguese = await outcome(() => ownerProfile());
    expect(portuguese.html).toContain("Nome de exibição");
    expect(portuguese.html).toContain("30 dias");
    expect(portuguese.html).toContain("@ada");
    expect(portuguese.html).toContain("/athlete/ada");
  });
});
