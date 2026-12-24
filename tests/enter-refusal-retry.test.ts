/** @vitest-environment jsdom */
import { createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OCEAN_NOT_IN_POOL_RIDE } from "@/lib/modality";

const DATE_REFUSAL = "This video is dated outside the accepted window (1 December 2026 to 31 December 2026).";
const COMBINED = `${DATE_REFUSAL}\n${OCEAN_NOT_IN_POOL_RIDE.en}`;

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { href, ...props }, children),
}));
vi.mock("@/app/actions/auth", () => ({
  login: async () => ({ error: null }),
  register: async () => ({ error: null }),
}));
vi.mock("@/app/actions/password", () => ({
  requestPasswordReset: async () => ({ error: null, notice: null }),
  resetPassword: async () => ({ error: null, notice: null }),
}));
vi.mock("@/app/actions/profile", () => ({
  completeAthleteProfile: async () => ({ error: null }),
  updateProfile: async () => ({ error: null }),
}));
vi.mock("@/app/actions/entry", () => ({
  submitEntry: async () => ({ error: COMBINED }),
}));

import { EntryForm } from "@/components/Forms";

describe("a refused enter form can take another file on the same page", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    host.remove();
  });

  it("shows both refusal reasons and a control to pick another file without leaving /enter", async () => {
    await act(async () => {
      root.render(
        createElement(EntryForm, {
          locale: "en",
          themes: [{ slug: "pool-frontside-lines", name: "Pool Frontside Lines", poolOnly: true, oceanOnly: false }],
          usedSlugs: [],
          poolChoiceLabel: "Wave pool",
        }),
      );
    });

    const spot = host.querySelector('[data-testid="entry-spot"]') as HTMLInputElement;
    const declaration = host.querySelector("#entry-declaration") as HTMLInputElement;
    const form = host.querySelector("form") as HTMLFormElement;
    await act(async () => {
      spot.value = "Wavegarden";
      spot.dispatchEvent(new Event("input", { bubbles: true }));
      declaration.click();
    });
    await act(async () => {
      form.requestSubmit();
    });
    await act(async () => {
      await Promise.resolve();
    });

    const alerts = [...host.querySelectorAll('[role="alert"]')].map((node) => node.textContent);
    expect(alerts).toEqual([DATE_REFUSAL, OCEAN_NOT_IN_POOL_RIDE.en]);

    const retry = host.querySelector('[data-testid="resubmit-another-video"]') as HTMLButtonElement;
    expect(retry).toBeTruthy();
    expect(retry.textContent).toBe("Resubmit with another video");
    expect(host.querySelector('input[name="video"]')).toBeTruthy();
    expect(host.textContent).toContain("Enter wave");

    await act(async () => {
      retry.click();
    });

    expect(host.querySelector('[role="alert"]')).toBeNull();
    expect(host.querySelector('[data-testid="resubmit-another-video"]')).toBeNull();
    const file = host.querySelector('input[name="video"]') as HTMLInputElement;
    expect(file).toBeTruthy();
    expect(file.value).toBe("");
    expect(host.querySelector('button[type="submit"]')?.textContent).toContain("Enter wave");
  });
});
