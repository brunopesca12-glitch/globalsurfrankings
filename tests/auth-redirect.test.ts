import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { birthIsoForAge, saoPauloToday } from "@/lib/age";
import { underageMessage } from "@/lib/min-age";
import { SIGNUP_WELCOME_PATH } from "@/lib/login-destination";
import { COUNTRY_REQUIRED, GENDER_REQUIRED } from "@/lib/signup-form";

const db = vi.hoisted(() => ({
  users: new Map<string, { id: string; passwordHash: string; accountStatus: string; role?: string; birthDate?: Date | null }>(),
  athleteByUser: null as { entries: { id: string }[] } | null,
  athleteUserLookups: 0,
  created: [] as { accountStatus?: string; signedUpMinor?: boolean; athlete?: unknown; guardian?: unknown }[],
}));

const queue = vi.hoisted(() => ({
  open: 0,
  onboarded: false,
  ensureCalls: 0,
  landingCalls: 0,
  ballotWrites: 0,
}));

const req = vi.hoisted(() => ({
  headers: new Headers(),
}));

const guardianMail = vi.hoisted(() => vi.fn(async () => "sent" as const));

vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {},
}));

vi.mock("bcryptjs", () => ({
  hash: async () => "hash",
  compare: async (plain: string, hashed: string) => plain === "password1" && hashed === "hash",
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => undefined,
    set: () => undefined,
  }),
  headers: async () => req.headers,
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: {
      findUnique: async (args: { where: { email?: string } }) => db.users.get(args.where.email ?? "") ?? null,
      create: async (args: { data: (typeof db.created)[number] }) => {
        db.created.push(args.data);
        return { id: "created-user" };
      },
    },
    athlete: {
      findUnique: async (args: { where: { userId?: string; slug?: string } }) => {
        if (args.where.userId) {
          db.athleteUserLookups += 1;
          return db.athleteByUser;
        }
        return null;
      },
    },
    ballot: {
      create: async () => {
        queue.ballotWrites += 1;
        return { id: "ballot" };
      },
      createMany: async () => {
        queue.ballotWrites += 1;
        return { count: 0 };
      },
    },
  },
}));

vi.mock("@/lib/auth", () => ({
  signIn: async (_provider: string, creds: { password?: string }) => {
    if (creds.password !== "password1") {
      return "https://gsr.surf/sign-in?error=CredentialsSignin";
    }
    return "https://gsr.surf/ok";
  },
}));

vi.mock("@/lib/judge-queue", () => ({
  ensureWeeklyQueue: async () => {
    queue.ensureCalls += 1;
    queue.ballotWrites += 1;
    return { open: queue.open, onboarded: queue.onboarded };
  },
  readPostAuthJudgeState: async () => {
    queue.landingCalls += 1;
    return { hasEligibleWave: queue.open > 0, onboarded: queue.onboarded };
  },
}));

vi.mock("@/app/actions/guardian", () => ({
  sendGuardianConsentEmail: guardianMail,
}));

import { login, register } from "@/app/actions/auth";

function useRoute(path: string) {
  req.headers = new Headers({ "next-url": path });
}

function adultForm(email = "ada@example.com") {
  const data = new FormData();
  data.set("displayName", "Ada Lima");
  data.set("email", email);
  data.set("password", "password1");
  data.set("sex", "M");
  data.set("birthDate", "1990-06-01");
  data.set("country", "BR");
  data.set("city", "Rio");
  data.set("rules", "on");
  data.set("terms", "on");
  data.set("ties", "on");
  return data;
}

function minorForm(email = "lia@example.com") {
  const data = new FormData();
  data.set("displayName", "Lia");
  data.set("email", email);
  data.set("password", "password1");
  data.set("birthDate", birthIsoForAge(16, saoPauloToday()));
  data.set("sex", "M");
  data.set("country", "BR");
  data.set("guardianEmail", "parent@example.com");
  data.set("rules", "on");
  data.set("terms", "on");
  data.set("ties", "on");
  return data;
}

function loginForm(email = "ada@example.com", callbackUrl = "") {
  const data = new FormData();
  data.set("email", email);
  data.set("password", "password1");
  if (callbackUrl) data.set("callbackUrl", callbackUrl);
  return data;
}

function account(email: string, accountStatus: "ACTIVE" | "PENDING_GUARDIAN") {
  db.users.set(email, { id: "user-1", passwordHash: "hash", accountStatus });
}

