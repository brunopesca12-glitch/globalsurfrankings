import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { errorScreenLocale, JudgeErrorScreen } from "@/components/JudgeErrorScreen";
import { RewatchSequence } from "@/components/RewatchSequence";
import {
  COMPLETION_COPY,
  confirmGate,
  dutyJustCompleted,
  placedHref,
  placeErrorMessage,
  placeOutcomeState,
  secondsLeft,
} from "@/lib/place-confirm";
import { WATCH_FLOOR_MS } from "@/lib/watch-floor";

vi.mock("@/app/actions/ballot", () => ({
  placeWave: async () => undefined,
  placeWaveState: async () => ({ status: "idle" }),
}));

const base = {
  pending: false,
  navigating: false,
  watchedNew: true,
  needAbove: true,
  needBelow: true,
  watchedAbove: true,
  watchedBelow: true,
  secondsLeft: 0,
  confirmLabel: "Confirm this place",
};

describe("confirm countdown (10 s floor stays, and is visible)", () => {
  it("uses the server floor constant", () => {
    expect(WATCH_FLOOR_MS).toBe(10_000);
    expect(secondsLeft(null, 0)).toBe(10);
    expect(secondsLeft(1_000, 1_000)).toBe(10);
    expect(secondsLeft(1_000, 1_001)).toBe(10);
    expect(secondsLeft(1_000, 2_000)).toBe(9);
    expect(secondsLeft(1_000, 10_999)).toBe(1);
    expect(secondsLeft(1_000, 11_000)).toBe(0);
    expect(secondsLeft(1_000, 60_000)).toBe(0);
  });

  it("shows a live 'Watch X more s' and the reason while the floor runs", () => {
    const en = confirmGate({ ...base, secondsLeft: 7 }, "en");
    expect(en).toEqual({ disabled: true, label: "Watch 7 more s", reason: "You must watch at least 10 s before confirming." });
    const pt = confirmGate({ ...base, secondsLeft: 3, confirmLabel: "Confirmar este lugar" }, "pt");
    expect(pt).toEqual({ disabled: true, label: "Assista mais 3 s", reason: "Você precisa assistir pelo menos 10 s antes de confirmar." });
  });

  it("opens the button only when every clip was played and the floor passed", () => {
    expect(confirmGate(base, "en")).toEqual({ disabled: false, label: "Confirm this place", reason: null });
  });

  it("never disables the button without a written reason", () => {
    const cases = [
      { ...base, pending: true },
      { ...base, navigating: true },
      { ...base, watchedNew: false },
      { ...base, watchedAbove: false },
      { ...base, watchedBelow: false },
      { ...base, watchedAbove: false, watchedBelow: false },
      { ...base, secondsLeft: 10 },
    ];
    for (const locale of ["en", "pt"] as const) {
      for (const input of cases) {
        const gate = confirmGate(input, locale);
        expect(gate.disabled).toBe(true);
        expect(gate.reason, JSON.stringify(input)).toBeTruthy();
      }
    }
    expect(confirmGate({ ...base, watchedAbove: false }, "en").reason).toBe("Play the wave above first.");
    expect(confirmGate({ ...base, watchedBelow: false }, "pt").reason).toBe("Dê play na onda de baixo primeiro.");
    expect(confirmGate({ ...base, needAbove: false, needBelow: false, watchedAbove: false, watchedBelow: false }, "en").disabled).toBe(false);
  });
});

describe("confirm result (no silent refusal, no blank screen)", () => {
  it("maps every outcome to a saved screen or an on-screen message", () => {
    expect(placeOutcomeState("sealed", "en", 2)).toEqual({ status: "sealed", href: "/judge/ballot?sealed=1&place=2" });
    expect(placeOutcomeState("sealed", "pt", 1)).toEqual({ status: "sealed", href: "/pt/judge/ballot?sealed=1&place=1" });
    expect(placeOutcomeState("early", "en", 1)).toEqual({ status: "error", code: "watch" });
    expect(placeOutcomeState("closed", "en", 1)).toEqual({ status: "error", code: "week" });
    expect(placeOutcomeState("rejected", "en", 1)).toEqual({ status: "error", code: "notSaved" });
    expect(placedHref("en", Number.NaN)).toBe("/judge/ballot?sealed=1");
  });

  it("has EN and PT text for every error", () => {
    for (const code of ["watch", "week", "notSaved", "network"] as const) {
      expect(placeErrorMessage(code, "en")).not.toBe(placeErrorMessage(code, "pt"));
      expect(placeErrorMessage(code, "en").length).toBeGreaterThan(10);
    }
    expect(placeErrorMessage("watch", "en")).toBe("Watch the clip for 10 seconds, then confirm this place.");
    expect(placeErrorMessage("watch", "pt")).toBe("Assista o clipe por 10 segundos e depois confirme este lugar.");
  });

  it("the state action catches every failure and returns a message instead of throwing", () => {
    const source = readFileSync("app/actions/ballot.ts", "utf8");
    const start = source.indexOf("export async function placeWaveState");
    const body = source.slice(start, source.indexOf("export async function", start + 10));
    expect(body).toContain("judgeMediaRefusesBallot");
    expect(body).toContain("placeOnStack");
    expect(body).toContain("revalidatePath");
    expect(body).toContain("catch (error)");
    expect(body).not.toContain("redirect(");
    const board = readFileSync("components/PlaceBoard.tsx", "utf8");
    expect(board).toContain("useActionState");
    expect(board).toContain('role="alert"');
    expect(board).toContain("window.location.assign(state.href)");
    expect(board).toContain('code: "network"');
    expect(board).toContain("{gate.label}");
    expect(board).toContain("{gate.reason}");
  });

  it("puts an error boundary on /judge and /judge/ballot, in EN and PT", () => {
    for (const file of ["app/judge/error.tsx", "app/judge/ballot/error.tsx"]) {
      expect(existsSync(file), file).toBe(true);
      const source = readFileSync(file, "utf8");
      expect(source.startsWith('"use client"')).toBe(true);
      expect(source).toContain("JudgeErrorScreen");
    }
    const error = Object.assign(new Error("P2028"), { digest: "2819739777" });
    const en = renderToStaticMarkup(createElement(JudgeErrorScreen, { error, reset: () => undefined, locale: "en" }));
    const pt = renderToStaticMarkup(createElement(JudgeErrorScreen, { error, reset: () => undefined, locale: "pt" }));
    expect(en).toContain("This screen did not load");
    expect(en).toContain("Try again");
    expect(en).toContain('href="/judge/ballot"');
    expect(en).toContain("2819739777");
    expect(pt).toContain("Esta tela não carregou");
    expect(pt).toContain("Tentar de novo");
    expect(pt).toContain('href="/pt/judge/ballot"');
    expect(errorScreenLocale("/pt/judge/ballot", "en")).toBe("pt");
    expect(errorScreenLocale("/judge/ballot", "pt-BR")).toBe("pt");
    expect(errorScreenLocale("/judge/ballot", "en")).toBe("en");
  });
});

