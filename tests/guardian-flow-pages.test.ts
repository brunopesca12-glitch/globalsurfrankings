import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/i18n";
import { TERMS_VERSION } from "@/lib/legal";

const state = vi.hoisted(() => ({
  license: "invalid" as "invalid" | "revoked" | "current" | "renew",
  acceptOpen: false,
  pathname: "/guardian/manage",
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

vi.mock("next/headers", () => ({
  headers: async () => ({
    get: (name: string) => (name === "x-gsr-pathname" ? state.pathname : null),
  }),
  cookies: async () => ({ get: () => undefined, set: () => undefined }),
}));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

vi.mock("@/app/actions/guardian", () => ({
  guardianManageLicense: async () => state.license,
  guardianAcceptLinkOpen: async () => state.acceptOpen,
  deleteByGuardianManage: async () => undefined,
  renewGuardianVideoLicense: async () => undefined,
  revokeGuardianConsent: async () => undefined,
  acceptGuardianConsent: async () => undefined,
}));

import GuardianAcceptPage from "@/app/guardian/accept/page";
import GuardianManagePage from "@/app/guardian/manage/page";

async function markup(node: Promise<ReactNode>): Promise<string> {
  return renderToStaticMarkup(await node);
}

describe("guardian manage and accept pages", () => {
  beforeEach(() => {
    state.license = "invalid";
    state.acceptOpen = false;
    state.pathname = "/guardian/manage";
  });

  it("shows an invalid-link error and no actions for a bad manage token, in English and Portuguese", async () => {
    const english = await markup(GuardianManagePage({ searchParams: Promise.resolve({ token: "missing" }) }));
    expect(english).toContain(copy("en").guardianManageInvalid);
    expect(english).not.toContain(copy("en").guardianRevoked);
    expect(english).not.toContain(copy("en").revokeConsent);
    expect(english).not.toContain(copy("en").deleteAccount);
    expect(english).not.toContain(copy("en").renewLicense);

    state.pathname = "/pt/guardian/manage";
    const portuguese = await markup(GuardianManagePage({ searchParams: Promise.resolve({ token: "gone" }) }));
    expect(portuguese).toContain(copy("pt").guardianManageInvalid);
    expect(portuguese).not.toContain(copy("pt").guardianRevoked);
    expect(portuguese).not.toContain(copy("pt").revokeConsent);
    expect(portuguese).not.toContain(copy("pt").deleteAccount);
  });

  it("shows the invalid-link error for an empty token even when a revocation was requested", async () => {
    state.license = "revoked";
    const page = await markup(GuardianManagePage({ searchParams: Promise.resolve({ done: "revoked" }) }));
    expect(page).toContain(copy("en").guardianManageInvalid);
    expect(page).not.toContain(copy("en").guardianRevoked);
    expect(page).not.toContain(copy("en").revokeConsent);
  });

  it("shows Consent revoked and the actions only for a real revocation", async () => {
    state.license = "revoked";
    const page = await markup(GuardianManagePage({ searchParams: Promise.resolve({ token: "live" }) }));
    expect(page).toContain(copy("en").guardianRevoked);
    expect(page).toContain(copy("en").revokeConsent);
    expect(page).toContain(copy("en").deleteAccount);
    expect(page).not.toContain(copy("en").guardianManageInvalid);
  });

  it("shows the used or expired message instead of the accept form", async () => {
    state.pathname = "/guardian/accept";
    state.acceptOpen = false;
    const closed = await markup(GuardianAcceptPage({ searchParams: Promise.resolve({ token: "used" }) }));
    expect(closed).toContain(copy("en").guardianInvalidLink);
    expect(closed).not.toContain('name="guardianName"');
    expect(closed).not.toContain('name="terms"');
    expect(closed).not.toContain("<button");

    state.pathname = "/pt/guardian/accept";
    const portuguese = await markup(GuardianAcceptPage({ searchParams: Promise.resolve({ token: "expired" }) }));
    expect(portuguese).toContain(copy("pt").guardianInvalidLink);
    expect(portuguese).not.toContain('name="guardianName"');
  });

  it("labels the terms version on an open accept form without changing the legal sentence", async () => {
    state.pathname = "/guardian/accept";
    state.acceptOpen = true;
    const english = await markup(GuardianAcceptPage({ searchParams: Promise.resolve({ token: "open" }) }));
    expect(english).toContain(copy("en").guardianAcceptBody);
    expect(english).toContain(`${copy("en").termsVersionLabel} ${TERMS_VERSION}`);
    expect(english).toContain('name="guardianName"');
    expect(english).not.toContain(`once. ${TERMS_VERSION}`);

    state.pathname = "/pt/guardian/accept";
    const portuguese = await markup(GuardianAcceptPage({ searchParams: Promise.resolve({ token: "open" }) }));
    expect(portuguese).toContain(copy("pt").guardianAcceptBody);
    expect(portuguese).toContain(`${copy("pt").termsVersionLabel} ${TERMS_VERSION}`);
    expect(copy("en").termsVersionLabel).toBe("Terms version");
    expect(copy("pt").termsVersionLabel).toBe("Versão dos termos");
  });
});
