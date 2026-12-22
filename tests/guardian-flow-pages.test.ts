import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

import GuardianAcceptPage from "@/app/guardian/accept/page";
import GuardianDeletePage from "@/app/guardian/delete/page";
import GuardianManagePage from "@/app/guardian/manage/page";

describe("guardian pages are closed", () => {
  it("does not serve the old accept, delete, or manage forms", () => {
    expect(() => GuardianAcceptPage()).toThrow("NOT_FOUND");
    expect(() => GuardianDeletePage()).toThrow("NOT_FOUND");
    expect(() => GuardianManagePage()).toThrow("NOT_FOUND");
  });
});
