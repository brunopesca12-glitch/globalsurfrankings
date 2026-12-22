import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { MyWaveMedia } from "@/components/owner/MyWaveMedia";
import { envelopeCaption } from "@/lib/envelope";
import { myWaveCopy, myWaveDownload, myWavePlayback, myWaveStatusKind } from "@/lib/my-wave";
import {
  MAX_PROFILE_SUBRANKINGS,
  planSubRankingCreate,
  similarSubRankings,
  subRankingKey,
  withSubRanking,
} from "@/lib/subranking-create";
import { canonicalSubRanking } from "@/lib/subranking-picks";

vi.mock("next/navigation", () => ({ usePathname: () => "/my-waves", useRouter: () => ({ refresh: () => undefined }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { ...props, href }, children),
}));

const src = (path: string) => readFileSync(path, "utf8");

const caption = envelopeCaption({ themeName: "Pool Ride", category: "OPEN", sex: "M", displayName: "Test Surfer", spot: "Test Pool" });
const base = { id: "ent1", videoUrl: "https://video.gsr.surf/demo/test.mp4" };

function render(entry: { status: "SUBMITTED" | "PLACED"; reviewStatus: "CLEAR" | "PENDING_REVIEW" }, envelopedPath: string | null, locale: "en" | "pt" = "en") {
  return renderToStaticMarkup(
    createElement(MyWaveMedia, { locale, entry: { ...base, ...entry }, slug: "test-surfer", title: "Test Surfer · Pool Ride", caption, envelopedPath }),
  );
}

describe("My Waves: status", () => {
  it("maps the two entry states to Bruno's two labels, and a desk hold to 'In review'", () => {
    expect(myWaveStatusKind({ status: "SUBMITTED", reviewStatus: "CLEAR" })).toBe("awaiting");
    expect(myWaveStatusKind({ status: "PLACED", reviewStatus: "CLEAR" })).toBe("ranked");
    expect(myWaveStatusKind({ status: "SUBMITTED", reviewStatus: "PENDING_REVIEW" })).toBe("in-review");
    expect(myWaveCopy("en").status.awaiting).toBe("Awaiting judges");
    expect(myWaveCopy("en").status.ranked).toBe("Judged, ranked");
  });
});

describe("My Waves: the enveloped wave, watchable as often as wanted", () => {
  it("a cleared wave whose envelope is still rendering says so, with no CSS stand-in and no dead download (Bruno 12/12 16:15)", () => {
    const html = render({ status: "SUBMITTED", reviewStatus: "CLEAR" }, null);
    expect(html).toContain('data-status="awaiting"');
    expect(html).toContain("Awaiting judges");
    expect(html).not.toContain("Awaiting for judges");
    expect(html).toContain('data-testid="my-wave-preparing"');
    expect(html).toContain("Your enveloped wave is being prepared.");
    expect(html).not.toContain("<video");
    expect(html).not.toContain("my-wave-envelope-preview");
    expect(html).not.toContain('data-testid="my-wave-download"');
    expect(html).toContain('data-testid="my-wave-download-waiting"');
    expect(render({ status: "SUBMITTED", reviewStatus: "CLEAR" }, "rendering:0000000000001")).toContain('data-testid="my-wave-preparing"');
  });

  it("a cleared wave with its envelope shows the player and the status", () => {
    const html = render({ status: "SUBMITTED", reviewStatus: "CLEAR" }, "enveloped/ent1-x.mp4");
    expect(html).toContain("<video");
    expect(html).toContain("controls");
    expect(html).toContain("Watch it as many times as you like.");
  });

  it("plays the rendered envelope when there is one, never the preview overlay", () => {
    const html = render({ status: "SUBMITTED", reviewStatus: "CLEAR" }, "enveloped/ent1.mp4");
    expect(html).toContain('src="/media/entries/ent1/enveloped"');
    expect(html).not.toContain("my-wave-envelope-preview");
    expect(myWavePlayback({ entryId: "ent1", original: base.videoUrl, envelopedPath: "enveloped/ent1.mp4", status: "awaiting" })).toMatchObject({ kind: "enveloped" });
  });

  it("a wave the desk is still checking shows no player", () => {
    const html = render({ status: "SUBMITTED", reviewStatus: "PENDING_REVIEW" }, null);
    expect(html).toContain("In review");
    expect(html).not.toContain("<video");
    expect(myWavePlayback({ entryId: "ent1", original: base.videoUrl, envelopedPath: null, status: "in-review" })).toEqual({ kind: "none" });
  });

  it("only an enveloped/ path counts as an envelope", () => {
    for (const bad of ["waves/x.mp4", "enveloped/../x.mp4", "enveloped//x.mp4", "", null, undefined]) {
      expect(myWavePlayback({ entryId: "e", original: base.videoUrl, envelopedPath: bad, status: "awaiting" }).kind).toBe("preparing");
    }
  });
});

