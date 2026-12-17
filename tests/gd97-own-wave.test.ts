import { createElement, type ReactNode } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { InstagramShare } from "@/components/InstagramShare";
import { MyWaveMedia } from "@/components/owner/MyWaveMedia";
import { envelopeCaption } from "@/lib/envelope";
import { instagramShareCopy, runInstagramShare } from "@/lib/instagram-share";
import { myWaveDownload } from "@/lib/my-wave";
import { ownerMayOpenUnplaced, waveFileAudience } from "@/lib/minor-privacy";

vi.mock("next/navigation", () => ({ usePathname: () => "/my-waves", useRouter: () => ({ refresh: () => undefined }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => createElement("a", { ...props, href }, children),
}));

const caption = envelopeCaption({ themeName: "Pool Ride", category: "OPEN", sex: "M", displayName: "Test Surfer", spot: "Test Pool" });

function render(locale: "en" | "pt", status: "SUBMITTED" | "PLACED" = "SUBMITTED") {
  return renderToStaticMarkup(
    createElement(MyWaveMedia, {
      locale,
      entry: { id: "ent1", status, reviewStatus: "CLEAR", videoUrl: "https://video.gsr.surf/demo/test.mp4" },
      slug: "test-surfer",
      title: "Test Surfer · Pool Ride",
      caption,
      envelopedPath: "enveloped/ent1.mp4",
    }),
  );
}

describe("own-wave download before judging", () => {
  it("offers the enveloped file to the owner while the wave is still awaiting judges", () => {
    expect(myWaveDownload({ entryId: "ent1", slug: "test-surfer", status: "awaiting", envelopedPath: "enveloped/ent1.mp4" })).toEqual({
      kind: "ready",
      href: "/media/entries/ent1/enveloped?download=1",
      fileName: "gsr-test-surfer-ent1.mp4",
    });
    const html = render("en");
    expect(html).toContain('data-status="awaiting"');
    expect(html).toContain('data-testid="my-wave-download"');
    expect(html).toContain('href="/media/entries/ent1/enveloped?download=1"');
    expect(myWaveDownload({ entryId: "ent1", slug: "test-surfer", status: "awaiting", envelopedPath: null })).toEqual({ kind: "waiting" });
  });

  it("blocks everyone except the owner and an admin from a pending wave's enveloped file", () => {
    expect(waveFileAudience({ placed: false, publicVideo: true, ownerId: "owner", viewerId: "owner", viewerRole: "ATHLETE" })).toBe("private");
    expect(waveFileAudience({ placed: false, publicVideo: true, ownerId: "owner", viewerId: "other", viewerRole: "ATHLETE" })).toBe("hidden");
    expect(waveFileAudience({ placed: false, publicVideo: true, ownerId: "owner", viewerId: null })).toBe("hidden");
    expect(waveFileAudience({ placed: false, publicVideo: true, ownerId: "owner", viewerId: "desk", viewerRole: "ADMIN" })).toBe("private");
    expect(waveFileAudience({ placed: true, publicVideo: true, ownerId: "owner", viewerId: null })).toBe("public");
    expect(ownerMayOpenUnplaced({ viewerId: "owner", ownerId: "owner", viewerRole: "ATHLETE" })).toBe(true);
    expect(ownerMayOpenUnplaced({ viewerId: "other", ownerId: "owner", viewerRole: "ATHLETE" })).toBe(false);
    expect(ownerMayOpenUnplaced({ viewerId: null, ownerId: "owner", viewerRole: "ADMIN" })).toBe(true);

    const route = readFileSync("app/media/entries/[id]/enveloped/route.ts", "utf8");
    expect(route).toContain("waveFileAudience");
    expect(route).toContain("status: true");
    expect(route).toContain('entry.status === "PLACED"');
    const page = readFileSync("app/waves/[id]/page.tsx", "utf8");
    expect(page).toContain("getWaveForOwner");
    expect(page).toContain("ownerMayOpenUnplaced");
    expect(page).toContain('testId="watch-instagram"');
    expect(page).not.toMatch(/\bhflip\b|\bvflip\b|\btranspose\b/);
  });
});

describe("Share on Instagram beside download", () => {
  it("renders the English and Portuguese labels next to the download button", () => {
    expect(instagramShareCopy("en").label).toBe("Share on Instagram");
    expect(instagramShareCopy("pt").label).toBe("Compartilhar no Instagram");
    for (const [locale, label] of [
      ["en", "Share on Instagram"],
      ["pt", "Compartilhar no Instagram"],
    ] as const) {
      const html = render(locale);
      const downloadAt = html.indexOf('data-testid="my-wave-download"');
      const shareAt = html.indexOf('data-testid="my-wave-instagram"');
      expect(downloadAt).toBeGreaterThan(0);
      expect(shareAt).toBeGreaterThan(downloadAt);
      expect(html).toContain(label);
    }
    const watch = renderToStaticMarkup(
      createElement(InstagramShare, {
        href: "/media/entries/ent1/enveloped?download=1",
        fileName: "gsr-test-surfer-ent1.mp4",
        locale: "pt",
        testId: "watch-instagram",
        variant: "link",
      }),
    );
    expect(watch).toContain('data-testid="watch-instagram"');
    expect(watch).toContain("Compartilhar no Instagram");
    expect(watch).not.toMatch(/verific[aá]vel|audit[aá]vel|verifiable|auditable|can be checked/i);
  });

  it("shares the file on a phone, stays quiet if the sheet is cancelled, and downloads with a hint on desktop", async () => {
    const share = readFileSync("components/InstagramShare.tsx", "utf8");
    expect(share).toContain("navigator.canShare?.({ files: [videoFile] })");
    expect(share).toContain("navigator.share({ files: [videoFile], title: fileName, text: t.label })");

    let downloads = 0;
    const shared = await runInstagramShare({
      mobile: true,
      file: {} as File,
      canShareFiles: true,
      shareFiles: async () => undefined,
      download: () => {
        downloads += 1;
      },
    });
    expect(shared).toBe("shared");

    const cancelled = await runInstagramShare({
      mobile: true,
      file: {} as File,
      canShareFiles: true,
      shareFiles: async () => {
        const error = new Error("cancel");
        error.name = "AbortError";
        throw error;
      },
      download: () => {
        downloads += 1;
      },
    });
    expect(cancelled).toBe("cancelled");
    expect(downloads).toBe(0);

    const desktop = await runInstagramShare({
      mobile: false,
      file: {} as File,
      canShareFiles: true,
      shareFiles: async () => undefined,
      download: () => {
        downloads += 1;
      },
    });
    const cannot = await runInstagramShare({
      mobile: true,
      file: null,
      canShareFiles: false,
      shareFiles: async () => undefined,
      download: () => {
        downloads += 1;
      },
    });
    expect(desktop).toBe("hint");
    expect(cannot).toBe("hint");
    expect(downloads).toBe(2);
  });
});
