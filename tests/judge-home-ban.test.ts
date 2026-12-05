import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
const daysAhead = (n: number) => new Date(Date.now() + n * DAY);

const bag = vi.hoisted(() => ({
  locale: "en" as "en" | "pt",
  user: null as Record<string, unknown> | null,
  contextCalls: 0,
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => children ?? href,
}));
vi.mock("@/lib/auth", () => ({ auth: async () => ({ user: { id: "u1", role: "ATHLETE" } }) }));
vi.mock("@/lib/locale", () => ({ getLocale: async () => bag.locale }));
vi.mock("@/lib/db", () => ({ prisma: { user: { findUnique: async () => bag.user } } }));
vi.mock("@/lib/judge-context", () => ({
  loadJudgeContext: async () => {
    bag.contextCalls += 1;
    return { chamberAthleteIds: new Set<string>(), enteredAthleteIds: new Set<string>() };
  },
}));

import JudgeHomePage from "@/app/judge/page";

function account(over: Record<string, unknown>) {
  return {
    id: "u1",
    role: "ATHLETE",
    seats: [],
    athlete: { id: "a1" },
    collegeOverride: null,
    suspendedAt: null,
    bannedAt: null,
    bannedUntil: null,
    ...over,
  };
}

async function outcome(): Promise<string> {
  try {
    const page = await JudgeHomePage();
    return renderToStaticMarkup(page as never);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT:")) return error.message;
    throw error;
  }
}

describe("/judge treats an expired ban as not banned", () => {
  beforeEach(() => {
    bag.locale = "en";
    bag.contextCalls = 0;
    bag.user = account({});
  });

  it("shows the end date, not 'closed', while the ban is active (now < bannedUntil)", async () => {
    bag.user = account({ bannedAt: daysAgo(10), bannedUntil: daysAhead(355) });
    const html = await outcome();
    expect(html).toContain("This account is banned until");
    expect(html).toContain("UTC−03");
    expect(html).not.toMatch(/closed/i);
    expect(bag.contextCalls).toBe(0);
  });

  it("shows the PT end date while the ban is active", async () => {
    bag.locale = "pt";
    bag.user = account({ bannedAt: daysAgo(10), bannedUntil: daysAhead(355) });
    const html = await outcome();
    expect(html).toContain("Esta conta está banida até");
    expect(html).toContain("(UTC−03)");
    expect(html).not.toMatch(/encerrada/i);
  });

  it("does not show a ban after bannedUntil (now > bannedUntil): it goes on to the judging redirect", async () => {
    bag.user = account({ bannedAt: daysAgo(400), bannedUntil: daysAgo(35) });
    const result = await outcome();
    expect(bag.contextCalls).toBe(1);
    expect(result).toBe("REDIRECT:/judge/ballot");
  });

  it("does not show a ban for a legacy row (bannedUntil null) older than one year", async () => {
    bag.user = account({ bannedAt: daysAgo(400), bannedUntil: null });
    const result = await outcome();
    expect(bag.contextCalls).toBe(1);
    expect(result).not.toContain("banned until");
  });

  it("still shows the suspension page after the ban has expired", async () => {
    bag.user = account({ bannedAt: daysAgo(400), bannedUntil: daysAgo(35), suspendedAt: daysAgo(1) });
    const html = await outcome();
    expect(html).toContain(">This account is suspended.<");
  });
});