async function redirectOf(run: () => Promise<unknown>): Promise<string> {
  try {
    const result = await run();
    throw new Error(`expected redirect, got ${JSON.stringify(result)}`);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT:")) return error.message.slice("REDIRECT:".length);
    throw error;
  }
}

describe("sign-up and sign-in landing", () => {
  const savedMinAge = process.env.GSR_MIN_AGE;
  const savedWallet = process.env.GSR_WALLET_FIELD;

  beforeEach(() => {
    db.users.clear();
    db.athleteByUser = null;
    db.athleteUserLookups = 0;
    db.created.length = 0;
    queue.open = 0;
    queue.onboarded = false;
    queue.ensureCalls = 0;
    queue.landingCalls = 0;
    queue.ballotWrites = 0;
    guardianMail.mockClear();
    useRoute("/sign-up");
    delete process.env.GSR_MIN_AGE;
    delete process.env.GSR_WALLET_FIELD;
  });

  afterEach(() => {
    if (savedMinAge === undefined) delete process.env.GSR_MIN_AGE;
    else process.env.GSR_MIN_AGE = savedMinAge;
    if (savedWallet === undefined) delete process.env.GSR_WALLET_FIELD;
    else process.env.GSR_WALLET_FIELD = savedWallet;
  });

  it("sends a new adult to /my-waves with a welcome, not to /judge/ballot", async () => {
    await expect(redirectOf(() => register({ error: null }, adultForm()))).resolves.toBe(SIGNUP_WELCOME_PATH);
    expect(db.created[0]).toMatchObject({ accountStatus: "ACTIVE", signedUpMinor: false });
    expect(db.created[0]?.athlete).toMatchObject({ create: { sex: "M", country: "BR" } });
    expect(db.athleteUserLookups).toBe(0);
    expect(guardianMail).not.toHaveBeenCalled();

    db.users.clear();
    db.created.length = 0;
    queue.open = 8;
    queue.onboarded = false;
    await expect(redirectOf(() => register({ error: null }, adultForm("ada2@example.com")))).resolves.toBe(
      SIGNUP_WELCOME_PATH,
    );
  });

  it("stores Women as W", async () => {
    const data = adultForm("willa@example.com");
    data.set("sex", "W");
    data.set("country", "PT");
    await expect(redirectOf(() => register({ error: null }, data))).resolves.toBe(SIGNUP_WELCOME_PATH);
    expect(db.created[0]?.athlete).toMatchObject({ create: { sex: "W", country: "PT" } });
  });

  it("refuses a sign-up without a gender and does not create a user", async () => {
    const data = adultForm();
    data.set("sex", "");
    const result = await register({ error: null }, data);
    expect(result.error).toBe(GENDER_REQUIRED);
    expect(result.values).toMatchObject({
      displayName: "Ada Lima",
      email: "ada@example.com",
      birthDate: "1990-06-01",
      sex: "",
      country: "BR",
    });
    expect(result.values).not.toHaveProperty("password");
    expect(JSON.stringify(result)).not.toContain("password1");
    expect(db.created).toHaveLength(0);
  });

  it("refuses a sign-up whose country is missing or not on the ISO list", async () => {
    const missing = adultForm("no-country@example.com");
    missing.set("country", "");
    const missingResult = await register({ error: null }, missing);
    expect(missingResult.error).toBe(COUNTRY_REQUIRED);
    expect(missingResult.values).toMatchObject({ sex: "M", country: "" });
    expect(db.created).toHaveLength(0);

    const invented = adultForm("invented@example.com");
    invented.set("country", "EU");
    const inventedResult = await register({ error: null }, invented);
    expect(inventedResult.error).toBe(COUNTRY_REQUIRED);
    expect(inventedResult.values).toMatchObject({ sex: "M", country: "", email: "invented@example.com" });
    expect(db.created).toHaveLength(0);
  });

  it("still refuses under 13 before it asks for a gender", async () => {
    const data = adultForm();
    data.set("birthDate", birthIsoForAge(10, saoPauloToday()));
    data.set("sex", "");
    data.set("country", "");
    const result = await register({ error: null }, data);
    expect(result.error).toBe(underageMessage(13));
    expect(db.created).toHaveLength(0);
  });

  it("sends a new adult who signed up in Portuguese to /pt/my-waves", async () => {
    useRoute("/pt/sign-up");
    await expect(redirectOf(() => register({ error: null }, adultForm("ana@example.com")))).resolves.toBe(
      "/pt/my-waves?welcome=1",
    );
  });

  it("refuses a minor sign-up without a gender and does not create a user", async () => {
    const data = minorForm();
    data.set("sex", "");
    const result = await register({ error: null }, data);
    expect(result.error).toBe(GENDER_REQUIRED);
    expect(result.values?.country).toBe("BR");
    expect(db.created).toHaveLength(0);
    expect(guardianMail).not.toHaveBeenCalled();
  });

  it("keeps a new minor on the guardian step", async () => {
    await expect(redirectOf(() => register({ error: null }, minorForm()))).resolves.toBe("/guardian");
    expect(db.created[0]).toMatchObject({
      accountStatus: "PENDING_GUARDIAN",
      signedUpMinor: true,
      guardian: { create: { email: "parent@example.com", signupBand: "16-17" } },
    });
    expect(db.created[0]).not.toHaveProperty("athlete");
    expect(JSON.stringify(db.created[0])).not.toMatch(/"sex"/);
    expect(JSON.stringify(db.created[0])).not.toContain("country");
    expect(guardianMail).toHaveBeenCalledOnce();
    expect(db.athleteUserLookups).toBe(0);
  });

  it("keeps a new Portuguese minor on /pt/guardian", async () => {
    useRoute("/pt/sign-up");
    await expect(redirectOf(() => register({ error: null }, minorForm("lia.pt@example.com")))).resolves.toBe("/pt/guardian");
    expect(db.created[0]?.accountStatus).toBe("PENDING_GUARDIAN");
  });

  it("keeps an existing guardian account on /guardian when the same password is sent again", async () => {
    account("ada@example.com", "PENDING_GUARDIAN");
    await expect(redirectOf(() => register({ error: null }, adultForm()))).resolves.toBe("/guardian");
    expect(db.created).toHaveLength(0);
  });

  it("lands a plain sign-in with no callback on Home, even on a first visit", async () => {
    account("ada@example.com", "ACTIVE");
    useRoute("/sign-in");
    queue.open = 0;
    queue.onboarded = false;
    await expect(redirectOf(() => login({ error: null }, loginForm()))).resolves.toBe("/");

    queue.open = 8;
    queue.onboarded = false;
    await expect(redirectOf(() => login({ error: null }, loginForm()))).resolves.toBe("/");

    queue.onboarded = true;
    await expect(redirectOf(() => login({ error: null }, loginForm()))).resolves.toBe("/");
  });

  it("sends a first-visit judge who signed in from /judge to practice", async () => {
    account("ada@example.com", "ACTIVE");
    useRoute("/sign-in");
    queue.onboarded = false;
    await expect(redirectOf(() => login({ error: null }, loginForm("ada@example.com", "/judge")))).resolves.toBe(
      "/practice",
    );
  });

  it("does not send an ADMIN account to practice after a /judge callback", async () => {
    db.users.set("desk@example.com", {
      id: "admin-1",
      passwordHash: "hash",
      accountStatus: "ACTIVE",
      role: "ADMIN",
    });
    useRoute("/sign-in");
    queue.onboarded = false;
    await expect(redirectOf(() => login({ error: null }, loginForm("desk@example.com", "/judge")))).resolves.toBe("/judge");
  });

  it("keeps the Portuguese locale on the direct ballot landing", async () => {
    account("ana@example.com", "ACTIVE");
    queue.open = 8;
    queue.onboarded = true;
    useRoute("/pt/sign-in");
    await expect(redirectOf(() => login({ error: null }, loginForm("ana@example.com")))).resolves.toBe("/pt");
  });

  it("lands a Portuguese plain sign-in on /pt", async () => {
    account("ana@example.com", "ACTIVE");
    queue.open = 0;
    useRoute("/pt/sign-in");
    await expect(redirectOf(() => login({ error: null }, loginForm("ana@example.com")))).resolves.toBe("/pt");
  });

  it("keeps a callback that is not the empty judge screen", async () => {
    account("ada@example.com", "ACTIVE");
    db.athleteByUser = { entries: [] };
    useRoute("/sign-in");
    await expect(redirectOf(() => login({ error: null }, loginForm("ada@example.com", "/ranking")))).resolves.toBe("/ranking");
    useRoute("/pt/sign-in");
    await expect(redirectOf(() => login({ error: null }, loginForm("ada@example.com", "/ranking")))).resolves.toBe("/pt/ranking");
  });

  it("keeps a pending account on the guardian step at sign-in", async () => {
    account("lia@example.com", "PENDING_GUARDIAN");
    useRoute("/sign-in");
    await expect(redirectOf(() => login({ error: null }, loginForm("lia@example.com")))).resolves.toBe("/guardian");
    useRoute("/pt/sign-in");
    await expect(redirectOf(() => login({ error: null }, loginForm("lia@example.com")))).resolves.toBe("/pt/guardian");
    expect(db.athleteUserLookups).toBe(0);
  });

  it("creates no ballots and makes no write when the password is wrong", async () => {
    account("ada@example.com", "ACTIVE");
    queue.open = 8;
    useRoute("/sign-in");
    const data = loginForm();
    data.set("password", "wrongpass");
    await expect(login({ error: null }, data)).resolves.toEqual({ error: "Invalid email or password." });
    expect(queue.ensureCalls).toBe(0);
    expect(queue.landingCalls).toBe(0);
    expect(queue.ballotWrites).toBe(0);
  });

  it("respects callbackUrl=/enter and /pt/enter in both locales and does not draw", async () => {
    account("ada@example.com", "ACTIVE");
    queue.open = 8;
    queue.onboarded = false;
    useRoute("/sign-in");
    await expect(redirectOf(() => login({ error: null }, loginForm("ada@example.com", "/enter")))).resolves.toBe(
      "/enter",
    );
    await expect(redirectOf(() => login({ error: null }, loginForm("ada@example.com", "/pt/enter")))).resolves.toBe(
      "/pt/enter",
    );
    useRoute("/pt/sign-in");
    await expect(redirectOf(() => login({ error: null }, loginForm("ada@example.com", "/enter")))).resolves.toBe(
      "/pt/enter",
    );
    await expect(redirectOf(() => login({ error: null }, loginForm("ada@example.com", "/pt/enter")))).resolves.toBe(
      "/pt/enter",
    );
    expect(queue.ensureCalls).toBe(0);
    expect(queue.landingCalls).toBe(0);
    expect(queue.ballotWrites).toBe(0);
  });

  it("lands on Home when there is no callback, without drawing", async () => {
    account("ada@example.com", "ACTIVE");
    queue.open = 8;
    queue.onboarded = false;
    useRoute("/sign-in");
    await expect(redirectOf(() => login({ error: null }, loginForm()))).resolves.toBe("/");
    expect(queue.ensureCalls).toBe(0);
    expect(queue.landingCalls).toBe(0);
    expect(queue.ballotWrites).toBe(0);
  });

  it("sends Bruno's case — a new adult with no own entry and open waves — to /my-waves, without drawing", async () => {
    db.athleteByUser = { entries: [] };
    queue.open = 8;
    queue.onboarded = false;
    useRoute("/sign-up");
    await expect(redirectOf(() => register({ error: null }, adultForm("pesca@example.com")))).resolves.toBe(
      SIGNUP_WELCOME_PATH,
    );
    expect(db.created[0]).toMatchObject({ accountStatus: "ACTIVE", signedUpMinor: false });
    expect(queue.ensureCalls).toBe(0);
    expect(queue.ballotWrites).toBe(0);
    expect(queue.landingCalls).toBe(0);
  });

  it("adds no draw cost on sign-up when nothing is waiting, and still does not call the draw", async () => {
    queue.open = 0;
    useRoute("/sign-up");
    await expect(redirectOf(() => register({ error: null }, adultForm("new@example.com")))).resolves.toBe(
      SIGNUP_WELCOME_PATH,
    );
    expect(queue.ensureCalls).toBe(0);
    expect(queue.ballotWrites).toBe(0);
    expect(queue.landingCalls).toBe(0);
  });

  it("keeps an unsafe callback off the destination and still does not draw", async () => {
    account("ada@example.com", "ACTIVE");
    queue.open = 8;
    queue.onboarded = false;
    useRoute("/sign-in");
    await expect(
      redirectOf(() => login({ error: null }, loginForm("ada@example.com", "//evil.example"))),
    ).resolves.toBe("/");
    expect(queue.ensureCalls).toBe(0);
    expect(queue.ballotWrites).toBe(0);
  });
});