describe("My Waves: DOWNLOAD / POST after ranked", () => {
  it("ranked with an enveloped file: a direct DOWNLOAD / POST button that downloads the file, no Instagram posting", () => {
    const html = render({ status: "PLACED", reviewStatus: "CLEAR" }, "enveloped/ent1.mp4");
    expect(html).toContain("Judged, ranked");
    expect(html).toContain('data-testid="my-wave-download"');
    expect(html).toContain("DOWNLOAD / POST");
    expect(html).toContain('href="/media/entries/ent1/enveloped?download=1"');
    expect(html).toContain('download="gsr-test-surfer-ent1.mp4"');
    expect(html).toContain('data-testid="my-wave-download-caption"');
    expect(html).toContain("Test Surfer");
    expect(html).toContain("Test Pool");
    expect(html).toContain("GSR does not post for you");
    expect(html).toContain("Share on Instagram");
    expect(html).not.toMatch(/instagram\.com|graph\.facebook/i);
  });

  it("ranked without a rendered file says so instead of offering a dead button", () => {
    const html = render({ status: "PLACED", reviewStatus: "CLEAR" }, null);
    expect(html).toContain('data-testid="my-wave-download-waiting"');
    expect(html).not.toContain('data-testid="my-wave-download"');
  });

  it("the owner downloads an enveloped wave before it is judged, and waits while the file is still rendering", () => {
    expect(myWaveDownload({ entryId: "e", slug: "s", status: "awaiting", envelopedPath: "enveloped/e.mp4" })).toEqual({
      kind: "ready",
      href: "/media/entries/e/enveloped?download=1",
      fileName: "gsr-s-e.mp4",
    });
    expect(myWaveDownload({ entryId: "e", slug: "s", status: "in-review", envelopedPath: "enveloped/e.mp4" }).kind).toBe("ready");
    expect(myWaveDownload({ entryId: "e", slug: "s", status: "awaiting", envelopedPath: null })).toEqual({ kind: "waiting" });
    expect(myWaveDownload({ entryId: "e", slug: "s", status: "in-review", envelopedPath: "rendering:1" })).toEqual({ kind: "waiting" });
  });

  it("speaks Portuguese", () => {
    const html = render({ status: "PLACED", reviewStatus: "CLEAR" }, "enveloped/ent1.mp4", "pt");
    expect(html).toContain("Julgada, ranqueada");
    expect(html).toContain("BAIXAR / POSTAR");
    expect(html).toContain("Compartilhar no Instagram");
  });
});

describe("My Waves: judges keep the original; menu; routes", () => {
  it("no judge-facing file reads the enveloped copy", () => {
    for (const file of ["lib/judge-video.ts", "app/judge/media/[ballotId]/drawn/route.ts", "app/judge/ballot/page.tsx", "lib/judge-queue.ts"]) {
      let text = "";
      try {
        text = src(file);
      } catch {
        continue;
      }
      expect(text, file).not.toMatch(/envelopedPath|envelopedMediaHref|\/enveloped/);
    }
  });

  it("/my-waves is its own page again (no redirect to /athlete/<slug>) and the athlete page no longer carries the waves panel", () => {
    const page = src("app/my-waves/page.tsx");
    expect(page).toContain("<WavesPanel");
    expect(page).not.toContain("redirect(keepPtPath(athletePagePath(athlete.slug), locale))");
    expect(src("app/athlete/[slug]/page.tsx")).not.toContain("<WavesPanel");
    expect(src("app/athlete/[slug]/page.tsx")).toContain("<AthleteProfileView");
    expect(src("app/profile/page.tsx")).toContain("<ProfilePanel");
  });

  it("top menu on the right: My Waves → /my-waves, Submit Wave, then Profile → the public athlete page", () => {
    const header = src("components/Header.tsx");
    expect(header).toContain('const myWavesHref = keepPtPath("/my-waves", locale)');
    expect(header).toContain("athletePagePath(viewer.slug)");
    const mine = header.indexOf('data-testid="header-my-waves"');
    const submit = header.indexOf("{t.submitWave}", mine);
    const profile = header.indexOf("{t.profile}", submit);
    expect(mine).toBeGreaterThan(0);
    expect(submit).toBeGreaterThan(mine);
    expect(profile).toBeGreaterThan(submit);
  });
});

