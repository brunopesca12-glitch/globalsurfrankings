import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { FOOTER_LINKS, HEADER_LINKS } from "@/lib/public-site";
import { Footer } from "@/components/Footer";
import RulesPage from "@/app/rules/page";
import { PtRules } from "@/components/pt/Pages";
import SurfersRoute from "@/app/surfers/page";
import JudgesRoute from "@/app/judges/page";
import PtSurfersRoute from "@/app/pt/surfers/page";
import PtJudgesRoute from "@/app/pt/judges/page";
import { appleLoginEnabled, googleLoginEnabled, oauthProviders } from "@/lib/oauth-providers";
import { decideOAuthSignIn, verifiedOAuthEmail } from "@/lib/oauth-signin";

const locale = vi.hoisted(() => ({ value: "en" as "en" | "pt" }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  permanentRedirect: (url: string) => {
    throw new Error("NEXT_REDIRECT:" + url);
  },
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

vi.mock("@/lib/locale", () => ({
  getLocale: async () => locale.value,
}));

// The buttons' server action imports the Auth.js instance; stub it so the unit test loads no Next server code.
// The sign-in form's server actions import AuthError from next-auth, which does not resolve under vitest.
vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {},
}));

vi.mock("@/lib/auth", () => ({
  signIn: async () => undefined,
}));

function html(node: ReactNode): string {
  return renderToStaticMarkup(createElement(() => node));
}

function footerHrefs(markup: string): string[] {
  return [...markup.matchAll(/href="([^"]+)"/g)].map((m) => m[1] ?? "");
}

describe("GD-86 items 2-4: footer menu (Bruno 13/12 11:00)", () => {
  it("EN footer has /audit labelled Public log and no Sub-rankings, Surfers or Judges", async () => {
    locale.value = "en";
    const footer = html(await Footer());
    const hrefs = footerHrefs(footer);
    expect(hrefs).toContain("/audit");
    expect(footer).toMatch(/href="\/audit"[^>]*>Public log</);
    for (const gone of ["/hashboards", "/surfers", "/judges"]) expect(hrefs).not.toContain(gone);
    expect(footer).not.toContain("Sub-rankings");
    expect(footer).not.toContain(">Surfers<");
    expect(footer).not.toContain(">Judges<");
    expect(FOOTER_LINKS.map((l) => l.href)).toEqual([
      "/how-it-works",
      "/rules",
      "/constitution",
      "/audit",
      "/sponsors",
      "/faq",
      "/about",
    ]);
    expect(HEADER_LINKS.map((l) => l.href)).toContain("/league");
    expect(HEADER_LINKS.map((l) => l.href)).not.toContain("/hashboards");
  });

  it("PT footer has /audit labelled Log público and no Sub-rankings, Surfistas or Juízes", async () => {
    locale.value = "pt";
    const footer = html(await Footer());
    locale.value = "en";
    const hrefs = footerHrefs(footer);
    expect(footer).toMatch(/href="\/audit"[^>]*>Log público</);
    for (const gone of ["/hashboards", "/surfers", "/judges", "/pt/surfers", "/pt/judges"]) expect(hrefs).not.toContain(gone);
    expect(footer).not.toContain("Surfistas");
    expect(footer).not.toContain("Juízes");
  });
});

describe("GD-86 item 4: old Surfers and Judges routes redirect to Rules", () => {
  it.each([
    ["surfers", SurfersRoute, "/rules#surfers"],
    ["judges", JudgesRoute, "/rules#judges"],
    ["pt/surfers", PtSurfersRoute, "/pt/rules#surfers"],
    ["pt/judges", PtJudgesRoute, "/pt/rules#judges"],
  ] as const)("/%s redirects to %s", (_name, Page, dest) => {
    expect(() => Page()).toThrow("NEXT_REDIRECT:" + dest);
  });
});

