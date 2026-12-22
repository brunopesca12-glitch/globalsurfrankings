import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { HowItWorksGuide } from "@/components/HowItWorksGuide";

vi.mock("next/navigation", () => ({ usePathname: () => "/how-it-works" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { ...props, href }, children),
}));

const count = (text: string, needle: string) => text.split(needle).length - 1;

describe("/how-it-works (approved mockup 22/12)", () => {
  const src = readFileSync("app/how-it-works/page.tsx", "utf8");
  const guide = readFileSync("components/HowItWorksGuide.tsx", "utf8");
  const html = renderToStaticMarkup(createElement(HowItWorksGuide, { signedIn: false }));

  it("rebuilds the didactic page from the approved mockup, without the review banner", () => {
    expect(src).toContain("HowItWorksGuide");
    expect(html).toContain("The best wave wins.");
    expect(html).toContain("Every week is a full contest.");
    expect(html).toContain("A wave receives a place, not a score.");
    expect(html).toContain("Seventeen modalities: 13 Ocean + 4 Pool.");
    expect(html).toContain("One wave enters one modality.");
    expect(html).toContain("Global Surfer of the Year.");
    expect(html).toContain("Six divisions, men");
    expect(html).toContain("Surfers judge surfers.");
    expect(html).toContain("Every surf fan.");
    expect(html).toContain("One judge, one college");
    expect(html).toContain("Spots &amp; Crews.");
    expect(html).toContain("Watch how it works · 60 s");
    expect(html).not.toContain("REVIEW MOCKUP");
    expect(html).not.toContain("not live");
    expect(html).not.toContain("Season World Ranking");
    expect(html).not.toContain("Pool Ride");
    expect(html).not.toMatch(/crown/i);
  });

  it("keeps each official video exactly once and uses the real judging and sub-ranking captures", () => {
    expect(count(html, "youtube-nocookie.com/embed/usqp0f6_xaw")).toBe(1);
    expect(count(html, "youtube-nocookie.com/embed/6Z91uSAVOD0")).toBe(1);
    expect(html).toContain("live-judge-1-place-pool-tube.png");
    expect(html).toContain("live-judge-2-picked-place-pool-tube.png");
    expect(html).toContain("GSR_Subrankings_Publico.png");
    expect(html).toContain("GSR_Subrankings_Logado.png");
    expect(html).toContain("home-modalities-menu.png");
    expect(html).toContain("spot-pipeline-crop.png");
    expect(html).toContain("crew-carioca-crop.png");
    expect(html).toContain("The leaderboard on staging: Global Surfer of the Year, the 13 Ocean modalities and the 4 Pool modalities; below, the divisions and the country filter.");
    expect(html).toContain("A Spot page on staging:");
    expect(html).toContain("A Crew page on staging:");
    expect(html).toContain("The current “Watch how it works · 60 s” video, kept as is.");
    expect(html).toContain("How Judging Works · youtube.com/6Z91uSAVOD0");
    expect(html).not.toContain("Open the #pipeline Spot");
    expect(html).not.toContain("Open the #carioca Crew");
    expect(guide).toContain("/how-it-works/live-judge-1-place-pool-tube.png");
    expect(guide).toContain("/how-it-works/live-judge-2-picked-place-pool-tube.png");
    expect(guide).toContain("/how-it-works/GSR_Subrankings_Publico.png");
    expect(guide).toContain("/how-it-works/GSR_Subrankings_Logado.png");
    expect(guide).toContain("/how-it-works/home-modalities-menu.png");
    expect(guide).toContain("/how-it-works/spot-pipeline-crop.png");
    expect(guide).toContain("/how-it-works/crew-carioca-crop.png");
    expect(html).toContain("Compare with the neighbours.");
    expect(html).toContain("Confirm the place.");
    expect(guide).not.toMatch(/scaleX|rotateY|hflip|vflip/);
    expect(html).not.toMatch(/scaleX|rotateY|hflip|vflip/);
  });

  it("keeps the 18+ badge and drops the inline 18+. from the paddle-in and tow-in cards", () => {
    const card = (name: string) => {
      const start = html.indexOf(`>${name}`);
      expect(start, name).toBeGreaterThan(-1);
      const end = html.indexOf("</article>", start);
      return html.slice(start, end);
    };
    const paddle = card("Big Wave Paddle-In");
    const tow = card("Big Wave Tow-In");
    const step = card("Step-Off Tube");
    expect(paddle).toContain("18+");
    expect(tow).toContain("18+");
    expect(step).toContain("18+");
    expect(paddle).toContain("The biggest wave caught by paddling. No tow-in. Judged on size and commitment.");
    expect(tow).toContain("The biggest wave caught on a tow. Judged on size and commitment.");
    expect(step).toContain("A tube entered from a tow rope or a ski step-off. Judged on depth, time inside, the exit and the risk.");
    expect(paddle).not.toContain("No tow-in. 18+.");
    expect(tow).not.toContain("on a tow. 18+.");
    expect(paddle.replace(/18\+/g, "")).not.toContain("18+");
    expect(tow).not.toMatch(/tow\. 18\+/);
    expect(readFileSync("lib/catalogue.ts", "utf8")).toContain("No tow-in. 18+. Judged on size and commitment.");
    expect(readFileSync("lib/catalogue.ts", "utf8")).toContain("The biggest wave caught on a tow. 18+. Judged on size and commitment.");
  });

  it("does not add a Portuguese how-it-works page in this package", () => {
    expect(readFileSync("app/pt/how-it-works/page.tsx", "utf8")).toContain("PtHowItWorks");
    expect(readFileSync("components/pt/audience.tsx", "utf8")).not.toContain("Sete títulos");
    expect(readFileSync("components/pt/audience.tsx", "utf8")).toContain("Dezessete modalidades");
  });
});
