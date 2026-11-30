import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../next.config";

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

import EnWaiting, { generateMetadata as enWaitingMeta } from "@/app/guardian/page";
import EnAccept, { generateMetadata as enAcceptMeta } from "@/app/guardian/accept/page";
import EnDelete, { generateMetadata as enDeleteMeta } from "@/app/guardian/delete/page";
import EnManage, { generateMetadata as enManageMeta } from "@/app/guardian/manage/page";
import PtWaiting, { generateMetadata as ptWaitingMeta } from "@/app/pt/guardian/page";
import PtAccept, { generateMetadata as ptAcceptMeta } from "@/app/pt/guardian/accept/page";
import PtDelete, { generateMetadata as ptDeleteMeta } from "@/app/pt/guardian/delete/page";
import PtManage, { generateMetadata as ptManageMeta } from "@/app/pt/guardian/manage/page";

const previous = process.env.GSR_MIN_AGE;
const empty = { searchParams: Promise.resolve({}) };

const routes = [
  { path: "/guardian", page: EnWaiting, meta: enWaitingMeta, openTitle: "Waiting for your guardian", closedTitle: "Off the board" },
  { path: "/guardian/accept", page: EnAccept, meta: enAcceptMeta, openTitle: "Guardian acceptance", closedTitle: "Off the board" },
  { path: "/guardian/delete", page: EnDelete, meta: enDeleteMeta, openTitle: "Delete a minor's account", closedTitle: "Off the board" },
  { path: "/guardian/manage", page: EnManage, meta: enManageMeta, openTitle: "Guardian", closedTitle: "Off the board" },
  { path: "/pt/guardian", page: PtWaiting, meta: ptWaitingMeta, openTitle: "À espera do responsável", closedTitle: "Fora do quadro" },
  { path: "/pt/guardian/accept", page: PtAccept, meta: ptAcceptMeta, openTitle: "Aceite do responsável", closedTitle: "Fora do quadro" },
  { path: "/pt/guardian/delete", page: PtDelete, meta: ptDeleteMeta, openTitle: "Apagar a conta de um menor", closedTitle: "Fora do quadro" },
  { path: "/pt/guardian/manage", page: PtManage, meta: ptManageMeta, openTitle: "Responsável", closedTitle: "Fora do quadro" },
] as const;

const MINOR_TITLES = [
  "Waiting for your guardian",
  "Guardian acceptance",
  "Delete a minor's account",
  "À espera do responsável",
  "Aceite do responsável",
  "Apagar a conta de um menor",
  "Responsável",
];

afterEach(() => {
  if (previous === undefined) delete process.env.GSR_MIN_AGE;
  else process.env.GSR_MIN_AGE = previous;
});

function isNotFound(error: unknown): boolean {
  const digest = error instanceof Error ? String((error as { digest?: string }).digest ?? error.message) : "";
  return digest.includes("404");
}

async function expectNotFound(run: () => Promise<unknown> | unknown) {
  try {
    await run();
  } catch (error) {
    expect(isNotFound(error), error instanceof Error ? error.message : String(error)).toBe(true);
    return;
  }
  throw new Error("expected notFound()");
}

describe("guardian routes follow the age floor", () => {
  it("returns 404, a 404 title, and X-Robots-Tag for all eight routes when the floor is 18", async () => {
    process.env.GSR_MIN_AGE = "18";
    if (!nextConfig.headers) throw new Error("next.config has no headers()");
    const headers = await nextConfig.headers();
    for (const source of ["/guardian/:path*", "/pt/guardian/:path*"]) {
      const rule = headers.find((item) => item.source === source);
      expect(rule?.headers).toEqual(expect.arrayContaining([{ key: "X-Robots-Tag", value: "noindex, nofollow" }]));
    }
    for (const route of routes) {
      await expectNotFound(() => route.page(empty));
      const meta = await route.meta();
      expect(meta.title, route.path).toBe(route.closedTitle);
      for (const title of MINOR_TITLES) expect(String(meta.title), route.path).not.toBe(title);
    }
  });

  it("opens the eight routes when the floor is 13", async () => {
    process.env.GSR_MIN_AGE = "13";
    for (const route of routes) {
      const meta = await route.meta();
      expect(meta.title, route.path).toBe(route.openTitle);
    }
    const accept = renderToStaticMarkup(await PtAccept(empty));
    const deleted = renderToStaticMarkup(await PtDelete(empty));
    const manage = renderToStaticMarkup(await PtManage(empty));
    expect(accept).toContain("Aceitar esta conta");
    expect(deleted).toContain("Apagar esta conta");
    expect(manage).toContain("Consentimento");
    expect(renderToStaticMarkup(await EnAccept(empty))).toContain("Aceitar esta conta");
    await expect(PtWaiting(empty)).rejects.toThrow("REDIRECT");
    await expect(EnWaiting(empty)).rejects.toThrow("REDIRECT");
  });
});
