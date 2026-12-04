import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  user: vi.fn(),
  athlete: vi.fn(),
  season: vi.fn(),
}));

const session = vi.hoisted(() => ({
  current: { user: { id: "user-1", email: "surfer@gsr.surf" } } as {
    user: { id: string; email: string };
  } | null,
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: db.user },
    athlete: { findUnique: db.athlete },
    season: { findUnique: db.season },
  },
}));

vi.mock("@/lib/auth", () => ({
  auth: async () => session.current,
}));

vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

vi.mock("@vercel/blob", () => ({
  del: async () => undefined,
}));

import { submitEntry } from "@/app/actions/entry";

const NOT_SET_UP = "This season is not set up yet. Contact the desk.";
const NOT_SET_UP_PT = "Esta temporada ainda não está configurada. Entre em contato com a mesa.";
const INVITE_GATE = "Preseason is not open yet.";
const INVITE_GATE_PT = "A pré-temporada ainda não está aberta.";

const ACCOUNT = {
  bannedAt: null,
  suspendedAt: null,
  accountStatus: "ACTIVE" as const,
  signedUpMinor: false,
  publicOptIn: false,
};

const ADULT = {
  id: "ath-1",
  userId: "user-1",
  birthDate: new Date("1990-01-15T00:00:00.000Z"),
  sex: "M" as const,
};

function form(locale: "en" | "pt", theme = "best-tube") {
  const data = new FormData();
  data.set("locale", locale);
  data.set("theme", theme);
  return data;
}

describe("a missing season is not the invite gate", () => {
  const saved = {
    enabled: process.env.GSR_PRESEASON_ENABLED,
    invites: process.env.GSR_PRESEASON_INVITES,
  };

  beforeEach(() => {
    session.current = { user: { id: "user-1", email: "surfer@gsr.surf" } };
    db.user.mockReset();
    db.athlete.mockReset();
    db.season.mockReset();
    db.user.mockResolvedValue(ACCOUNT);
    db.athlete.mockResolvedValue(ADULT);
    db.season.mockResolvedValue(null);
    delete process.env.GSR_PRESEASON_ENABLED;
    delete process.env.GSR_PRESEASON_INVITES;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-02T15:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    if (saved.enabled === undefined) delete process.env.GSR_PRESEASON_ENABLED;
    else process.env.GSR_PRESEASON_ENABLED = saved.enabled;
    if (saved.invites === undefined) delete process.env.GSR_PRESEASON_INVITES;
    else process.env.GSR_PRESEASON_INVITES = saved.invites;
  });

  it("says the season is not set up, in English and Portuguese, and logs the vintage and slug", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const en = await submitEntry({ error: null }, form("en"));
    const pt = await submitEntry({ error: null }, form("pt", "best-aerial"));

    expect(en).toEqual({ error: NOT_SET_UP });
    expect(pt).toEqual({ error: NOT_SET_UP_PT });
    expect(en.error).not.toBe(INVITE_GATE);
    expect(error).toHaveBeenCalledTimes(2);
    expect(String(error.mock.calls[0]?.[0])).toContain("vintage=2026");
    expect(String(error.mock.calls[0]?.[0])).toContain("slug=best-tube");
    expect(String(error.mock.calls[0]?.[0])).toContain("reason=missing-season");
    expect(String(error.mock.calls[1]?.[0])).toContain("vintage=2026");
    expect(String(error.mock.calls[1]?.[0])).toContain("slug=best-aerial");
    error.mockRestore();
  });

  it("uses the same setup error when the vintage exists but the chosen event has no Theme row", async () => {
    db.season.mockResolvedValue({
      id: "season-2026",
      vintage: 2026,
      themes: [{ id: "theme-pool", slug: "wave-pool" }],
    });
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const result = await submitEntry({ error: null }, form("en", "best-tube"));

    expect(result).toEqual({ error: NOT_SET_UP });
    expect(String(error.mock.calls[0]?.[0])).toContain("vintage=2026");
    expect(String(error.mock.calls[0]?.[0])).toContain("slug=best-tube");
    expect(String(error.mock.calls[0]?.[0])).toContain("reason=missing-theme");
    error.mockRestore();
  });

  it("still asks for an event when the slug is not a season title", async () => {
    db.season.mockResolvedValue({
      id: "season-2026",
      vintage: 2026,
      themes: [{ id: "theme-tube", slug: "best-tube" }],
    });
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const en = await submitEntry({ error: null }, form("en", "not-a-title"));
    const pt = await submitEntry({ error: null }, form("pt", "not-a-title"));

    expect(en).toEqual({ error: "Choose an event from the season." });
    expect(pt).toEqual({ error: "Escolha um evento da temporada." });
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("keeps the invite-gate message when preseason is closed for this email", async () => {
    process.env.GSR_PRESEASON_ENABLED = "true";
    process.env.GSR_PRESEASON_INVITES = "kai@gsr.surf";
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const en = await submitEntry({ error: null }, form("en"));
    const pt = await submitEntry({ error: null }, form("pt"));

    expect(en).toEqual({ error: INVITE_GATE });
    expect(pt).toEqual({ error: INVITE_GATE_PT });
    expect(db.season).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("names the current vintage in the log when Season One has no row", async () => {
    vi.setSystemTime(new Date("2027-02-02T15:00:00.000Z"));
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const result = await submitEntry({ error: null }, form("en"));

    expect(result).toEqual({ error: NOT_SET_UP });
    expect(String(error.mock.calls[0]?.[0])).toContain("vintage=2027");
    expect(String(error.mock.calls[0]?.[0])).toContain("slug=best-tube");
    expect(String(error.mock.calls[0]?.[0])).toContain("reason=missing-season");
    error.mockRestore();
  });
});
