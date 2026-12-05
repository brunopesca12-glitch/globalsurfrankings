import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import CalendarPage from "@/app/calendar/page";
import { ForgotPasswordScreen, ResetPasswordScreen } from "@/components/PasswordScreens";
import { InsertDemo } from "@/components/InsertDemo";
import { PlaceBoard } from "@/components/PlaceBoard";
import { EntryForm } from "@/components/Forms";
import { JudgeFeed } from "@/components/DuelStage";
import { POST } from "@/app/api/locale/route";
import { copy } from "@/lib/i18n";
import {
  chooseVisitLocale,
  englishOnlyBody,
  EN_ONLY_BODIES,
  LOCALE_MAX_AGE,
  pathLocale,
  portugueseJudgeRewrite,
  ptEquivalent,
} from "@/lib/locale-path";

// PlaceBoard opens the saved screen with the app router (Speed PR-3); this test renders it bare.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ replace: () => undefined, push: () => undefined, refresh: () => undefined, prefetch: () => undefined, back: () => undefined, forward: () => undefined }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

vi.mock("next-auth/react", () => ({
  signOut: async () => undefined,
}));

vi.mock("@/app/actions/feed", () => ({
  answerGuestDuel: async () => null,
  setVoteConfidence: async () => false,
  voteCalibration: async () => ({ ok: false }),
  voteLive: async () => ({ ok: false }),
  voteSeat: async () => ({ ok: false }),
}));

vi.mock("@/app/actions/review", () => ({
  flagPublished: async () => ({ error: null, sent: false }),
}));

vi.mock("@/app/actions/entry", () => ({
  submitEntry: async () => ({ error: null }),
}));

vi.mock("@/app/actions/ballot", () => ({
  placeWave: async () => undefined,
  placeWaveState: async () => ({ status: "idle" }),
}));

vi.mock("next-auth", () => ({
  default: () => ({
    auth: () => new Response(null, { status: 200 }),
  }),
}));

import middleware from "../middleware";

const WITHOUT_PT = [
  "/account/defense",
  "/admin/calibration",
  "/admin/conduct",
  "/admin/judge",
  "/admin/privacy",
  "/admin/review",
  "/athlete/[slug]",
  "/board",
  "/board/[slug]",
  "/calendar",
  "/documentos",
  "/escrow",
  "/eye",
  "/forgot-password",
  "/hashboards",
  "/hashboards/[tag]",
  "/invite/[token]",
  "/judge",
  "/judge/ballot",
  "/judge/history",
  "/judge/welcome",
  "/lineup",
  "/purse",
  "/regulamento",
  "/reset-password",
  "/staging/guardian-link",
  "/t/[tag]",
  "/verdict",
  "/verify",
  "/videos",
  "/videos/[id]",
  "/videos/[id]/receipt",
  "/videos/[id]/share",
];

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (name === "page.tsx") out.push(full);
  }
  return out;
}

function routeOf(file: string): string {
  const rel = file.slice("app".length).replace(/\/page\.tsx$/, "");
  return rel || "/";
}

function html(node: ReactNode): string {
  return renderToStaticMarkup(node);
}

