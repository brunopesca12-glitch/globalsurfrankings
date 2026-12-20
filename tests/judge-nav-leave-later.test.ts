/** @vitest-environment jsdom */
import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pathState = vi.hoisted(() => ({ path: "/judge/confirm" }));

vi.mock("next/navigation", () => ({
  usePathname: () => pathState.path,
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { href, ...props }, children),
}));

vi.mock("@/app/actions/ballot", () => ({
  placeWaveState: async () => ({ status: "idle" }),
}));
vi.mock("@/app/actions/desktop", () => ({
  skipConflict: async () => undefined,
  undoDesktop: async () => undefined,
  finishPractice: async () => undefined,
}));

import { RouteChrome } from "@/components/RouteChrome";
import { JudgeQueue, type QueueTile } from "@/components/desktop/JudgeQueue";
import { PairwiseStage } from "@/components/desktop/PairwiseStage";
import { PracticeDesk } from "@/components/desktop/PracticeDesk";
import { leaveForLaterHref, leaveForLaterLabel, savedJudgmentsLine } from "@/lib/desktop-ux";
import { headerOpenBallotWhere } from "@/lib/header-judge-count";
import { DEFAULT_VERDICT_QUORUM } from "@/lib/receipt";
import { mainChromeClass, routeChrome } from "@/lib/route-chrome";

const src = (path: string) => readFileSync(path, "utf8");

const tiles: QueueTile[] = Array.from({ length: 3 }, (_, index) => ({
  rank: index + 1,
  entryId: `e${index + 1}`,
  src: `/judge/media/stack/e${index + 1}`,
}));

function chromeTree() {
  return createElement(RouteChrome, {
    header: createElement("header", { "data-testid": "site-header" }, createElement("a", { href: "/" }, "Home")),
    footer: createElement("footer", { "data-testid": "site-footer" }, "Footer"),
    children: createElement("p", { "data-testid": "page-body" }, pathState.path),
  });
}

describe("route chrome follows the live path", () => {
  it("never omits Header in RootLayout from the request pathname", () => {
    const layout = src("app/layout.tsx");
    expect(layout).toContain("<RouteChrome");
    expect(layout).toContain("header={<Header />}");
    expect(layout).toContain("footer={<Footer />}");
    expect(layout).not.toMatch(/focus \? null/);
    expect(layout).not.toContain("x-gsr-pathname");
    expect(layout).not.toContain("gsr-judge-home");
  });

  it("treats /pt twins as the same chrome as the English path", () => {
    expect(routeChrome("/pt/judge/confirm")).toEqual(routeChrome("/judge/confirm"));
    expect(routeChrome("/pt/practice").focus).toBe(true);
    expect(routeChrome("/pt/judge").judgeHome).toBe(true);
    expect(routeChrome("/ranking").focus).toBe(false);
    expect(routeChrome("/athlete/ada-lane").athleteCard).toBe(true);
    expect(mainChromeClass(routeChrome("/ranking"))).toBe("pb-16 md:pb-0");
    expect(mainChromeClass(routeChrome("/athlete/ada-lane"))).toBe("");
  });
});

describe("client-side navigation keeps Header clickable", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    pathState.path = "/judge/confirm";
    host = document.createElement("div");
    document.body.appendChild(host);
    document.body.className = "";
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
    document.body.className = "";
    delete document.body.dataset.athleteCard;
    delete document.body.dataset.judgeHome;
    delete document.body.dataset.focusRoute;
  });

  async function renderAt(path: string) {
    pathState.path = path;
    await act(async () => {
      root.render(chromeTree());
    });
  }

  it("shows Header on /ranking and / after leaving /judge/confirm without remounting the layout", async () => {
    await renderAt("/judge/confirm");
    expect(host.querySelector("[data-testid=site-header]")).not.toBeNull();
    expect(host.querySelector("[data-testid=site-header] a")?.getAttribute("href")).toBe("/");
    expect(document.body.dataset.focusRoute).toBe("1");
    expect(host.querySelector("[data-testid=route-footer]")?.getAttribute("data-hidden")).toBe("1");
    expect(host.querySelector("[data-testid=site-footer]")).not.toBeNull();

    await renderAt("/ranking");
    expect(host.querySelector("[data-testid=site-header]")).not.toBeNull();
    expect(host.querySelector("[data-testid=site-header] a")).not.toBeNull();
    expect(host.querySelector("[data-testid=route-footer]")?.getAttribute("data-hidden")).toBe("0");
    expect(host.querySelector("[data-testid=site-footer]")).not.toBeNull();
    expect(document.body.dataset.focusRoute).toBe("0");
    expect(document.body.classList.contains("gsr-judge-home")).toBe(false);
    expect(host.querySelector("main")?.className).toBe("pb-16 md:pb-0");

    await renderAt("/");
    expect(host.querySelector("[data-testid=site-header] a")?.textContent).toBe("Home");
    expect(host.querySelector("[data-testid=route-footer]")?.getAttribute("data-hidden")).toBe("0");
    expect(host.querySelector("[data-testid=site-footer]")).not.toBeNull();
    expect(document.body.dataset.focusRoute).toBe("0");
  });

  it("shows Header on /ranking and / after leaving /practice, and clears stale body classes", async () => {
    await renderAt("/judge");
    expect(document.body.classList.contains("gsr-judge-home")).toBe(true);
    expect(document.body.dataset.judgeHome).toBe("1");

    await renderAt("/practice");
    expect(host.querySelector("[data-testid=site-header]")).not.toBeNull();
    expect(document.body.classList.contains("gsr-judge-home")).toBe(false);
    expect(document.body.dataset.judgeHome).toBe("0");
    expect(document.body.dataset.focusRoute).toBe("1");

    await renderAt("/ranking");
    expect(host.querySelector("[data-testid=site-header]")).not.toBeNull();
    expect(host.querySelector("[data-testid=route-footer]")?.getAttribute("data-hidden")).toBe("0");
    expect(host.querySelector("[data-testid=site-footer]")).not.toBeNull();
    expect(document.body.classList.contains("gsr-judge-home")).toBe(false);
    expect(document.body.dataset.focusRoute).toBe("0");

    await renderAt("/athlete/ada-lane");
    expect(document.body.dataset.athleteCard).toBe("1");
    expect(host.querySelector("[data-testid=route-footer]")?.getAttribute("data-hidden")).toBe("1");
    expect(host.querySelector("main")?.className).toBe("");

    await renderAt("/");
    expect(document.body.dataset.athleteCard).toBe("0");
    expect(host.querySelector("[data-testid=site-header]")).not.toBeNull();
    expect(host.querySelector("[data-testid=route-footer]")?.getAttribute("data-hidden")).toBe("0");
    expect(host.querySelector("[data-testid=site-footer]")).not.toBeNull();
    expect(host.querySelector("main")?.className).toBe("pb-16 md:pb-0");
  });
});