describe("Sub-rankings: creating one", () => {
  const ALL = ["ipanema", "saopaulo", "saquarema", "floripa", "surfclubsp"];

  it("an existing name, however typed (case, accents, '#'), is offered as a join, not created again", () => {
    for (const typed of ["Ipanema", "#IPANEMA", "ipanémà", "##ipanema", "São Paulo", "#SãoPaulo", "sao-paulo"]) {
      const plan = planSubRankingCreate(ALL, typed);
      expect(plan.kind, typed).toBe("exists");
    }
    expect(planSubRankingCreate(ALL, "#IPANEMA")).toEqual({ kind: "exists", tag: "ipanema" });
    expect(canonicalSubRanking(ALL, subRankingKey("#Ipanemá"))).toBe("ipanema");
  });

  it("a similar but different name is only a suggestion: the plan is still 'new'", () => {
    const plan = planSubRankingCreate(ALL, "Ipanemas");
    expect(plan).toMatchObject({ kind: "new", tag: "ipanemas" });
    expect(plan.kind === "new" && plan.similar).toContain("ipanema");
    const sq = planSubRankingCreate(ALL, "saquarem");
    expect(sq.kind === "new" && sq.similar).toContain("saquarema");
  });

  it("a name with nothing like it has no suggestions", () => {
    expect(planSubRankingCreate(ALL, "NorthShoreLocal")).toEqual({ kind: "new", tag: "northshorelocal", similar: [] });
    expect(similarSubRankings(ALL, "xyzzy")).toEqual([]);
  });

  it("a one-surfer sub-ranking starts from an empty list", () => {
    expect(planSubRankingCreate([], "Brand New")).toEqual({ kind: "new", tag: "brandnew", similar: [] });
  });

  it("rejects an empty or out-of-bounds name", () => {
    expect(planSubRankingCreate(ALL, "  #  ")).toEqual({ kind: "invalid", reason: "empty" });
    expect(planSubRankingCreate(ALL, "a")).toEqual({ kind: "invalid", reason: "short" });
    expect(planSubRankingCreate(ALL, "x".repeat(31))).toEqual({ kind: "invalid", reason: "long" });
  });

  it("carries the tag on the profile once, and stops at the profile's own ceiling", () => {
    expect(withSubRanking(["a1"], "b2")).toEqual(["a1", "b2"]);
    expect(withSubRanking(["a1", "b2"], "b2")).toEqual(["a1", "b2"]);
    const full = Array.from({ length: MAX_PROFILE_SUBRANKINGS }, (_, i) => `tag${i}`);
    expect(withSubRanking(full, "new1")).toBeNull();
    expect(withSubRanking(full, "tag3")).toEqual(full);
    expect(src("app/actions/profile.ts")).toContain(`.slice(0, ${MAX_PROFILE_SUBRANKINGS})`);
  });

  it("the page wires the create box into the builder", () => {
    expect(src("components/SubrankingsBuilder.tsx")).toContain("<CreateSubranking");
    expect(src("components/CreateSubranking.tsx")).not.toContain("<DraftTag");
    expect(src("components/CreateSubranking.tsx")).toContain("planSubRankingCreate(allTags, value)");
  });
});

describe("no forbidden words on the new screens", () => {
  it("never writes verifiable / auditable", () => {
    for (const file of ["lib/my-wave.ts", "lib/instagram-share.ts", "lib/subranking-create.ts", "components/owner/MyWaveMedia.tsx", "components/InstagramShare.tsx", "components/CreateSubranking.tsx", "components/YouTubeEmbed.tsx"]) {
      expect(src(file), file).not.toMatch(/verific[aá]vel|audit[aá]vel|verifiable|auditable/i);
    }
  });
});

describe("My Waves card: legacy waiting label (Kai 12/12 16:02)", () => {
  it("the card replaces 'Awaiting verdict' / 'À espera do veredito' with the status text, and shownPlace itself is unchanged", async () => {
    const { shownPlace } = await import("@/lib/format");
    expect(shownPlace({ place: null, points: 0 })).toBe("Awaiting verdict");
    expect(shownPlace({ place: null, points: 0 }, "pt")).toBe("À espera do veredito");
    const panel = src("components/owner/WavesPanel.tsx");
    expect(panel).toContain("place === shownPlace({ place: null, points: 0 }, locale) ? myWaveCopy(locale).status.awaiting : place");
    expect(myWaveCopy("en").status.awaiting).toBe("Awaiting judges");
    expect(myWaveCopy("pt").status.awaiting).toBe("Aguardando os juízes");
  });
});
