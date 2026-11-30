import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import JudgesPage from "@/app/judges/page";
import robots from "@/app/robots";
import { FlagWave } from "@/components/FlagWave";
import { PtJudges } from "@/components/pt/audience";
import { signUpMetadata } from "@/lib/sign-up-meta";
import { defenseNoticeMailOpen, sendDefenseWindowNotice } from "@/lib/mailer";
import { complianceBearerAllows } from "@/lib/site-gate";

vi.mock("@/lib/auth", () => ({
  auth: async () => null,
  signIn: async () => undefined,
  signOut: async () => undefined,
  handlers: {},
}));

vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {},
}));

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
  headers: async () => ({ get: () => null }),
  cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => undefined }),
}));

import { guardianManageLicense } from "@/app/actions/guardian";

const previous = process.env.GSR_MIN_AGE;

afterEach(() => {
  if (previous === undefined) delete process.env.GSR_MIN_AGE;
  else process.env.GSR_MIN_AGE = previous;
});

function isNotFound(error: unknown): boolean {
  const digest = error instanceof Error ? String((error as { digest?: string }).digest ?? error.message) : "";
  return digest.includes("404");
}

describe("follow-up age floor", () => {
  it("shows the defense banner from the signed-in layout and the privacy form on the account page", () => {
    const layout = readFileSync("app/layout.tsx", "utf8");
    expect(layout).toContain("<DefenseBanner");
    expect(layout).toContain("session?.user");
    expect(readFileSync("app/account/page.tsx", "utf8")).toContain("<PrivacyRequestForm");
    expect(readFileSync("app/account/defense/page.tsx", "utf8")).toContain("America/Sao_Paulo");
  });

  it("disallows both guardian trees in robots.txt", () => {
    const rule = robots().rules;
    const disallow = Array.isArray(rule) ? rule.flatMap((item) => item.disallow ?? []) : (rule.disallow ?? []);
    const paths = Array.isArray(disallow) ? disallow : [disallow];
    expect(paths).toContain("/guardian");
    expect(paths).toContain("/pt/guardian");
  });

  it("uses the same floor sentence for description, open graph, and twitter", () => {
    process.env.GSR_MIN_AGE = "18";
    const en = signUpMetadata("en");
    const pt = signUpMetadata("pt");
    for (const meta of [en, pt]) {
      const description = String(meta.description);
      expect(meta.openGraph && "description" in meta.openGraph ? meta.openGraph.description : "").toBe(description);
      expect(meta.twitter && "description" in meta.twitter ? meta.twitter.description : "").toBe(description);
    }
    expect(en.description).toContain("You must be 18 or older.");
    expect(en.description).not.toContain("13 to 17");
    expect(pt.description).toContain("É preciso ter 18 anos ou mais.");
    expect(pt.description).not.toContain("De 13 a 17");

    process.env.GSR_MIN_AGE = "13";
    const enOpen = signUpMetadata("en");
    const ptOpen = signUpMetadata("pt");
    expect(enOpen.description).toContain("Ages 13 to 17");
    expect(enOpen.openGraph && "description" in enOpen.openGraph ? enOpen.openGraph.description : "").toContain("Ages 13 to 17");
    expect(enOpen.twitter && "description" in enOpen.twitter ? enOpen.twitter.description : "").toContain("Ages 13 to 17");
    expect(String(enOpen.description)).not.toContain("18 or older");
    expect(ptOpen.description).toContain("De 13 a 17");
    expect(ptOpen.openGraph && "description" in ptOpen.openGraph ? ptOpen.openGraph.description : "").toContain("De 13 a 17");
    expect(ptOpen.twitter && "description" in ptOpen.twitter ? ptOpen.twitter.description : "").toContain("De 13 a 17");
    expect(String(ptOpen.description)).not.toContain("18 anos ou mais");
  });

  it("calls the guardian floor check before reading a manage token", async () => {
    process.env.GSR_MIN_AGE = "18";
    try {
      await guardianManageLicense("not-a-token");
      throw new Error("expected notFound()");
    } catch (error) {
      expect(isNotFound(error)).toBe(true);
    }
  });

  it("states the 18-floor conflict without a guardian account", () => {
    const en = renderToStaticMarkup(createElement(JudgesPage));
    const pt = renderToStaticMarkup(createElement(PtJudges));
    expect(en).toContain("from a family member, spouse or partner");
    expect(en).not.toContain("you are a guardian");
    expect(pt).toContain("de um familiar, cônjuge ou parceiro");
    expect(pt).not.toContain("você é responsável");
  });

  it("keeps defense email off unless the scope lists defense-notice", async () => {
    const saved = process.env.GSR_EMAIL_SCOPE;
    delete process.env.GSR_EMAIL_SCOPE;
    expect(defenseNoticeMailOpen()).toBe(false);
    process.env.GSR_EMAIL_SCOPE = "all";
    expect(defenseNoticeMailOpen()).toBe(true);
    process.env.GSR_EMAIL_SCOPE = "defense-notice";
    expect(defenseNoticeMailOpen()).toBe(true);
    process.env.GSR_EMAIL_SCOPE = "reset,defense-notice";
    expect(defenseNoticeMailOpen()).toBe(true);
    delete process.env.GSR_EMAIL_SCOPE;
    const fetchImpl = vi.fn();
    const blocked = await sendDefenseWindowNotice({
      apiKey: "key",
      to: "a@example.com",
      name: "Ada",
      due: new Date("2027-03-01"),
      kind: "takedown",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(blocked.sent).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
    process.env.GSR_EMAIL_SCOPE = "defense-notice";
    let posted = "";
    const sent = await sendDefenseWindowNotice({
      apiKey: "key",
      to: "a@example.com",
      name: "Ada",
      due: new Date("2027-03-01"),
      defenseUrl: "https://gsr.surf/account/defense",
      fetchImpl: (async (_url: string, init?: RequestInit) => {
        posted = String(init?.body ?? "");
        return new Response("ok");
      }) as unknown as typeof fetch,
    });
    expect(sent.sent).toBe(true);
    expect(posted).toContain("https://gsr.surf/account/defense");
    if (saved === undefined) delete process.env.GSR_EMAIL_SCOPE;
    else process.env.GSR_EMAIL_SCOPE = saved;
  });

  it("lets the compliance cron past the visitor gate only with the bearer", () => {
    expect(complianceBearerAllows(null, undefined)).toBe(false);
    expect(complianceBearerAllows(null, "secret")).toBe(false);
    expect(complianceBearerAllows("Bearer other", "secret")).toBe(false);
    expect(complianceBearerAllows("Bearer secret", "secret")).toBe(true);
  });

  it("offers the closed reason list on the report form", () => {
    const en = renderToStaticMarkup(createElement(FlagWave, { entryId: "entry", locale: "en" }));
    const pt = renderToStaticMarkup(createElement(FlagWave, { entryId: "entry", locale: "pt" }));
    expect(en).toContain("Report this wave");
    expect(en).toContain("Do not include a minor");
    expect(en).toContain('name="reason"');
    expect(en).not.toContain("wave-fraud\" selected");
    expect(en).not.toContain('name="note"');
    expect(pt).toContain("Denunciar esta onda");
    expect(pt).toContain("Não inclua o nome de um menor nem outros dados pessoais.");
    for (const label of ["Wave fraud", "Third-party wave", "Underage", "Multiple account", "Other"]) {
      expect(en).toContain(label);
    }
    for (const label of ["Fraude de onda", "Onda de terceiro", "Menor de idade", "Conta múltipla", "Outro"]) {
      expect(pt).toContain(label);
    }
  });
});
