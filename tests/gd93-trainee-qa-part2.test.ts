import { existsSync, readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import nextConfig from "../next.config";
import { WaveCheckLine } from "@/components/owner/WaveCheckLine";
import { judgingHoldCopy } from "@/lib/entry-hold";
import {
  classifyEmptyQueue,
  emptyQueueCopy,
  heldWithoutEligibleNote,
  type EmptyQueueKind,
} from "@/lib/insert-list";
import {
  chooseVisitLocale,
  englishOnlyBody,
  hasPortuguesePage,
  localeSwitchTarget,
  ptEquivalent,
  receiptHref,
} from "@/lib/locale-path";
import { finalLine } from "@/lib/receipt";
import { receiptCopy } from "@/lib/receipt-copy";
import { submissionStatus } from "@/lib/submission-check";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

const read = (file: string) => readFileSync(file, "utf8");

const FORBIDDEN =
  /verificável|auditável|verifiable|auditable|can be checked|quórum|câmara|\bpainel\b|mediana|prêmio|premiação/i;

function redirectMatches(source: string, pathname: string): boolean {
  const sourceParts = source.split("/").filter(Boolean);
  const pathParts = pathname.split("/").filter(Boolean);
  let pathIndex = 0;
  for (let index = 0; index < sourceParts.length; index += 1) {
    const token = sourceParts[index]!;
    if (token === ":path*" || token.endsWith("*")) return pathIndex <= pathParts.length;
    if (token.startsWith(":")) {
      if (pathIndex >= pathParts.length) return false;
      pathIndex += 1;
      continue;
    }
    if (pathParts[pathIndex] !== token) return false;
    pathIndex += 1;
  }
  return pathIndex === pathParts.length;
}

describe("GD-93 trainee QA part 2", () => {
  it("B13 serves the receipt in Portuguese with no redirect to English", async () => {
    expect(existsSync("app/pt/waves/[id]/receipt/page.tsx")).toBe(true);
    expect(read("app/pt/waves/[id]/receipt/page.tsx")).toContain('from "../../../../waves/[id]/receipt/page"');
    expect(hasPortuguesePage("/waves/wave-1/receipt")).toBe(true);
    expect(ptEquivalent("/waves/wave-1/receipt")).toBe("/pt/waves/wave-1/receipt");
    expect(englishOnlyBody("/waves/wave-1/receipt")).toBe(false);
    expect(chooseVisitLocale({ pathname: "/pt/waves/wave-1/receipt", cookie: "pt" })).toEqual({
      locale: "en",
      setCookie: "en",
      redirectTo: "/waves/wave-1/receipt",
    });
    expect(chooseVisitLocale({ pathname: "/pt/waves/wave-1/receipt", cookie: "en" }).redirectTo).toBe("/waves/wave-1/receipt");
    expect(chooseVisitLocale({ pathname: "/waves/wave-1/receipt", cookie: "pt" }).redirectTo).toBeNull();
    expect(chooseVisitLocale({ pathname: "/pt/waves/wave-1/share" }).redirectTo).toBe("/waves/wave-1/share");
    expect(localeSwitchTarget("/pt/waves/wave-1/receipt", "en")).toBe("/waves/wave-1/receipt");
    expect(localeSwitchTarget("/waves/wave-1/receipt", "pt")).toBe("/pt/waves/wave-1/receipt");
    expect(receiptHref("wave-1", "pt")).toBe("/pt/waves/wave-1/receipt");
    expect(receiptHref("wave-1", "en")).toBe("/waves/wave-1/receipt");

    const rules = await nextConfig.redirects!();
    // Host-gated apex redirects share a wide source and do not run on gsr.surf.
    const pathRules = rules.filter((rule) => !rule.has);
    const receiptRule = pathRules.find((rule) => redirectMatches(rule.source, "/pt/waves/wave-1/receipt"));
    expect(receiptRule?.destination).toBe("/:path*");
    expect(pathRules.some((rule) => redirectMatches(rule.source, "/pt/waves/wave-1"))).toBe(true);
    expect(pathRules.some((rule) => redirectMatches(rule.source, "/pt/waves/wave-1/share"))).toBe(true);

    const panel = read("components/owner/WavesPanel.tsx");
    const wave = read("app/waves/[id]/page.tsx");
    expect(panel).toContain("receiptHref(entry.id, locale)");
    expect(wave).toContain("receiptHref(video.id, locale)");
    expect(panel).not.toContain("`/waves/${entry.id}/receipt`");
    expect(wave).not.toContain("`/waves/${video.id}/receipt`");

    const pt = receiptCopy("pt");
    const en = receiptCopy("en");
    expect(pt.kicker).toBe("Recibo do veredito");
    expect(pt.judgesHeading).toBe("Juízes que colocaram esta onda");
    expect(pt.whoHeading).toBe("Quem colocou");
    expect(pt.whereHeading).toBe("Onde os juízes colocaram");
    expect(pt.hashesHeading).toBe("Conferir os hashes");
    expect(pt.sealedBallot).toBe("Cédula selada");
    expect(pt.verifyLink).toBe("Conferir uma linha");
    expect(pt.notRanked).toBe("não ranqueada");
    expect(finalLine(7, 7, "pt")).toBe("Julgada por 7 juízes qualificados.");
    expect(finalLine(7, 7, "en")).toBe("Judged by 7 qualified judges.");
    expect(en.kicker).toBe("Verdict receipt");
    const page = read("app/waves/[id]/receipt/page.tsx");
    expect(page).toContain("receiptCopy(locale)");
    expect(page).toContain('data-testid="verdict-receipt"');
    expect(page).not.toContain(">Verdict receipt<");
    expect(page).not.toContain("Judges who placed this wave");
    for (const value of Object.values(pt)) {
      if (typeof value === "string") expect(value).not.toMatch(FORBIDDEN);
    }
    expect(pt.rankedLead).not.toMatch(FORBIDDEN);
    expect(pt.hashesLead).not.toMatch(FORBIDDEN);
  });

  it("B14 separates the Portuguese badge from the fit sentence and translates every modality", () => {
    const pool = submissionStatus(
      {
        reviewStatus: "CLEAR",
        modalityCheck: "FIT",
        modalityNote: "This wave fits Pool Ride.",
        contentSha256: "abc",
      },
      "pt",
    );
    const lines = submissionStatus(
      {
        reviewStatus: "CLEAR",
        modalityCheck: "FIT",
        modalityNote: "This wave fits Frontside Lines.",
        contentSha256: "abc",
      },
      "pt",
    );
    expect(pool).toEqual({ label: "Conferida", note: "Esta onda se encaixa em Pool Ride." });
    expect(lines.note).toBe("Esta onda se encaixa em Frontside Lines.");
    expect(submissionStatus(
      {
        reviewStatus: "CLEAR",
        modalityCheck: "FIT",
        modalityNote: "This wave fits Pool Ride.",
        contentSha256: "abc",
      },
      "en",
    ).note).toBe("This wave fits Pool Ride.");

    const unsure = submissionStatus(
      {
        reviewStatus: "PENDING_REVIEW",
        modalityCheck: "UNCERTAIN",
        modalityNote: "We could not see a tube. It is in Best Tube, and the desk will review it.",
        contentSha256: "abc",
      },
      "pt",
    );
    expect(unsure.note).toBe("Não deu para ver um tubo. Entrou em Best Tube, e a mesa vai revisar.");
    expect(unsure.note).not.toMatch(FORBIDDEN);

    const html = renderToStaticMarkup(createElement(WaveCheckLine, { label: pool.label, note: pool.note }));
    expect(html).toContain("gap-2");
    expect(html).toContain("uppercase");
    const text = html.replace(/<[^>]+>/g, "");
    expect(text).toBe("Conferida Esta onda se encaixa em Pool Ride.");
    expect(text).not.toContain("ConferidaEsta");
    expect(text).not.toContain("CONFERIDAThis");
    expect(read("components/owner/WavesPanel.tsx")).toContain("<WaveCheckLine label={status.label} note={note} />");
  });

  it("B15 says Awaiting judges", () => {
    const files = ["lib/my-wave.ts", "components/owner/WavesPanel.tsx", "app/my-waves/page.tsx", "app/pt/my-waves/page.tsx"];
    for (const file of files) {
      expect(read(file), file).not.toContain("Awaiting for judges");
    }
    expect(read("lib/my-wave.ts")).toContain('awaiting: pt ? "Aguardando os juízes" : "Awaiting judges"');
  });

  it("B16 explains an Art. 15 empty desk and states how many judgments the held wave still needs", () => {
    expect(classifyEmptyQueue([])).toBe("none");
    expect(
      classifyEmptyQueue([{ eligible: false, sameContest: true, alreadyJudged: false }]),
    ).toBe("same-contest");
    expect(
      classifyEmptyQueue([
        { eligible: false, sameContest: true, alreadyJudged: false },
        { eligible: false, sameContest: false, alreadyJudged: true },
      ]),
    ).toBe("same-contest");
    expect(
      classifyEmptyQueue([{ eligible: false, sameContest: false, alreadyJudged: true }]),
    ).toBe("already-judged");
    expect(
      classifyEmptyQueue([{ eligible: false, sameContest: false, alreadyJudged: false }]),
    ).toBe("unavailable");

    const none = emptyQueueCopy("en", "none");
    const art15 = emptyQueueCopy("en", "same-contest");
    const art15Pt = emptyQueueCopy("pt", "same-contest");
    expect(none.why).toBe("No other surfer has a wave in the judging week that is open now.");
    expect(emptyQueueCopy("pt").why).toBe(
      "Nenhum outro surfista tem uma onda na semana de julgamento que está aberta agora.",
    );
    expect(art15.why).toContain("same modality and division you already entered");
    expect(art15.why).toContain("other divisions or modalities");
    expect(art15.why).not.toContain("No other surfer has a wave");
    expect(art15Pt.why).toContain("mesma modalidade e divisão");
    expect(art15Pt.why).not.toContain("Nenhum outro surfista tem uma onda na semana de julgamento");
    expect(art15Pt.why).not.toMatch(FORBIDDEN);
    expect(emptyQueueCopy("en", "already-judged").why).toContain("already judged");
    expect(emptyQueueCopy("pt", "unavailable").why).toContain("outros surfistas");

    const kinds: EmptyQueueKind[] = ["none", "same-contest", "already-judged", "unavailable"];
    for (const kind of kinds) {
      expect(heldWithoutEligibleNote(kind, "en")).not.toMatch(FORBIDDEN);
      expect(heldWithoutEligibleNote(kind, "pt")).not.toMatch(FORBIDDEN);
    }
    expect(heldWithoutEligibleNote("same-contest", "pt")).toContain("mesma modalidade e divisão");
    expect(heldWithoutEligibleNote("none", "en")).toContain("No other surfer has a wave open this week");

    expect(judgingHoldCopy(3, "en").label).toBe("Held until you judge 3 waves (0 of 3 done)");
    expect(judgingHoldCopy(3, "pt").label).toBe("Retida até você julgar 3 ondas (0 de 3)");
    expect(judgingHoldCopy(1, "en").label).toBe("Held until you judge 1 wave (2 of 3 done)");
    expect(judgingHoldCopy(1, "pt").label).toBe("Retida até você julgar 1 onda (2 de 3)");

    const ballot = read("app/judge/ballot/page.tsx");
    expect(ballot).toContain("loadEmptyQueueKind");
    expect(ballot).toContain("emptyQueueCopy(locale, kind)");
    const panel = read("components/owner/WavesPanel.tsx");
    expect(panel).toContain("heldWithoutEligibleNote(emptyKind, locale)");
    expect(panel).toContain('data-testid="held-wave-context"');
    expect(read("lib/tribunal.ts")).toContain("return !input.forbidden.has(input.contest);");
    expect(read("lib/judge-queue.ts")).toContain("canJudgeEntry({");
  });
});
