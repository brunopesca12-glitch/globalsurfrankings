import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ auth: async () => null }));

vi.mock("next/navigation", async () => {
  const actual = await vi.importActual<typeof import("next/navigation")>("next/navigation");
  return {
    ...actual,
    redirect: () => {
      throw new Error("REDIRECT");
    },
  };
});

vi.mock("next/headers", () => ({
  headers: async () => ({
    get: (name: string) => (name === "x-gsr-locale" ? "pt" : null),
  }),
  cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => undefined }),
}));

import EnLayout from "@/app/guardian/layout";
import PtLayout from "@/app/pt/guardian/layout";
import PtAccept from "@/app/pt/guardian/accept/page";
import PtDelete from "@/app/pt/guardian/delete/page";
import PtManage from "@/app/pt/guardian/manage/page";
import PtWaiting from "@/app/pt/guardian/page";

const previous = process.env.GSR_MIN_AGE;

afterEach(() => {
  if (previous === undefined) delete process.env.GSR_MIN_AGE;
  else process.env.GSR_MIN_AGE = previous;
});

function isNotFound(error: unknown): boolean {
  const digest = error instanceof Error ? String((error as { digest?: string }).digest ?? error.message) : "";
  return digest.includes("404");
}

async function expectNotFound(run: () => void) {
  try {
    run();
  } catch (error) {
    expect(isNotFound(error)).toBe(true);
    return;
  }
  throw new Error("expected notFound()");
}

describe("Portuguese guardian routes use the same age floor as English", () => {
  it("returns 404 for /pt/guardian, accept, delete, and manage when the floor is 18", async () => {
    process.env.GSR_MIN_AGE = "18";
    for (const name of ["waiting", "accept", "delete", "manage"]) {
      expectNotFound(() => PtLayout({ children: name }));
      expectNotFound(() => EnLayout({ children: name }));
    }
  });

  it("opens those four pages when the floor is 13", async () => {
    process.env.GSR_MIN_AGE = "13";
    const accept = await PtLayout({ children: await PtAccept({ searchParams: Promise.resolve({}) }) });
    const deleted = await PtLayout({ children: await PtDelete({ searchParams: Promise.resolve({}) }) });
    const manage = await PtLayout({ children: await PtManage({ searchParams: Promise.resolve({}) }) });
    expect(renderToStaticMarkup(accept)).toContain("Aceitar esta conta");
    expect(renderToStaticMarkup(deleted)).toContain("Apagar esta conta");
    expect(renderToStaticMarkup(manage)).toContain("Consentimento");
    expect(await PtLayout({ children: "waiting" })).toBe("waiting");
    await expect(PtWaiting({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT");
  });
});