describe("neighbor review clips", () => {
  it("shows both neighbors at once, autoplay, muted, loop, inline, with controls", () => {
    const markup = renderToStaticMarkup(
      createElement(RewatchSequence, {
        clips: [
          { id: "above", src: "/judge/media/stack/a", label: "The wave above" },
          { id: "below", src: "/judge/media/stack/b", label: "The wave below" },
        ],
        onPlayed: () => undefined,
      }),
    );
    const videos = markup.match(/<video\b[^>]*>/g) ?? [];
    expect(videos).toHaveLength(2);
    for (const tag of videos) {
      const lower = tag.toLowerCase();
      expect(lower).toContain("autoplay");
      expect(lower).toContain("muted");
      expect(lower).toContain("loop");
      expect(lower).toContain("playsinline");
      expect(lower).toContain("controls");
    }
    expect(markup).toContain("The wave above");
    expect(markup).toContain("The wave below");
    expect(readFileSync("components/RewatchSequence.tsx", "utf8")).not.toContain("loop={false}");
  });

  it("retries play when data arrives, and keeps the off-screen and reduced-motion pause", () => {
    const clip = readFileSync("components/WaveClip.tsx", "utf8");
    expect(clip).toContain("onCanPlay");
    expect(clip).toContain("onLoadedData");
    expect(clip).toContain("!playing || !node.paused");
    expect(clip).toContain("node.pause()");
  });
});

describe("3 of 3 completion", () => {
  it("fires once, on the placement that reaches 3 of 3", () => {
    expect(dutyJustCompleted({ sealedThisWeek: 3, remaining: 0, waived: false, hasWave: true })).toBe(true);
    expect(dutyJustCompleted({ sealedThisWeek: 2, remaining: 1, waived: false, hasWave: true })).toBe(false);
    expect(dutyJustCompleted({ sealedThisWeek: 4, remaining: 0, waived: false, hasWave: true })).toBe(false);
    expect(dutyJustCompleted({ sealedThisWeek: 3, remaining: 1, waived: false, hasWave: true })).toBe(false);
    expect(dutyJustCompleted({ sealedThisWeek: 3, remaining: 0, waived: true, hasWave: true })).toBe(false);
    expect(dutyJustCompleted({ sealedThisWeek: 3, remaining: 0, waived: false, hasWave: false })).toBe(true);
  });

  it("says 'Your wave is in' / 'Sua onda entrou' with a next step and the Monday fact", () => {
    expect(COMPLETION_COPY.en.waveTitle).toBe("Your wave is in");
    expect(COMPLETION_COPY.pt.waveTitle).toBe("Sua onda entrou");
    expect(COMPLETION_COPY.en.waveBody).toContain("every Monday at 12:00 UTC−03");
    expect(COMPLETION_COPY.pt.waveBody).toContain("toda segunda às 12:00 (UTC−03)");
    const page = readFileSync("app/judge/ballot/page.tsx", "utf8");
    expect(page).toContain("dutyJustCompleted");
    expect(page).toContain('data-testid="duty-complete"');
    expect(page).toContain("c.keepJudging");
    expect(page).toContain("judgeHomeRedirect(locale)");
  });
});

describe("rules copy", () => {
  it("states the 10 s floor on /rules and /pt/rules", () => {
    expect(readFileSync("app/rules/page.tsx", "utf8")).toContain("A judge must watch at least 10 seconds before confirming a place");
    expect(readFileSync("components/pt/audience.tsx", "utf8")).toContain(
      "O juiz precisa assistir pelo menos 10 segundos antes de confirmar um lugar",
    );
  });

  it("states the same 10 s sentence on /judges, /faq, /pt/judges and /pt/faq", () => {
    const en = "A judge must watch at least 10 seconds before confirming a place; until then, the confirm button counts down the seconds left.";
    const pt = "O juiz precisa assistir pelo menos 10 segundos antes de confirmar um lugar; até lá, o botão de confirmar mostra a contagem dos segundos que faltam.";
    expect(readFileSync("app/rules/page.tsx", "utf8")).toContain(en);
    expect(readFileSync("app/judges/page.tsx", "utf8")).toContain(en);
    expect(readFileSync("app/faq/page.tsx", "utf8")).toContain(en);
    const audience = readFileSync("components/pt/audience.tsx", "utf8");
    expect(audience.split(pt).length - 1).toBe(3);
  });
});