describe("one language per visit", () => {
  it("picks Portuguese from Accept-Language on the first visit and keeps it for a year", () => {
    const first = chooseVisitLocale({ pathname: "/judge", acceptLanguage: "pt-BR,pt;q=0.9,en;q=0.8" });
    expect(first).toEqual({ locale: "pt", setCookie: "pt", redirectTo: null });
    expect(pathLocale("/judge", undefined, "pt-BR,pt;q=0.9,en;q=0.8")).toBe("pt");

    const home = chooseVisitLocale({ pathname: "/", acceptLanguage: "pt-BR,en;q=0.5" });
    expect(home.locale).toBe("pt");
    expect(home.setCookie).toBe("pt");
    expect(home.redirectTo).toBe("/pt");

    const english = chooseVisitLocale({ pathname: "/", acceptLanguage: "en-US,en;q=0.9,pt;q=0.4" });
    expect(english).toEqual({ locale: "en", setCookie: "en", redirectTo: null });
    expect(pathLocale("/judge", "en", "pt-BR")).toBe("en");
    expect(LOCALE_MAX_AGE).toBe(60 * 60 * 24 * 365);
  });

  it("sets pt from a /pt URL, redirects a pt cookie off an English twin, and leaves screens with no Portuguese page", () => {
    expect(chooseVisitLocale({ pathname: "/pt/about", cookie: "en" })).toEqual({
      locale: "pt",
      setCookie: "pt",
      redirectTo: null,
    });
    expect(chooseVisitLocale({ pathname: "/about", cookie: "pt" })).toEqual({
      locale: "pt",
      setCookie: null,
      redirectTo: "/pt/about",
    });
    expect(chooseVisitLocale({ pathname: "/enter", cookie: "pt", search: "?wave=1" }).redirectTo).toBe("/pt/enter?wave=1");
    expect(chooseVisitLocale({ pathname: "/about", cookie: "en", acceptLanguage: "pt-BR" })).toEqual({
      locale: "en",
      setCookie: null,
      redirectTo: null,
    });

    expect(chooseVisitLocale({ pathname: "/pt/judge" })).toEqual({
      locale: "pt",
      setCookie: "pt",
      redirectTo: null,
    });
    expect(chooseVisitLocale({ pathname: "/pt/judge/ballot", search: "?sealed=1" }).redirectTo).toBeNull();
    expect(portugueseJudgeRewrite("/pt/judge")).toBe("/judge");
    expect(portugueseJudgeRewrite("/pt/judge/ballot")).toBe("/judge/ballot");
    expect(chooseVisitLocale({ pathname: "/judge", cookie: "pt" }).redirectTo).toBeNull();
    expect(chooseVisitLocale({ pathname: "/lineup", cookie: "pt" }).redirectTo).toBeNull();
    expect(pathLocale("/pt/judge", undefined)).toBe("pt");
    expect(pathLocale("/judge", "pt")).toBe("pt");
    expect(pathLocale("/videos", "pt")).toBe("pt");
    expect(pathLocale("/videos/wave-1", "pt")).toBe("pt");
    expect(pathLocale("/lineup", "pt")).toBe("pt");
    expect(pathLocale("/forgot-password", "pt")).toBe("pt");

    const files = walk("app");
    const routes = files.map(routeOf);
    const portuguese = new Set(
      routes.filter((route) => route === "/pt" || route.startsWith("/pt/")).map((route) => (route === "/pt" ? "/" : route.slice(3))),
    );
    const without = routes.filter((route) => route !== "/pt" && !route.startsWith("/pt/") && !portuguese.has(route)).sort();
    expect(without).toEqual(WITHOUT_PT);
    const localizedWithoutTwin = new Set([
      "/documentos",
      "/forgot-password",
      "/judge",
      "/judge/ballot",
      "/judge/history",
      "/judge/welcome",
      "/lineup",
      "/regulamento",
      "/reset-password",
      "/videos",
    ]);
    for (const route of without) {
      expect(ptEquivalent(route), route).toBeNull();
      expect(chooseVisitLocale({ pathname: route, cookie: "pt" }).redirectTo, route).toBeNull();
      const watchPage = /^\/videos\/\[[^/]+\]$/.test(route);
      const localized = localizedWithoutTwin.has(route) || watchPage;
      const englishBody = englishOnlyBody(route);
      expect(localized || englishBody, `${route} needs a Portuguese body or a place in EN_ONLY_BODIES`).toBe(true);
      expect(localized && englishBody, `${route} cannot be both`).toBe(false);
      if (englishBody) {
        expect(pathLocale(route, "pt"), route).toBe("en");
        expect(chooseVisitLocale({ pathname: route, cookie: "pt" }).locale, route).toBe("en");
        expect(chooseVisitLocale({ pathname: route, cookie: "pt" }).setCookie, route).toBeNull();
      }
    }
    expect(EN_ONLY_BODIES).toContain("/calendar");
    expect(EN_ONLY_BODIES).toContain("/invite");
    expect(EN_ONLY_BODIES).toContain("/account/defense");
    expect(pathLocale("/calendar", "pt", "pt-BR")).toBe("en");
    expect(pathLocale("/invite/token", "pt")).toBe("en");
    expect(pathLocale("/videos/wave-1/receipt", "pt")).toBe("en");
    expect(pathLocale("/videos/wave-1/share", "pt")).toBe("en");
    expect(chooseVisitLocale({ pathname: "/calendar", acceptLanguage: "pt-BR" })).toEqual({
      locale: "en",
      setCookie: "pt",
      redirectTo: null,
    });
    expect(readFileSync("app/invite/[token]/page.tsx", "utf8")).toContain("I agree to the");
    expect(readFileSync("app/invite/[token]/page.tsx", "utf8")).toContain("Terms of Use");
  });

  it("does not move a guardian token link, and does not let a prefetch write the cookie", () => {
    expect(chooseVisitLocale({ pathname: "/guardian/accept", search: "?token=abc", cookie: "pt" })).toEqual({
      locale: "en",
      setCookie: null,
      redirectTo: null,
    });
    expect(pathLocale("/guardian/accept", "pt")).toBe("en");
    expect(chooseVisitLocale({ pathname: "/pt/guardian/accept", search: "?token=abc", cookie: "en" }).redirectTo).toBeNull();
    expect(chooseVisitLocale({ pathname: "/pt/guardian/delete", cookie: "en" }).setCookie).toBe("pt");
    expect(chooseVisitLocale({ pathname: "/guardian", cookie: "pt" }).redirectTo).toBe("/pt/guardian");
    expect(chooseVisitLocale({ pathname: "/pt", prefetch: true })).toEqual({
      locale: "pt",
      setCookie: null,
      redirectTo: null,
    });
    expect(chooseVisitLocale({ pathname: "/", acceptLanguage: "pt", prefetch: true }).setCookie).toBeNull();
  });
});

