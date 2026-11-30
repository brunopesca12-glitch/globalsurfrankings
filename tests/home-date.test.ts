import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import FaqPage from "@/app/faq/page";
import RulesPage from "@/app/rules/page";
import SponsorsPage from "@/app/sponsors/page";
import SurfersPage from "@/app/surfers/page";
import { HomeExplainer } from "@/components/HomeExplainer";
import { PtHome, PtSponsors, PtSurfers } from "@/components/pt/audience";
import { decideFootage, parseFootageProbe, saoPauloDayFromCapture } from "@/lib/footage";
import { copy } from "@/lib/i18n";
import { sendBanDecisionNotice, sendConductNotice, sendDefenseWindowNotice } from "@/lib/mailer";
import { circuitClock } from "@/lib/season-clock";
import { fileTypeLimit, maxUploadBytes } from "@/lib/upload-limit";

const OPENING = /Preseason 2026 opens|1 December 2026|preseason points will not count/i;

function walk(dir: string, hit: (source: string, path: string) => void) {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, name.name);
    if (name.isDirectory()) walk(path, hit);
    else if (name.name.endsWith(".tsx") || name.name.endsWith(".ts")) hit(readFileSync(path, "utf8"), path);
  }
}

const saved = {
  preseason: process.env.GSR_PRESEASON_ENABLED,
  scope: process.env.GSR_EMAIL_SCOPE,
};

afterEach(() => {
  if (saved.preseason === undefined) delete process.env.GSR_PRESEASON_ENABLED;
  else process.env.GSR_PRESEASON_ENABLED = saved.preseason;
  if (saved.scope === undefined) delete process.env.GSR_EMAIL_SCOPE;
  else process.env.GSR_EMAIL_SCOPE = saved.scope;
});

describe("public date phrase", () => {
  it("does not render a preseason opening line", () => {
    process.env.GSR_PRESEASON_ENABLED = "1";
    const before = circuitClock(new Date("2026-10-19T12:00:00.000Z"));
    const during = circuitClock(new Date("2026-12-15T15:00:00.000Z"));
    expect(`${before.headline} ${before.detail}`).not.toMatch(OPENING);
    expect(`${during.headline} ${during.detail}`).not.toMatch(OPENING);
    expect(before.headline).toBe("Season One is scheduled to open on 1 January 2027");
    expect(`${before.headline} ${before.detail}`).not.toContain("starts");
    const pages = [
      renderToStaticMarkup(createElement(HomeExplainer, { signedIn: false })),
      renderToStaticMarkup(createElement(SponsorsPage)),
      renderToStaticMarkup(createElement(FaqPage)),
      renderToStaticMarkup(createElement(RulesPage)),
      renderToStaticMarkup(createElement(SurfersPage)),
      renderToStaticMarkup(createElement(PtHome, { signedIn: false })),
      renderToStaticMarkup(createElement(PtSponsors)),
      renderToStaticMarkup(createElement(PtSurfers)),
    ];
    for (const page of pages) {
      expect(page).not.toMatch(OPENING);
      expect(page).not.toContain("Season One starts");
    }
    const leaks: string[] = [];
    for (const root of ["app", "components"]) {
      walk(root, (source, path) => {
        if (OPENING.test(source)) leaks.push(path);
      });
    }
    expect(leaks).toEqual([]);
  });

  it("uses the same open verb on the home and does not mention a sponsor in that sentence", () => {
    const home = renderToStaticMarkup(createElement(HomeExplainer, { signedIn: false }));
    const sponsors = renderToStaticMarkup(createElement(SponsorsPage));
    const pt = renderToStaticMarkup(createElement(PtHome, { signedIn: false }));
    const ptSponsors = renderToStaticMarkup(createElement(PtSponsors));
    expect(home).toContain("Season One is scheduled to open on 1 January 2027");
    expect(home).not.toContain("without a sponsor");
    expect(sponsors).toContain("Season One is scheduled to open on 1 January 2027");
    expect(sponsors).not.toContain("opens with no sponsor");
    expect(sponsors).not.toContain("with no sponsor");
    expect(pt).toContain("A Season One está prevista para abrir em 1º de janeiro de 2027");
    expect(pt).not.toContain("sem patrocinador");
    expect(ptSponsors).toContain("A Season One está prevista para abrir em 1º de janeiro de 2027");
    expect(ptSponsors).not.toContain("abre sem patrocinador");
  });
});