describe("leave for later without dropping the 3-judgment rule", () => {
  it("keeps DEFAULT_VERDICT_QUORUM at 3 and counts only OPEN ballots in the header", () => {
    expect(DEFAULT_VERDICT_QUORUM).toBe(3);
    expect(src("lib/receipt.ts")).toContain("DEFAULT_VERDICT_QUORUM = 3");
    const where = headerOpenBallotWhere("judge-1", new Date("2026-12-20T12:00:00.000Z"));
    expect(where.status).toBe("OPEN");
  });

  it("names Leave for later / Sair por enquanto and the remaining count after 1 of 3", () => {
    expect(leaveForLaterLabel("en")).toBe("Leave for later");
    expect(leaveForLaterLabel("pt")).toBe("Sair por enquanto");
    expect(leaveForLaterHref("en")).toBe("/");
    expect(leaveForLaterHref("pt")).toBe("/pt");
    expect(savedJudgmentsLine(1, "en")).toBe("1 of 3 saved · 2 left whenever you're ready");
    expect(savedJudgmentsLine(1, "pt")).toBe("1 de 3 salvos · 2 ficam para quando você quiser");
    for (const text of [leaveForLaterLabel("en"), leaveForLaterLabel("pt"), savedJudgmentsLine(1, "en"), savedJudgmentsLine(1, "pt")]) {
      expect(text.toLowerCase()).not.toMatch(/verificável|auditável|verifiable|auditable|can be checked/);
    }
  });

  it("puts Leave for later on /judge, the placed banner, confirm, and practice", () => {
    const desk = renderToStaticMarkup(
      createElement(JudgeQueue, {
        locale: "en",
        mode: "list",
        category: "Pool Ride · Men's Open",
        ballotId: "b2",
        incomingSrc: "/in",
        tiles,
        toward: 1,
        justPlaced: 2,
        undoId: "b1",
      }),
    );
    expect(desk).toContain('data-testid="leave-for-later"');
    expect(desk).toContain('data-testid="leave-for-later-placed"');
    expect(desk).toContain('href="/"');
    expect(desk).toContain("Leave for later");
    expect(desk).toContain("1 of 3 saved · 2 left whenever you");
    expect(desk).toContain("ready");
    expect(desk).toContain("1 of 3 for your next entry");
    expect(desk).not.toMatch(/beforeunload/);

    const deskPt = renderToStaticMarkup(
      createElement(JudgeQueue, {
        locale: "pt",
        mode: "list",
        ballotId: "b2",
        incomingSrc: "/in",
        tiles,
        toward: 1,
        justPlaced: 2,
      }),
    );
    expect(deskPt).toContain("Sair por enquanto");
    expect(deskPt).toContain('href="/pt"');
    expect(deskPt).toContain("1 de 3 salvos · 2 ficam para quando você quiser");

    const confirm = renderToStaticMarkup(
      createElement(PairwiseStage, {
        locale: "en",
        category: "POOL RIDE · MEN'S OPEN",
        ballotId: "b1",
        initialPlace: 2,
        incoming: { id: "new", src: "/drawn" },
        stack: tiles.map((tile) => ({ id: tile.entryId, src: tile.src })),
        backHref: "/judge",
        initialAnswers: { e1: "neighbor", e2: "incoming" },
      }),
    );
    expect(confirm).toContain("× Back to my list");
    expect(confirm).toContain('data-testid="leave-for-later"');
    expect(confirm).toContain("Leave for later");
    expect(confirm).toContain('href="/"');

    const practice = renderToStaticMarkup(
      createElement(PracticeDesk, {
        locale: "en",
        clips: [
          { id: "in", src: "/media/in" },
          { id: "a", src: "/media/a" },
          { id: "b", src: "/media/b" },
        ],
      }),
    );
    expect(practice).toContain("Leave for later");
    expect(practice).toContain('href="/"');
  });

  it("does not register a beforeunload trap on judging screens", () => {
    for (const file of [
      "components/desktop/JudgeQueue.tsx",
      "components/desktop/PairwiseStage.tsx",
      "components/desktop/PracticeDesk.tsx",
      "components/desktop/JudgeDesk.tsx",
      "app/judge/confirm/page.tsx",
      "app/judge/page.tsx",
      "app/layout.tsx",
    ]) {
      expect(src(file), file).not.toMatch(/beforeunload/);
    }
  });
});