describe("GD-86 items 4 and 7: Rules sections Surfers and Judges", () => {
  const en = html(createElement(RulesPage));
  const pt = html(createElement(PtRules));

  it("EN Rules has the Surfers and Judges sections with the moved texts", () => {
    expect(en).toContain('id="surfers"');
    expect(en).toContain('id="judges"');
    expect(en).toContain("One raw wave.");
    expect(en).not.toContain("unpublished");
    expect(en).toContain("Age and a guardian");
    expect(en).toContain("Independence and conflicts of interest");
    expect(en).toContain("What a GSR judge does");
  });

  it("PT Rules has the Surfistas and Juízes sections with the moved texts", () => {
    expect(pt).toContain('id="surfers"');
    expect(pt).toContain('id="judges"');
    expect(pt).toContain("Uma onda crua.");
    expect(pt).not.toContain("não publicada");
    expect(pt).toContain("Idade e responsável");
    expect(pt).toContain("Independência e conflitos de interesse");
  });

  it("EN cites the Constitution articles for surfers and judges", () => {
    for (const ref of ["Art. 8", "Art. 38", "Art. 40", "Art. 41", "Art. 15", "Art. 17", "Art. 39", "Art. 16"]) {
      expect(en, ref).toContain(ref);
    }
    expect(en).toContain("banned from the platform for one year");
    expect(en).toContain("More than one account per person: all of them banned.");
    expect(en).toContain("If the judge knows the surfer or has a conflict of interest, the judge uses I know this surfer / conflict of interest and skips that wave.");
    expect(en).toContain("at least 3 waves of other athletes");
    expect(en).toContain("We expect good faith and no favouring of friends.");
  });

  it("PT cites the same articles and keeps auditar from the official Art. 16 PT", () => {
    for (const ref of ["Art. 8", "Art. 38", "Art. 40", "Art. 41", "Art. 15", "Art. 17", "Art. 39", "Art. 16"]) {
      expect(pt, ref).toContain(ref);
    }
    expect(pt).toContain("Mais de uma conta por pessoa: todas são banidas.");
    expect(pt).toContain("Esperamos boa-fé e nenhum favorecimento de amigos.");
    expect(pt).toContain("para que qualquer pessoa possa auditar quem colocou cada onda em cada posição");
  });

  it("uses none of the forbidden words", () => {
    for (const page of [en, pt]) {
      const summary = page.replace(/<section\b[^>]*data-testid="official-constitution"[^>]*>[\s\S]*?<\/section>/, "");
      expect(summary.toLowerCase()).not.toMatch(/verificável|auditável|verifiable|auditable|can be checked/);
    }
  });
});

describe("GD-86 item 1: My Waves links to /verify", () => {
  it("shows the link on /my-waves and /pt/my-waves (shared page)", () => {
    const page = readFileSync("app/my-waves/page.tsx", "utf8");
    expect(page).toContain('data-testid="my-waves-verify-link"');
    expect(page).toContain('keepPtPath("/verify", locale)');
    expect(page).toContain("Check the vote receipt");
    expect(page).toContain("Conferir o recibo do voto");
    expect(readFileSync("app/pt/my-waves/page.tsx", "utf8")).toContain('from "../../my-waves/page"');
  });
});

describe("GD-86 items 5-6: Google and Apple providers behind flags", () => {
  const providerId = (p: unknown) =>
    typeof p === "function" ? ((p as () => { id: string })().id) : ((p as { id: string }).id);

  it("registers no Google or Apple provider without keys", () => {
    expect(oauthProviders({})).toEqual([]);
    expect(googleLoginEnabled({})).toBe(false);
    expect(appleLoginEnabled({})).toBe(false);
    // Only one of the two Google values is not enough.
    expect(googleLoginEnabled({ AUTH_GOOGLE_ID: "fake-id" })).toBe(false);
    // Apple keys alone do not turn Apple on: the explicit flag is required.
    expect(appleLoginEnabled({ AUTH_APPLE_ID: "fake", AUTH_APPLE_SECRET: "fake" })).toBe(false);
    expect(appleLoginEnabled({ AUTH_APPLE_LOGIN_ENABLED: "true" })).toBe(false);
  });

  it("registers Google with fake Google keys, and Apple only with fake keys plus the flag", () => {
    const google = oauthProviders({ AUTH_GOOGLE_ID: "fake-id", AUTH_GOOGLE_SECRET: "fake-secret" });
    expect(google).toHaveLength(1);
    expect(providerId(google[0])).toBe("google");
    const apple = oauthProviders({
      AUTH_GOOGLE_ID: "fake-id",
      AUTH_GOOGLE_SECRET: "fake-secret",
      AUTH_APPLE_ID: "fake-apple",
      AUTH_APPLE_SECRET: "fake-apple-secret",
      AUTH_APPLE_LOGIN_ENABLED: "true",
    });
    expect(apple.map(providerId)).toEqual(["google", "apple"]);
    const appleOnly = oauthProviders({
      AUTH_APPLE_ID: "fake-apple",
      AUTH_APPLE_SECRET: "fake-apple-secret",
      AUTH_APPLE_LOGIN_ENABLED: "false",
    });
    expect(appleOnly).toHaveLength(0);
  });

  it("the buttons render nothing without keys", async () => {
    const { OAuthButtons } = await import("@/components/OAuthButtons");
    const saved = { ...process.env };
    delete process.env.AUTH_GOOGLE_ID;
    delete process.env.AUTH_GOOGLE_SECRET;
    delete process.env.AUTH_APPLE_ID;
    delete process.env.AUTH_APPLE_SECRET;
    delete process.env.AUTH_APPLE_LOGIN_ENABLED;
    try {
      expect(renderToStaticMarkup(OAuthButtons({}))).toContain("Passkey");
    } finally {
      process.env = saved;
    }
  });
});

