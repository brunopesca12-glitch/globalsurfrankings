import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// Kai 09/12: the invite form on /admin/judge put the token in the redirect URL and on the page.
// Invites now live only on /admin/colleges, which returns the link only to the admin who clicked.
vi.mock("@/lib/auth", () => ({ auth: async () => ({ user: { id: "admin-1", role: "ADMIN", amr: "passkey" } }) }));
vi.mock("@/lib/locale", () => ({ getLocale: async () => "en" }));
vi.mock("@/lib/sign-in-redirect", () => ({ redirectToSignIn: async () => undefined }));
vi.mock("@/lib/desk", () => ({ getDeskOverview: async () => ({ people: [], waiting: 0, runs: [] }) }));
vi.mock("next/link", () => ({ default: "a" }));

import { renderToStaticMarkup } from "react-dom/server";
import DeskPage from "@/app/admin/judge/page";

describe("/admin/judge no longer generates invites", () => {
  it("renders a link to /admin/colleges and no invite form or token", async () => {
    const html = renderToStaticMarkup(
      (await DeskPage({ searchParams: Promise.resolve({ invite: "LEAKEDTOKEN-xyz" } as never) })) as React.ReactElement,
    );
    expect(html).toContain('href="/admin/colleges"');
    expect(html).not.toContain("Create invite");
    expect(html).not.toContain("Invite link:");
    expect(html).not.toContain("LEAKEDTOKEN");
  });

  it("the source has no createInvite import or ?invite= redirect target", () => {
    const src = readFileSync("app/admin/judge/page.tsx", "utf8");
    expect(src).not.toContain("createInvite");
    expect(src).not.toContain("query.invite");
  });
});
