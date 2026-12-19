/** @vitest-environment jsdom */
import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { placeErrorMessage, SAVE_STILL_MS, SAVE_TIMEOUT_MS, SEALED_NAV_FALLBACK_MS } from "@/lib/place-confirm";

const place = vi.hoisted(() => ({
  impl: async (): Promise<{ status: string; href?: string; code?: string }> => ({ status: "idle" }),
  calls: 0,
  release: null as null | (() => void),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { href, ...props }, children),
}));
vi.mock("@/app/actions/ballot", () => ({
  placeWaveState: async () => {
    place.calls += 1;
    return place.impl();
  },
}));
vi.mock("@/app/actions/desktop", () => ({
  skipConflict: async () => undefined,
  undoDesktop: async () => undefined,
}));

import { JudgeQueue } from "@/components/desktop/JudgeQueue";

function emptyDesk(watched: boolean) {
  return createElement(JudgeQueue, {
    locale: "en",
    mode: "list",
    ballotId: "b1",
    incomingSrc: "/judge/media/b1/drawn",
    tiles: [],
    initialWatched: watched,
  });
}

describe("empty-list Place as #1", () => {
  let host: HTMLDivElement;
  let root: Root;
  const assign = vi.fn();
  const replace = vi.fn();

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    vi.useRealTimers();
    place.calls = 0;
    place.impl = async () => ({ status: "idle" });
    assign.mockReset();
    replace.mockReset();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { assign, replace, href: "http://localhost/judge" },
    });
    HTMLMediaElement.prototype.play = () => Promise.resolve();
    HTMLMediaElement.prototype.pause = () => undefined;
  });

  afterEach(() => {
    act(() => {
      place.release?.();
      place.release = null;
      root.unmount();
    });
    host.remove();
    vi.useRealTimers();
  });

  async function render(watched: boolean) {
    await act(async () => {
      root.render(emptyDesk(watched));
    });
  }

  function button(id: string) {
    return host.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);
  }

  async function settle() {
    for (let i = 0; i < 12; i += 1) {
      await act(async () => {
        await Promise.resolve();
      });
    }
  }

  it("keeps Place as #1 and the empty-list card blocked until the wave is watched through", async () => {
    await render(false);
    expect(button("place-first")?.disabled).toBe(true);
    expect(button("place-first-card")?.disabled).toBe(true);
    expect(button("place-first-card")?.textContent).toBe("#1 — Your list is empty. This wave becomes #1.");
    expect(host.innerHTML).not.toMatch(/draggable|ondrag/i);
    await act(async () => {
      button("place-first")?.click();
      button("place-first-card")?.click();
    });
    expect(place.calls).toBe(0);
  });

  it("shows Saving… then confirms Placed #1 with Undo after a successful place", async () => {
    let finish: (value: { status: "sealed"; href: string }) => void = () => undefined;
    place.impl = () =>
      new Promise((resolve) => {
        finish = resolve;
      });
    await render(true);
    await act(async () => {
      button("place-first")?.click();
    });
    expect(button("place-first")?.disabled).toBe(true);
    expect(button("place-first-card")?.disabled).toBe(true);
    expect(button("place-first")?.textContent).toBe("Saving…");
    await act(async () => {
      finish({ status: "sealed", href: "/judge?placed=1&undo=b1" });
    });
    expect(assign).toHaveBeenCalledWith("/judge?placed=1&undo=b1");
    await act(async () => root.unmount());
    root = createRoot(host);
    await act(async () => {
      root.render(
        createElement(JudgeQueue, {
          locale: "en",
          mode: "list",
          ballotId: "b2",
          incomingSrc: "/in",
          tiles: [{ rank: 1, entryId: "e1", src: "/e1" }],
          justPlaced: 1,
          undoId: "b1",
        }),
      );
    });
    expect(host.textContent).toContain("Placed 1st");
    expect(host.textContent).toContain("Undo");
  });

  it("lets the empty-list card place the wave the same way as Place as #1", async () => {
    place.impl = async () => ({ status: "sealed", href: "/judge?placed=1&undo=b1" });
    await render(true);
    await act(async () => {
      button("place-first-card")?.click();
    });
    expect(place.calls).toBe(1);
    expect(assign).toHaveBeenCalledWith("/judge?placed=1&undo=b1");
  });

  it("shows Still saving… at 8 s and Could not confirm the save with Check again at 20 s", async () => {
    vi.useFakeTimers();
    place.impl = () =>
      new Promise((resolve) => {
        place.release = () => resolve({ status: "error", code: "timeout" });
      });
    await render(true);
    await act(async () => {
      button("place-first")?.click();
    });
    expect(button("place-first")?.textContent).toBe("Saving…");
    await act(async () => {
      vi.advanceTimersByTime(SAVE_STILL_MS);
    });
    expect(host.textContent).toContain("Still saving…");
    await act(async () => {
      vi.advanceTimersByTime(SAVE_TIMEOUT_MS - SAVE_STILL_MS);
    });
    expect(host.textContent).toContain("Could not confirm the save");
    expect(button("place-first-check")?.textContent).toBe("Check again");
    expect(button("place-first")?.disabled).toBe(true);
    await act(async () => {
      button("place-first-check")?.click();
    });
    expect(assign).toHaveBeenCalledWith("/judge?recheck=b1&place=1");
    expect(place.calls).toBe(1);
  });

  it("shows Could not confirm the save after a network error, and Check again does not place twice", async () => {
    place.impl = async () => {
      throw new Error("offline");
    };
    await render(true);
    await act(async () => {
      button("place-first")?.click();
    });
    await settle();
    expect(host.textContent).toContain("Could not confirm the save");
    expect(button("place-first-check")).not.toBeNull();
    await act(async () => {
      button("place-first-check")?.click();
    });
    expect(assign).toHaveBeenCalledWith("/judge?recheck=b1&place=1");
    expect(place.calls).toBe(1);
  });

  it("renders a server error with placeErrorMessage", async () => {
    place.impl = async () => ({ status: "error", code: "notSaved" });
    await render(true);
    await act(async () => {
      button("place-first")?.click();
    });
    await settle();
    expect(host.textContent).toContain(placeErrorMessage("notSaved", "en"));
    expect(button("place-first-check")).toBeNull();
  });

  it("forces window.location.replace if a seal does not leave the page within 3 s", async () => {
    place.impl = async () => ({ status: "sealed", href: "/judge?placed=1&undo=b1" });
    await render(true);
    await act(async () => {
      button("place-first")?.click();
    });
    await settle();
    expect(assign).toHaveBeenCalledWith("/judge?placed=1&undo=b1");
    expect(replace).not.toHaveBeenCalled();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, SEALED_NAV_FALLBACK_MS + 50));
    });
    expect(replace).toHaveBeenCalledWith("/judge?placed=1&undo=b1");
  });

  it("checks a recorded seal on /judge without writing a second placement", () => {
    const page = readFileSync("app/judge/page.tsx", "utf8");
    expect(page).toContain("sealedAtPlace(user.id, recheckId, recheckPlace)");
    expect(page).toContain("query.recheck");
    const recheck = page.slice(page.indexOf("const recheckId"), page.indexOf("const placed"));
    expect(recheck).not.toMatch(/\.(update|create|delete|upsert)/);
  });
});