describe("locale middleware", () => {
  beforeEach(() => {
    delete process.env.SITE_GATE_PASSWORD;
  });

  function call(pathname: string, headers?: Headers) {
    return middleware(new NextRequest(`https://gsr.surf${pathname}`, { headers }), {} as never);
  }

  it("sets the year-long cookie and redirects with 307", async () => {
    const home = await call("/", new Headers({ "accept-language": "pt-BR,pt;q=0.9" }));
    expect(home?.status).toBe(307);
    expect(home?.headers.get("location")).toBe("https://gsr.surf/pt");
    const baked = home?.headers.get("set-cookie") ?? "";
    expect(baked).toContain("gsr-locale=pt");
    expect(baked).toMatch(/Max-Age=31536000/i);
    expect(baked).toMatch(/SameSite=Lax/i);

    const judge = await call("/pt/judge", new Headers({ "accept-language": "en-US" }));
    expect(judge?.status).toBe(200);
    expect(judge?.headers.get("location")).toBeNull();
    expect(judge?.headers.get("set-cookie")).toContain("gsr-locale=pt");

    const stay = await call("/judge", new Headers({ cookie: "gsr-locale=pt" }));
    expect(stay?.status).toBe(200);
    expect(stay?.headers.get("location")).toBeNull();
    expect(stay?.headers.get("set-cookie")).toBeNull();

    const prefetched = await call("/pt/enter", new Headers({ purpose: "prefetch", cookie: "gsr-locale=en" }));
    expect(prefetched?.status).toBe(200);
    expect(prefetched?.headers.get("set-cookie")).toBeNull();

    const asset = await call("/favicon.ico", new Headers({ "accept-language": "pt-BR" }));
    expect(asset?.status).toBe(200);
    expect(asset?.headers.get("set-cookie")).toBeNull();
  });

  it("still sets the cookie from the language switcher", async () => {
    const switched = await POST(
      new Request("http://localhost/api/locale", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ locale: "en", next: "/pt/about" }),
      }),
    );
    expect(switched.status).toBe(303);
    expect(switched.headers.get("location")).toBe("http://localhost/about");
    const baked = switched.headers.get("set-cookie") ?? "";
    expect(baked).toContain("gsr-locale=en");
    expect(baked).toMatch(/Max-Age=31536000/i);
    expect(baked).toMatch(/SameSite=Lax/i);
  });
});

