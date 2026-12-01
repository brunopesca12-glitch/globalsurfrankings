import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

import GuardianLayout from "@/app/guardian/layout";
import PtGuardianLayout from "@/app/pt/guardian/layout";

const previous = process.env.GSR_MIN_AGE;

afterEach(() => {
  if (previous === undefined) delete process.env.GSR_MIN_AGE;
  else process.env.GSR_MIN_AGE = previous;
});

async function rendered(layout: typeof GuardianLayout) {
  try {
    const node = await layout({ children: createElement("p", null, "guardian") });
    return node;
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") return "missing";
    throw error;
  }
}

describe("guardian routes follow the age floor", () => {
  it("serves /guardian and /pt/guardian at 13, at 0, and when the floor is empty, and hides them at 18", async () => {
    for (const value of ["13", "0", ""]) {
      process.env.GSR_MIN_AGE = value;
      expect(await rendered(GuardianLayout)).not.toBe("missing");
      expect(await rendered(PtGuardianLayout)).not.toBe("missing");
    }
    delete process.env.GSR_MIN_AGE;
    expect(await rendered(GuardianLayout)).not.toBe("missing");
    process.env.GSR_MIN_AGE = "18";
    expect(await rendered(GuardianLayout)).toBe("missing");
    expect(await rendered(PtGuardianLayout)).toBe("missing");
    process.env.GSR_MIN_AGE = "nope";
    expect(await rendered(GuardianLayout)).toBe("missing");
  });
});
