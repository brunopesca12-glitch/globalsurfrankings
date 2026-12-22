import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

import GuardianLayout from "@/app/guardian/layout";
import PtGuardianLayout from "@/app/pt/guardian/layout";

async function rendered(layout: typeof GuardianLayout) {
  try {
    void createElement;
    await layout();
    return "served";
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") return "missing";
    throw error;
  }
}

describe("guardian routes are closed", () => {
  it("does not serve /guardian or /pt/guardian", async () => {
    expect(await rendered(GuardianLayout)).toBe("missing");
    expect(await rendered(PtGuardianLayout)).toBe("missing");
  });
});
