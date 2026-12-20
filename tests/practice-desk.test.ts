import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/practice", useRouter: () => ({ refresh: () => undefined }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: unknown }) =>
    createElement("a", { href, ...props }, children as never),
}));
vi.mock("@/app/actions/desktop", () => ({ finishPractice: async () => undefined }));
vi.mock("@/components/desktop/PairwiseStage", () => ({ PairwiseStage: () => null }));

import { PracticeDesk } from "@/components/desktop/PracticeDesk";

const clips = [
  { id: "in", src: "/media/showcase/pool?id=in" },
  { id: "a", src: "/media/showcase/pool?id=a" },
  { id: "b", src: "/media/showcase/pool?id=b" },
];

describe("practice stacked reference clips", () => {
  it("renders each reference clip with controls, manual playback, metadata preload, and a poster seek", () => {
    const html = renderToStaticMarkup(createElement(PracticeDesk, { locale: "en", clips }));
    expect(html).toContain('data-testid="practice-desk"');
    expect(html).toContain('data-testid="leave-for-later"');
    expect(html).toContain("Leave for later");
    expect(html).toContain('href="/"');
    expect(html).toContain("block aspect-video w-full");
    expect(html).toContain('src="/media/showcase/pool?id=a#t=0.1"');
    expect(html).toContain('src="/media/showcase/pool?id=b#t=0.1"');
    expect(html).toContain("controls");
    expect(html).toContain('preload="metadata"');
    expect(html).not.toMatch(/scaleX\(\s*-1|rotateY\(180/);
  });

  it("keeps the StackFeed playback contract on the source", () => {
    const desk = readFileSync("components/desktop/PracticeDesk.tsx", "utf8");
    const feed = readFileSync("components/StackFeed.tsx", "utf8");
    expect(desk).toContain("controls");
    expect(desk).toContain("manual");
    expect(desk).toContain('preload="metadata"');
    expect(desk).toContain("#t=0.1");
    expect(desk).toContain("block aspect-video w-full");
    expect(feed).toContain("controls");
    expect(feed).toContain("manual");
    expect(feed).toContain("#t=0.1");
    expect(desk).not.toMatch(/h-20 w-full object-cover/);
  });
});
