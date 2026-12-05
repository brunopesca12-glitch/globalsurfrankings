import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { errorScreenLocale, JudgeErrorScreen } from "@/components/JudgeErrorScreen";
import { RewatchSequence } from "@/components/RewatchSequence";
import {
  COMPLETION_COPY,
  confirmGate,
  deskHref,
  LEFT_JUDGING_MS,
  dutyJustCompleted,
  alignedFloorFrom,
  floorFromRemaining,
  placedHref,
  placeErrorMessage,
  placeOutcomeState,
  secondsLeft,
  watchSecondsLeft,
  recheckHref,
  retryLabel,
  SAVE_STILL_MS,
  SAVE_TIMEOUT_MS,
  saveUnconfirmed,
  startSaveWatch,
  type SaveStage,
  type PlaceState,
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

describe("no-neighbor floor starts from the clip serve, not page mount", () => {
  it("re-arms the countdown from the remaining ms the server returns", () => {
    const now = 50_000;
    expect(floorFromRemaining(3_000, now)).toBe(now + 3_000 - WATCH_FLOOR_MS);
    expect(secondsLeft(floorFromRemaining(3_000, now), now)).toBe(3);
    expect(secondsLeft(floorFromRemaining(10_000, now), now)).toBe(10);
    expect(secondsLeft(floorFromRemaining(0, now), now)).toBe(0);
    const en = confirmGate({ ...base, secondsLeft: secondsLeft(floorFromRemaining(4_000, now), now) }, "en");
    expect(en).toEqual({ disabled: true, label: "Watch 4 more s", reason: "You must watch at least 10 s before confirming." });
    const pt = confirmGate({ ...base, secondsLeft: 2, confirmLabel: "Confirmar este lugar" }, "pt");
    expect(pt.label).toBe("Assista mais 2 s");
  });

  it("uses the later of the clip-ready time and the server re-arm", () => {
    expect(alignedFloorFrom(null, null)).toBeNull();
    expect(alignedFloorFrom(1_000, null)).toBe(1_000);
    expect(alignedFloorFrom(null, 4_000)).toBe(4_000);
    expect(alignedFloorFrom(1_000, 4_000)).toBe(4_000);
    expect(alignedFloorFrom(8_000, 4_000)).toBe(8_000);
    // A floor that started at 0 has already passed at 11 s; a server re-arm of 5 s keeps the button in countdown.
    const now = 11_000;
    expect(secondsLeft(0, now)).toBe(0);
    const floor = alignedFloorFrom(0, floorFromRemaining(5_000, now));
    expect(secondsLeft(floor, now)).toBe(5);
  });

  it("PlaceBoard counts the new wave's real playback, keeps it on screen, and re-arms after a refusal", () => {
    const board = readFileSync("components/PlaceBoard.tsx", "utf8");
    expect(board).not.toContain("mountedAt");
    // Real playback, not canplay/loadeddata/playing events or page load.
    expect(board).toContain("usePlayClock()");
    expect(board).toContain("onTimeUpdate={incoming.onTimeUpdate}");
    expect(board).toContain("onVisibleChange={incoming.onVisibleChange}");
    expect(board).toContain("playedMs: incoming.playedMs");
    expect(board).not.toContain("onLoadedData={noteIncomingReady}");
    expect(board).not.toContain("onPlaying={noteIncomingReady}");
    expect(board).toContain("alignedFloorFrom(neighborFloorFrom, serverFloorFrom)");
    expect(board).toContain("floorFromRemaining(state.remainingMs ?? WATCH_FLOOR_MS, at)");
    expect(board).toContain("newWaveCounting: incomingCounting");
    // The new wave stays visible: sticky under the header, no scroll that hides it.
    expect(board).toContain("sticky");
    expect(board).not.toContain("scrollIntoView");
    expect(board).not.toContain('block: "nearest"');
    expect(board).toContain("window.scrollTo");
    expect(board).toContain("onReady={noteNeighborReady}");
    // Immediate saving feedback and no slot change mid-save.
    expect(board).toContain("aria-busy={pending || navigating}");
    expect(board).toContain("disabled={pending || navigating}");
    const action = readFileSync("app/actions/ballot.ts", "utf8");
    expect(action).toContain("placeOnStackResult");
    expect(action).toContain("result.remainingMs");
  });
});

describe("countdown follows real playback", () => {
  it("counts whole seconds from played ms, and never from the wall clock alone", () => {
    expect(watchSecondsLeft({ playedMs: 0, wallFloorFrom: null, now: 99_999 })).toBe(10);
    expect(watchSecondsLeft({ playedMs: 3_200, wallFloorFrom: null, now: 99_999 })).toBe(7);
    expect(watchSecondsLeft({ playedMs: 10_000, wallFloorFrom: null, now: 0 })).toBe(0);
    expect(watchSecondsLeft({ playedMs: 25_000, wallFloorFrom: null, now: 0 })).toBe(0);
  });

  it("keeps the later of real playback and a wall-clock floor (neighbor start, server re-arm)", () => {
    const now = 50_000;
    expect(watchSecondsLeft({ playedMs: 10_000, wallFloorFrom: floorFromRemaining(4_000, now), now })).toBe(4);
    expect(watchSecondsLeft({ playedMs: 6_000, wallFloorFrom: floorFromRemaining(1_000, now), now })).toBe(4);
    expect(watchSecondsLeft({ playedMs: 10_000, wallFloorFrom: now - WATCH_FLOOR_MS, now })).toBe(0);
  });

  it("says why when the new wave is not counting, in EN and PT", () => {
    const en = confirmGate({ ...base, secondsLeft: 6, newWaveCounting: false }, "en");
    expect(en.disabled).toBe(true);
    expect(en.label).toBe("Watch 6 more s");
    expect(en.reason).toBe("The count only moves while the new wave is playing on screen. Keep it playing.");
    const pt = confirmGate({ ...base, secondsLeft: 6, newWaveCounting: false }, "pt");
    expect(pt.reason).toBe("A contagem só anda enquanto a onda nova está tocando na tela. Deixe-a tocando.");
    expect(confirmGate({ ...base, secondsLeft: 6 }, "en").reason).toBe("You must watch at least 10 s before confirming.");
  });
});

describe("confirm result (no silent refusal, no blank screen)", () => {
  it("maps every outcome to a saved screen or an on-screen message", () => {
    expect(placeOutcomeState("sealed", "en", 2)).toEqual({ status: "sealed", href: "/judge/ballot?sealed=1&place=2" });
    expect(placeOutcomeState("sealed", "pt", 1)).toEqual({ status: "sealed", href: "/pt/judge/ballot?sealed=1&place=1" });
    expect(placeOutcomeState("early", "en", 1, 3_000)).toEqual({ status: "error", code: "watch", remainingMs: 3_000 });
    expect(placeOutcomeState("closed", "en", 1)).toEqual({ status: "error", code: "week" });
    expect(placeOutcomeState("rejected", "en", 1)).toEqual({ status: "error", code: "notSaved" });
    expect(placedHref("en", Number.NaN)).toBe("/judge/ballot?sealed=1");
  });

  it("has EN and PT text for every error", () => {
    for (const code of ["watch", "week", "notSaved", "network", "timeout"] as const) {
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
    expect(body).toContain("placeOnStackResult");
    expect(body).toContain("revalidatePath");
    expect(body).toContain("catch (error)");
    expect(body).not.toContain("redirect(");
    // A path refresh stays only on the "left" refusal, so the desk can update after the message.
    const leftReturn = 'return { status: "error", code: "left" }';
    const leftAt = body.indexOf(leftReturn);
    const outcomeAt = body.indexOf("return placeOutcomeState");
    expect(leftAt).toBeGreaterThan(0);
    expect(outcomeAt).toBeGreaterThan(leftAt);
    expect(body.slice(0, leftAt)).toContain("revalidatePath");
    const afterLeft = body.slice(leftAt + leftReturn.length, outcomeAt).replace(/\/\/.*$/gm, "");
    expect(afterLeft).not.toContain("revalidatePath");
    const board = readFileSync("components/PlaceBoard.tsx", "utf8");
    expect(board).toContain("useActionState");
    expect(board).toContain('role="alert"');
    expect(board).toContain("window.location.assign(state.href)");
    expect(board).toContain("startSaveWatch(setSaveStage)");
    expect(board).toContain("{gate.label}");
    expect(board).toContain("{gate.reason}");
  });

  it("after confirming the last OPEN wave, the client still opens the SAVED screen with Undo (N1)", () => {
    const source = readFileSync("app/actions/ballot.ts", "utf8");
    const start = source.indexOf("export async function placeWaveState");
    const body = source.slice(start, source.indexOf("export async function", start + 10));
    const leftReturn = 'return { status: "error", code: "left" }';
    const leftAt = body.indexOf(leftReturn);
    const outcomeAt = body.indexOf("return placeOutcomeState");
    // Root cause: refreshing the page on a sealed save remounted it as EmptyList when
    // queue.ballot was gone, before PlaceBoard assigned ?sealed=1 (app/actions/ballot.ts
    // used to call revalidatePath in a sealed block between the "left" return and
    // placeOutcomeState; PlaceBoard.tsx window.location.assign(state.href) on status === "sealed").
    expect(leftAt).toBeGreaterThan(0);
    expect(outcomeAt).toBeGreaterThan(leftAt);
    const afterLeft = body.slice(leftAt + leftReturn.length, outcomeAt).replace(/\/\/.*$/gm, "");
    expect(afterLeft).not.toContain("revalidatePath");
    expect(afterLeft).not.toContain('outcome === "sealed"');
    // Cookie writes also remount the route in Next 15.5 (same EmptyList bug).
    expect(body.replace(/\/\/.*$/gm, "")).not.toContain("clearLegacyWatch");
    expect(body).toContain("cookie.name !== LEGACY_WATCH_COOKIE");
    const board = readFileSync("components/PlaceBoard.tsx", "utf8");
    expect(board).toContain("window.location.assign(state.href)");
    expect(board).toContain("startSaveWatch(setSaveStage)");
    const page = readFileSync("app/judge/ballot/page.tsx", "utf8");
    const sealedAt = page.indexOf('query.sealed === "1" || recorded');
    const emptyAt = page.indexOf("if (!queue.ballot)");
    expect(sealedAt).toBeGreaterThan(0);
    expect(emptyAt).toBeGreaterThan(sealedAt);
    expect(page).toContain("undoPlacement");
    expect(page).toContain("{t.placed}");
    expect(page).toContain("dutyJustCompleted");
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


describe("a save that never answers (GD-45 A1)", () => {

  it("a response that never arrives still shows 'still saving' at 8 s and the retry at 20 s (GD-45 N1)", () => {
    vi.useFakeTimers();
    const seen: SaveStage[] = [];
    // The server action is pending forever: nothing here ever settles a promise.
    const stop = startSaveWatch((stage) => seen.push(stage));
    expect(seen.at(-1)).toBe("idle");
    vi.advanceTimersByTime(SAVE_STILL_MS - 1);
    expect(seen.at(-1), "before 8 s").toBe("idle");
    vi.advanceTimersByTime(1);
    expect(seen.at(-1), "at 8 s the warning must appear").toBe("still");
    vi.advanceTimersByTime(SAVE_TIMEOUT_MS - SAVE_STILL_MS - 1);
    expect(seen.at(-1), "before 20 s").toBe("still");
    vi.advanceTimersByTime(1);
    expect(seen.at(-1), "at 20 s the retry must appear").toBe("timeout");
    stop();
    expect(seen.at(-1)).toBe("idle");
    vi.useRealTimers();
  });

  it("an answer that arrives in time stops both timers", () => {
    vi.useFakeTimers();
    const seen: SaveStage[] = [];
    const stop = startSaveWatch((stage) => seen.push(stage));
    vi.advanceTimersByTime(3_000);
    stop();
    vi.advanceTimersByTime(60_000);
    expect(seen).toEqual(["idle", "idle"]);
    vi.useRealTimers();
  });

  it("the timeout is not tied to the action's promise or to a render inside its transition", () => {
    const board = readFileSync("components/PlaceBoard.tsx", "utf8");
    // The old design resolved a timeout state from the action; React held that update until the response came.
    expect(board).not.toContain("saveWithTimeout");
    expect(board).toContain("startSaveWatch(setSaveStage)");
    expect(board).toMatch(/const \[saveStage, setSaveStage\] = useState<SaveStage>\("idle"\)/);
    expect(board).toContain("const timedOut = pending && saveStage === \"timeout\"");
    // The gate leaves "Saving…" at the timeout, so Confirm and the retry button come back.
    expect(board).toContain("pending: pending && !timedOut");
  });

  it("the warning and 'Tentar de novo' sit next to Confirm, and clear the moment 'Salvo' arrives (GD-45 N3, N4)", () => {
    const board = readFileSync("components/PlaceBoard.tsx", "utf8");
    const alert = board.indexOf('role="alert"');
    const rewatch = board.indexOf("<RewatchSequence");
    const confirm = board.indexOf('type="submit"');
    expect(rewatch).toBeGreaterThan(0);
    expect(alert).toBeGreaterThan(rewatch);
    expect(alert).toBeLessThan(confirm);
    expect(board).toMatch(/const failure = navigating\s*\? null/);
  });

  it("uses a 20 s timeout and says 'still saving' before it, in EN and PT", () => {
    expect(SAVE_TIMEOUT_MS).toBe(20_000);
    expect(SAVE_STILL_MS).toBeLessThan(SAVE_TIMEOUT_MS);
    const pending = { ...base, pending: true };
    expect(confirmGate({ ...pending, stillSaving: true }, "en")).toEqual({ disabled: true, label: "Saving…", reason: "Still saving…" });
    expect(confirmGate({ ...pending, stillSaving: true }, "pt")).toEqual({ disabled: true, label: "Salvando…", reason: "Ainda salvando…" });
    expect(confirmGate(pending, "pt").reason).toBe("Salvando…");
  });

  it("names the unconfirmed save and offers 'Tentar de novo', never 'not saved'", () => {
    expect(saveUnconfirmed({ status: "error", code: "timeout" })).toBe(true);
    expect(saveUnconfirmed({ status: "error", code: "network" })).toBe(true);
    expect(saveUnconfirmed({ status: "error", code: "notSaved" })).toBe(false);
    expect(placeErrorMessage("timeout", "pt")).toBe("Não confirmamos o salvamento.");
    expect(placeErrorMessage("timeout", "en")).toBe("We could not confirm that the place was saved.");
    expect(placeErrorMessage("network", "en")).not.toContain("was not saved");
    expect(placeErrorMessage("network", "pt")).not.toContain("não foi salvo");
    expect(retryLabel("pt")).toBe("Tentar de novo");
    expect(retryLabel("en")).toBe("Try again");
    const gate = confirmGate({ ...base, unconfirmed: true }, "pt");
    expect(gate.disabled).toBe(true);
    expect(gate.reason).toBe("Use Tentar de novo para ver se foi salvo.");
  });

  it("the retry is a page load that asks the server first, and the page only reads", () => {
    expect(recheckHref("en", "b 1", 2)).toBe("/judge/ballot?recheck=b%201&place=2");
    expect(recheckHref("pt", "b1", 3)).toBe("/pt/judge/ballot?recheck=b1&place=3");
    const board = readFileSync("components/PlaceBoard.tsx", "utf8");
    expect(board).toContain("window.location.assign(recheckHref(locale, ballotId, slot))");
    expect(board).toContain("saveUnconfirmed(state)");
    const page = readFileSync("app/judge/ballot/page.tsx", "utf8");
    expect(page).toContain("sealedAtPlace(session.user.id, query.recheck, Number(query.place))");
    expect(page).toContain('query.sealed === "1" || recorded');
    const recheck = page.slice(page.indexOf("const recorded"), page.indexOf("if (query.sealed"));
    expect(recheck).not.toMatch(/\.(update|create|delete|upsert)/);
  });

  it("placeOnStackResult answers 'sealed' again for a ballot already sealed at that place, and writes nothing", () => {
    const queue = readFileSync("lib/judge-queue.ts", "utf8");
    const start = queue.indexOf("export async function placeOnStackResult");
    const wrapper = queue.slice(start, queue.indexOf("async function placeOnStackOnce"));
    expect(wrapper).toContain('result.outcome !== "rejected"');
    expect(wrapper).toContain("sealedAtPlace(userId, ballotId, place)");
    expect(wrapper).toContain('status: "SEALED", place');
    expect(wrapper).not.toMatch(/\.(update|create|delete|upsert)/);
  });
});

describe("a wave that left judging (S5)", () => {
  it("has its own message, never 'Try again', and an Opening line in both languages", () => {
    expect(placeErrorMessage("left", "en")).toBe("This wave is no longer in judging, so nothing was saved.");
    expect(placeErrorMessage("left", "pt")).toBe("Esta onda saiu do julgamento, então nada foi salvo.");
    expect(saveUnconfirmed({ status: "error", code: "left" })).toBe(false);
  });

  it("disables Confirm and says the next wave is opening", () => {
    const base = {
      pending: false,
      navigating: false,
      watchedNew: true,
      needAbove: false,
      needBelow: false,
      watchedAbove: true,
      watchedBelow: true,
      secondsLeft: 0,
      confirmLabel: "Confirm",
    };
    expect(confirmGate({ ...base, gone: true }, "en")).toEqual({ disabled: true, label: "Confirm", reason: "Opening your next wave…" });
    expect(confirmGate({ ...base, gone: true }, "pt").reason).toBe("Abrindo a sua próxima onda…");
    expect(confirmGate(base, "en").disabled).toBe(false);
  });

  it("opens the desk on the same language and waits long enough to read", () => {
    expect(deskHref("en")).toBe("/judge/ballot");
    expect(deskHref("pt")).toBe("/pt/judge/ballot");
    expect(LEFT_JUDGING_MS).toBeGreaterThanOrEqual(2_000);
  });
});
