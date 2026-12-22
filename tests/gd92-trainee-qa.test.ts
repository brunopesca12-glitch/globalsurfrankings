import { readFileSync } from "node:fs";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AboutManifesto } from "@/components/AboutManifesto";
import { VerifyArticle } from "@/app/verify/page";
import { MAX_CLIP_SECONDS } from "@/lib/clip-length";
import { copy } from "@/lib/i18n";
import { signupWelcome } from "@/lib/judging-credits";
import { parseHashtagField } from "@/lib/leaderboard";
import { SIGNUP_WELCOME_PATH } from "@/lib/login-destination";
import { captureWindowNotice, decideFootage, outsideSeasonMessage } from "@/lib/footage";
import { englishOnlyBody, hasPortuguesePage, ptEquivalent } from "@/lib/locale-path";
import { captureWindow } from "@/lib/seasons";
import { MAX_UPLOAD_MB } from "@/lib/upload-limit";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) =>
    createElement("a", { ...props, href }, children),
}));

const read = (file: string) => readFileSync(file, "utf8");

describe("GD-92 trainee QA", () => {
  it("splits hashtags on spaces, #, and commas", () => {
    expect(parseHashtagField("#poolride #ubatuba")).toEqual(["poolride", "ubatuba"]);
    expect(parseHashtagField("#poolride#ubatuba")).toEqual(["poolride", "ubatuba"]);
    expect(parseHashtagField("poolride, ubatuba")).toEqual(["poolride", "ubatuba"]);
    expect(parseHashtagField("poolride,ubatuba")).toEqual(["poolride", "ubatuba"]);
    expect(parseHashtagField("#poolride #ubatuba")).not.toContain("poolrideubatuba");
  });

  it("states the accepted date window in Portuguese without accusing the surfer", () => {
    const window = { startsOn: "2026-12-01", endsOn: "2026-12-31" };
    const pt = outsideSeasonMessage(window, "pt");
    const en = outsideSeasonMessage(window, "en");
    expect(pt).toContain("Este vídeo");
    expect(pt).not.toContain("Esta imagem");
    expect(pt).toContain("1º de dezembro de 2026");
    expect(pt).toContain("31 de dezembro de 2026");
    expect(pt).not.toContain("Republicar uma onda antiga");
    expect(en).toContain("1 December 2026");
    expect(en).toContain("31 December 2026");
    expect(en).not.toContain("Reposting an old wave");
    expect(decideFootage({ dates: ["2026-10-01"] }, window).outcome).toBe("outside");
    expect(captureWindow("2026-12-17")).toEqual(window);
  });

  it("shows the camera window and the real size limit on /enter", () => {
    const window = captureWindow("2026-12-17");
    expect(captureWindowNotice(window, "en")).toBe("Accepted camera date: 1 December 2026 to 31 December 2026.");
    expect(captureWindowNotice(window, "pt")).toBe("Data da câmera aceita: de 1º de dezembro de 2026 a 31 de dezembro de 2026.");
    expect(copy("en").recordLimit).toBe(`1080p, up to ${MAX_UPLOAD_MB} MB and ${MAX_CLIP_SECONDS} s`);
    expect(copy("pt").recordLimit).toBe(`1080p, até ${MAX_UPLOAD_MB} MB e ${MAX_CLIP_SECONDS} s`);
    expect(copy("en").recordLimit).toBe("1080p, up to 512 MB and 25 s");
    expect(copy("pt").recordLimit).toBe("1080p, até 512 MB e 25 s");
    const enter = read("app/enter/page.tsx");
    expect(enter).toContain("captureWindowNotice(activeCaptureWindow(now), locale)");
    expect(enter).toContain("seasonBanReminder(locale)");
    expect(enter).not.toContain("utcCalendarDay");
    expect(enter).toContain("t.recordLimit");
    expect(read("app/pt/enter/page.tsx")).toContain('from "../../enter/page"');
    expect(copy("en").checkingDetail).toContain("up to 1 minute");
    expect(copy("pt").checkingDetail).toContain("até 1 minuto");
    expect(read("components/Forms.tsx")).toContain('data-testid="video-check"');
  });

  it("drops the internal desk note and the public draft stamps", () => {
    const en = renderToStaticMarkup(createElement(AboutManifesto, { locale: "en" }));
    const pt = renderToStaticMarkup(createElement(AboutManifesto, { locale: "pt" }));
    expect(en).not.toContain("Goes live only together with the move of the desk rules to the private repository.");
    expect(pt).not.toContain("Só vai ao ar junto com a mudança das regras da mesa para o repositório privado.");
    for (const file of [
      "app/page.tsx",
      "components/HomeShowcase.tsx",
      "components/JudgingShowcase.tsx",
      "components/RankingsSection.tsx",
      "app/my-waves/page.tsx",
      "app/athlete/[slug]/page.tsx",
      "components/Forms.tsx",
      "components/SponsorsPitch.tsx",
      "components/SponsorsView.tsx",
      "components/AboutManifesto.tsx",
      "components/SubrankingsBuilder.tsx",
      "components/CreateSubranking.tsx",
      "app/audit/page.tsx",
      "app/sign-up/page.tsx",
      "app/sign-in/page.tsx",
      "app/how-it-works/page.tsx",
      "components/HowItWorksGuide.tsx",
      "app/rules/page.tsx",
      "components/pt/audience.tsx",
    ]) {
      expect(read(file), file).not.toContain("<DraftTag");
      expect(read(file), file).not.toContain("data-testid=\"draft-tag\"");
    }
  });

  it("sends a new surfer to /my-waves and explains the 3-for-1 cycle", () => {
    expect(SIGNUP_WELCOME_PATH).toBe("/my-waves?welcome=1");
    expect(read("app/actions/first-access.ts")).toContain('redirect((await getLocale()) === "pt" ? "/pt" : "/")');
    expect(read("app/actions/auth.ts")).not.toContain('signedInDestination(createdUser, "/judge")');
    const en = signupWelcome("en");
    const pt = signupWelcome("pt");
    expect(en.submit).toBe("Submit wave");
    expect(en.judge).toBe("Judge waves");
    expect(en.body).toContain("Every 3 judgments unlock 1 submission");
    expect(pt.submit).toBe("Enviar onda");
    expect(pt.judge).toBe("Julgar ondas");
    expect(pt.body).toContain("A cada 3 julgamentos, 1 envio é liberado");
    expect(read("app/my-waves/page.tsx")).toContain('data-testid="signup-welcome"');
  });

  it("renders /pt/verify in Portuguese", () => {
    expect(hasPortuguesePage("/verify")).toBe(true);
    expect(ptEquivalent("/verify")).toBe("/pt/verify");
    expect(englishOnlyBody("/verify")).toBe(false);
    expect(read("app/pt/verify/page.tsx")).toContain('from "../../verify/page"');
    const html = renderToStaticMarkup(createElement(VerifyArticle, { locale: "pt", openings: [] }));
    expect(html).toContain("Conferir um voto");
    expect(html).toContain("linha canônica");
    expect(html).toContain("Hash de um voto");
    expect(html).not.toContain("Check a vote");
    expect(html).not.toContain("Hash one vote");
  });
});
