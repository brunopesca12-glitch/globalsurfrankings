import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { dataRequestMark } from "@/lib/privacy-clock";

const locale = vi.hoisted(() => ({ value: "en" }));
const account = vi.hoisted(() => ({
  suspendedAt: new Date("2027-02-01") as Date | null,
  bannedAt: null as Date | null,
  open: null as { defenseDueAt: Date | null; defenseAt: Date | null } | null,
  reason: "Suspended.",
}));

vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {},
}));

vi.mock("@/lib/auth", () => ({
  auth: async () => ({ user: { id: "surfer", role: "ATHLETE" } }),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    user: {
      findUnique: async () => ({
        suspendedAt: account.suspendedAt,
        bannedAt: account.bannedAt,
        suspensionReason: account.reason,
      }),
    },
    conductCase: { findFirst: async () => account.open },
  },
}));

vi.mock("next/headers", () => ({
  headers: async () => ({ get: (name: string) => (name === "x-gsr-locale" ? locale.value : null) }),
  cookies: async () => ({ get: () => undefined }),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

import DefensePage, { generateMetadata } from "@/app/account/defense/page";
import { EntryForm } from "@/components/Forms";
import { PrivacyRequestForm } from "@/components/PrivacyRequestForm";

describe("a suspended account with no defense case", () => {
  it("does not use the defense title", async () => {
    locale.value = "en";
    account.open = null;
    account.suspendedAt = new Date("2027-02-01");
    const html = renderToStaticMarkup(await DefensePage());
    expect(html).toContain(">This account is suspended<");
    expect(html).not.toContain(">Write a defense<");
    expect(html).toContain("There is no defense on this account.");
    expect((await generateMetadata()).title).toBe("This account is suspended");
    locale.value = "pt";
    const pt = renderToStaticMarkup(await DefensePage());
    expect(pt).toContain(">Esta conta está suspensa<");
    expect(pt).not.toContain(">Escreva uma defesa<");
    expect((await generateMetadata()).title).toBe("Esta conta está suspensa");
    account.reason = "This account is suspended. The account and its video are deleted within 15 days.";
    const takedown = renderToStaticMarkup(await DefensePage());
    expect(takedown).toContain("Esta conta está suspensa. A conta e o vídeo são apagados em 15 dias.");
    account.open = { defenseDueAt: null, defenseAt: null };
    const openPt = renderToStaticMarkup(await DefensePage());
    expect(openPt).toContain("Uma denúncia não é uma conclusão.");
    expect(openPt).toContain("Sua defesa");
    expect(openPt).toContain("Enviar defesa");
    expect((await generateMetadata()).title).toBe("Escreva uma defesa");
    expect(readFileSync("app/pt/account/defense/page.tsx", "utf8")).toContain("generateMetadata");
  });
});

describe("privacy request form", () => {
  it("follows the page locale and the account page has a Portuguese route", () => {
    const pt = renderToStaticMarkup(createElement(PrivacyRequestForm, { locale: "pt" }));
    expect(pt).toContain("Excluir minha conta");
    expect(pt).not.toContain("Delete my account");
    const en = renderToStaticMarkup(createElement(PrivacyRequestForm, { locale: "en" }));
    expect(en).toContain("Delete my account");
    expect(readFileSync("app/pt/account/page.tsx", "utf8")).toContain("AccountPage");
    const theme = { slug: "best-tube", name: "Best Tube", poolOnly: false, oceanOnly: false };
    const help = (bytes: number, locale: "en" | "pt") =>
      renderToStaticMarkup(
        createElement(EntryForm, {
          themes: [theme],
          pendingBallots: 0,
          usedSlugs: [],
          poolChoiceLabel: "Pool",
          locale,
          uploadBytes: bytes,
        }),
      );
    expect(help(64 * 1024 * 1024, "en")).toContain("Use an MP4, WebM, or MOV file, up to 64 MB.");
    expect(help(64 * 1024 * 1024, "pt")).toContain("Use um arquivo MP4, WebM ou MOV, de até 64 MB.");
    expect(help(32 * 1024 * 1024, "en")).toContain("Use an MP4, WebM, or MOV file, up to 32 MB.");
    expect(help(128 * 1024 * 1024, "pt")).toContain("Use um arquivo MP4, WebM ou MOV, de até 128 MB.");
    expect(readFileSync("components/Forms.tsx", "utf8")).not.toContain("maxUploadBytes(");
    expect(readFileSync("app/enter/page.tsx", "utf8")).toContain("uploadBytes={maxUploadBytes()}");
  });

  it("marks an open deletion after 15 days and any open request after 10 days", () => {
    const now = new Date("2027-03-20T12:00:00.000Z");
    expect(dataRequestMark({ kind: "DELETION", status: "OPEN", createdAt: new Date("2027-03-18T12:00:00.000Z") }, now)).toBe("open");
    expect(dataRequestMark({ kind: "ACCESS", status: "OPEN", createdAt: new Date("2027-03-08T12:00:00.000Z") }, now)).toBe("watch");
    expect(dataRequestMark({ kind: "DELETION", status: "OPEN", createdAt: new Date("2027-03-05T12:00:00.000Z") }, now)).toBe("overdue");
    expect(dataRequestMark({ kind: "ACCESS", status: "OPEN", createdAt: new Date("2027-03-05T12:00:00.000Z") }, now)).toBe("overdue");
    expect(dataRequestMark({ kind: "CORRECTION", status: "OPEN", createdAt: new Date("2027-03-05T12:00:00.000Z") }, now)).toBe("overdue");
    expect(dataRequestMark({ kind: "DELETION", status: "DONE", createdAt: new Date("2027-03-01T12:00:00.000Z") }, now)).toBe("done");
  });
});