describe("capture clock", () => {
  it("reads 22:00 BRT on 31 December as December and 00:30 BRT on 1 January as Season One", () => {
    expect(saoPauloDayFromCapture("2027-01-01T01:00:00.000Z")).toBe("2026-12-31");
    expect(saoPauloDayFromCapture("2027-01-01T03:30:00.000Z")).toBe("2027-01-01");
    const december = parseFootageProbe("creation_time: 2027-01-01T01:00:00.000Z");
    const january = parseFootageProbe("creation_time: 2027-01-01T03:30:00.000Z");
    expect(decideFootage(december, { startsOn: "2026-12-01", endsOn: "2026-12-31" })).toEqual({
      outcome: "inside",
      capturedOn: "2026-12-31",
    });
    expect(decideFootage(january, { startsOn: "2026-12-01", endsOn: "2026-12-31" }).outcome).toBe("outside");
    expect(decideFootage(january, { startsOn: "2027-01-01", endsOn: "2027-10-31" })).toEqual({
      outcome: "inside",
      capturedOn: "2027-01-01",
    });
  });
});

describe("file help and the ban letter", () => {
  it("states the file types and the configured cap", () => {
    expect(fileTypeLimit(maxUploadBytes())).toBe("Use an MP4, WebM, or MOV file, up to 64 MB.");
    expect(fileTypeLimit(maxUploadBytes(), "pt")).toBe("Use um arquivo MP4, WebM ou MOV, de até 64 MB.");
  });

  it("writes the ban letter in Portuguese with the closed-list reason and the São Paulo time", async () => {
    process.env.GSR_EMAIL_SCOPE = "defense-notice";
    let posted = "";
    const decidedAt = new Date("2026-12-02T15:00:00.000Z");
    const sent = await sendBanDecisionNotice({
      apiKey: "key",
      to: "a@example.com",
      name: "Ada",
      locale: "pt",
      chargeLabel: "Fraude de onda",
      decidedAt,
      accountUrl: "https://example.test/account",
      fetchImpl: (async (_url: string, init?: RequestInit) => {
        posted = String(init?.body ?? "");
        return new Response("ok");
      }) as unknown as typeof fetch,
    });
    expect(sent.sent).toBe(true);
    expect(posted).toContain("Fraude de onda");
    expect(posted).toContain("Uma decisão encerrou esta conta.");
    expect(posted).not.toContain("The defense was read");
    expect(posted).not.toContain("decisionReason");
  });

  it("writes the suspension and defense letters in the account language", async () => {
    process.env.GSR_EMAIL_SCOPE = "defense-notice";
    const bodies: string[] = [];
    const fetchImpl = (async (_url: string, init?: RequestInit) => {
      bodies.push(String(init?.body ?? ""));
      return new Response("ok");
    }) as unknown as typeof fetch;
    const due = new Date("2026-12-02T15:00:00.000Z");
    await sendConductNotice({
      apiKey: "key",
      to: "a@example.com",
      name: "Ada",
      due,
      locale: "pt",
      accountUrl: "https://example.test/pt/account/defense",
      fetchImpl,
    });
    await sendDefenseWindowNotice({
      apiKey: "key",
      to: "a@example.com",
      name: "Ada",
      due,
      locale: "pt",
      defenseUrl: "https://example.test/pt/account/defense",
      fetchImpl,
    });
    expect(bodies[0]).toContain("Sua conta da GSR está suspensa enquanto uma denúncia é analisada");
    expect(bodies[0]).toContain("Uma denúncia não é uma conclusão.");
    expect(bodies[0]).not.toContain("A report is not a finding");
    expect(bodies[1]).toContain("Escreva uma defesa na sua conta da GSR");
    expect(bodies[1]).toContain("O prazo da defesa termina");
    expect(bodies[1]).not.toContain("Write a defense");
    expect(copy("pt").defenseWindowClosed).toBe("O prazo da defesa encerrou.");
    expect(copy("pt").seasonNotOpen).toBe("A Season One ainda não está aberta.");
    expect(copy("pt").closed).toBe("Esta conta está encerrada.");
    expect(copy("pt").lineupName).toBe("O Lineup");
    expect(readFileSync("app/judge/page.tsx", "utf8")).toContain("{t.lineupName}");
    expect(readFileSync("app/judge/page.tsx", "utf8")).not.toContain("The Lineup");
    expect(readFileSync("app/judges/page.tsx", "utf8")).toContain(
      "Accept the Judge Terms when they are presented in the application flow.",
    );
    expect(readFileSync("app/judges/page.tsx", "utf8")).not.toContain("The Judge Terms will be published");
    expect(readFileSync("components/pt/audience.tsx", "utf8")).toContain(
      "Aceite os termos de juiz quando eles forem apresentados no fluxo de candidatura.",
    );
    expect(readFileSync("components/pt/audience.tsx", "utf8")).not.toContain("Os Termos do Juiz serão publicados");
  });
});