describe("Portuguese screens do not render English-only copy", () => {
  const englishOnly = [
    "No waves to judge right now.",
    "No unjudged wave is waiting. Come back when the next one lands, or watch the waves that already have a verdict.",
    "You're not judging yet.",
    "Create an athlete profile. Then you can compare waves with everyone else.",
    "Send reset link",
    "Forgot password",
    "New password",
    "Confirm password",
    "Save password",
    "Back to sign in",
    "Reset password",
    "This reset link is missing its token.",
    "Request a new one",
    "Which wave is better?",
    "Enter a wave",
    "Modality",
    "Your division is set by your age.",
    "My waves",
    "Open The Lineup",
    "Place this wave in your list.",
    "Place above this wave",
    "Place a wave in the list.",
    "One new wave. Put it above the worse ones and below the better ones.",
  ];

  it("fails when a Portuguese judge, enter, or password screen shows those sentences", () => {
    const idle = { kind: "idle" as const, pending: 0, remaining: 0, waived: false, hasWave: false };
    const board = {
      ballotId: "ballot-1",
      incomingSrc: "/demo-waves/ocean.mp4",
      eventLine: "Best Tube",
      tiles: [{ rank: 1, entryId: "entry-1", src: "/demo-waves/sand.mp4" }],
      counter: "1 de 3",
    };
    const markup = [
      html(createElement(JudgeFeed, { initial: idle, eye: null, locale: "pt" })),
      html(createElement(PlaceBoard, { ...board, counter: "1 de 3", locale: "pt" })),
      html(createElement(InsertDemo, { locale: "pt" })),
      html(createElement(ForgotPasswordScreen, { locale: "pt" })),
      html(createElement(ResetPasswordScreen, { locale: "pt", token: "" })),
      html(
        createElement(EntryForm, {
          locale: "pt",
          themes: [{ slug: "best-tube", name: "Melhor Tubo", poolOnly: false, oceanOnly: false }],
          usedSlugs: [],
          poolChoiceLabel: "Piscina de ondas",
        }),
      ),
    ].join("\n");

    for (const sentence of englishOnly) {
      expect(markup, sentence).not.toContain(sentence);
    }
    expect(markup).toContain(copy("pt").noWavesNow);
    expect(markup).toContain(copy("pt").quietBody);
    expect(markup).toContain(copy("pt").forgot);
    expect(markup).toContain(copy("pt").sendReset);
    expect(markup).toContain(copy("pt").resetTitle);
    expect(markup).toContain(copy("pt").enterWave);
    expect(markup).toContain(copy("pt").listTitle);
    expect(markup).toContain(copy("pt").demoTitle);
    expect(markup).toContain(copy("pt").placeAboveThis);
    expect(markup).not.toContain(copy("en").notJudging);
    expect(copy("pt").notJudging).not.toBe(copy("en").notJudging);
    expect(copy("pt").myWaves).not.toBe(copy("en").myWaves);

    const portugueseOnly = [
      "Sem ondas para julgar agora.",
      "Não há onda sem julgamento esperando. Volte quando a próxima chegar, ou veja as ondas que já têm veredito.",
      "Você ainda não está julgando.",
      "Enviar link de redefinição",
      "Esqueci a senha",
      "Nova senha",
      "Confirmar senha",
      "Salvar senha",
      "Voltar para entrar",
      "Redefinir senha",
      "Este link de redefinição está sem o token.",
      "Pedir outro",
      "Modalidade",
      "Sua divisão é definida pela sua idade.",
      "Inscrever onda",
      "Minhas ondas",
      "Abrir o Lineup",
      "Coloque esta onda na sua lista.",
      "Coloque acima desta onda",
      "Coloque uma onda na lista.",
      "Uma onda nova. Coloque acima das piores e abaixo das melhores.",
    ];
    const englishMarkup = [
      html(createElement(JudgeFeed, { initial: idle, eye: null, locale: "en" })),
      html(createElement(PlaceBoard, { ...board, counter: "1 of 3", locale: "en" })),
      html(createElement(InsertDemo, { locale: "en" })),
      html(createElement(ForgotPasswordScreen, { locale: "en" })),
      html(createElement(ResetPasswordScreen, { locale: "en", token: "" })),
      html(
        createElement(EntryForm, {
          locale: "en",
          themes: [{ slug: "best-tube", name: "Best Tube", poolOnly: false, oceanOnly: false }],
          usedSlugs: [],
          poolChoiceLabel: "Pool",
        }),
      ),
      html(createElement(CalendarPage)),
    ].join("\n");
    for (const sentence of portugueseOnly) {
      expect(englishMarkup, sentence).not.toContain(sentence);
    }
    for (const sentence of englishOnly) {
      expect(markup, sentence).not.toContain(sentence);
    }
    expect(englishMarkup).toContain("No waves to judge right now.");
    expect(englishMarkup).toContain("Forgot password");
    expect(englishMarkup).toContain("Seven modalities");
    expect(englishMarkup).toContain(copy("en").sendReset);
    expect(englishMarkup).toContain(copy("en").listTitle);
    expect(englishMarkup).toContain(copy("en").demoTitle);
    expect(readFileSync("app/judge/ballot/page.tsx", "utf8")).toContain("locale={locale}");
    expect(readFileSync("lib/auth.config.ts", "utf8")).toContain("portugueseJudgeRewrite");
  });
});