describe("GD-86 item 5: a first Google sign-in does not skip registration", () => {
  const account = { id: "u1", role: "ATHLETE", bannedAt: null, accountStatus: "ACTIVE" };

  it("sends an unknown e-mail to sign-up, in the visit language", () => {
    expect(decideOAuthSignIn({ provider: "google", email: "new@example.com", account: null, locale: "en" })).toEqual({
      kind: "create",
      email: "new@example.com",
    });
    expect(decideOAuthSignIn({ provider: "google", email: "new@example.com", account: null, locale: "pt" })).toEqual({
      kind: "create",
      email: "new@example.com",
    });
  });

  it("signs in an existing account, keeps a pending-guardian account, and refuses a banned one", () => {
    expect(decideOAuthSignIn({ provider: "google", email: "a@example.com", account, locale: "en" })).toEqual({
      kind: "signin",
      userId: "u1",
      role: "ATHLETE",
    });
    expect(
      decideOAuthSignIn({ provider: "apple", email: "m@example.com", account: { ...account, accountStatus: "PENDING_GUARDIAN" }, locale: "en" }).kind,
    ).toBe("signin");
    expect(
      decideOAuthSignIn({ provider: "google", email: "b@example.com", account: { ...account, bannedAt: new Date() }, locale: "en" }).kind,
    ).toBe("deny");
  });

  it("accepts only a verified provider e-mail", () => {
    expect(verifiedOAuthEmail("google", { email: "A@Example.com", email_verified: true }, null)).toBe("a@example.com");
    expect(verifiedOAuthEmail("google", { email: "a@example.com", email_verified: false }, null)).toBeNull();
    expect(verifiedOAuthEmail("apple", { email: "a@example.com", email_verified: "true" }, null)).toBe("a@example.com");
    expect(verifiedOAuthEmail("google", {}, null)).toBeNull();
  });
});

describe("GD-86 items 5-6: buttons and refused OAuth sign-ins on the sign-in page", () => {
  let buttons: (props: { callbackUrl?: string; locale?: "en" | "pt" }) => ReactNode;
  const saved = { ...process.env };
  function clearKeys() {
    for (const k of ["AUTH_GOOGLE_ID", "AUTH_GOOGLE_SECRET", "AUTH_APPLE_ID", "AUTH_APPLE_SECRET", "AUTH_APPLE_LOGIN_ENABLED"]) {
      delete process.env[k];
    }
  }
  async function page(error?: string) {
    const { default: LoginPage } = await import("@/app/sign-in/page");
    const { OAuthButtons } = await import("@/components/OAuthButtons");
    buttons = OAuthButtons;
    return html(await LoginPage({ searchParams: Promise.resolve(error ? { error } : {}) }));
  }

  it("shows no Google or Apple button and no OAuth notice without keys", async () => {
    process.env = { ...saved };
    clearKeys();
    try {
      locale.value = "en";
      const out = await page();
      expect(out).toContain('data-testid="passkey-signin"');
      expect(out).not.toContain('data-testid="oauth-error"');
    } finally {
      process.env = saved;
    }
  });

  it("shows the Google button with fake Google keys, and Apple only with fake keys plus the flag", async () => {
    process.env = { ...saved };
    clearKeys();
    try {
      locale.value = "en";
      process.env.AUTH_GOOGLE_ID = "fake-id";
      process.env.AUTH_GOOGLE_SECRET = "fake-secret";
      let out = html(buttons({}));
      expect(out).toContain('data-testid="oauth-google"');
      expect(out).toContain("Sign in with Google");
      expect(out).not.toContain('data-testid="oauth-apple"');
      process.env.AUTH_APPLE_ID = "fake-apple";
      process.env.AUTH_APPLE_SECRET = "fake-apple-secret";
      out = html(buttons({}));
      expect(out).not.toContain('data-testid="oauth-apple"');
      process.env.AUTH_APPLE_LOGIN_ENABLED = "true";
      out = html(buttons({ locale: "pt" }));
      expect(out).toContain('data-testid="oauth-apple"');
      expect(out).toContain("Entrar com Apple");
      expect(out).toContain("Entrar com Google");
    } finally {
      process.env = saved;
      locale.value = "en";
    }
  });

  it("explains a refused Google/Apple sign-in", async () => {
    locale.value = "en";
    expect(await page("OAuthEmail")).toContain('data-testid="oauth-error"');
    expect(await page("OAuthClosed")).toContain("This account cannot sign in.");
    expect(await page("CredentialsSignin")).not.toContain('data-testid="oauth-error"');
  });
});
