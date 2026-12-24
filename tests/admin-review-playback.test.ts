import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => vi.fn());
const findUnique = vi.hoisted(() => vi.fn());
const serveStoredVideo = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/db", () => ({ prisma: { entry: { findUnique } } }));
vi.mock("@/lib/serve-video", () => ({ serveStoredVideo }));

import { GET } from "@/app/admin/review/media/[id]/route";
import { ReviewWavePlayer } from "@/components/ReviewWavePlayer";

describe("desk review playback", () => {
  beforeEach(() => {
    auth.mockReset();
    findUnique.mockReset();
    serveStoredVideo.mockReset();
  });

  it("puts a controls player on every waiting wave and keeps the verdict buttons", () => {
    const page = readFileSync("app/admin/review/page.tsx", "utf8");
    expect(page).toContain("ReviewWavePlayer");
    expect(page).toContain("ReviewActionForm");
    expect(page).toContain('idle="Mark checked"');
    expect(page).toContain('idle="Remove this wave"');
    expect(page).toContain("RecomputeHashesButton");
    expect(page).toContain('query.error === "blob"');
    expect(page).toContain('query.error === "failed"');
    const player = renderToStaticMarkup(
      createElement(ReviewWavePlayer, {
        entryId: "wave-1",
        videoUrl: "/media/entries/wave-1",
        title: "Review wave",
      }),
    );
    expect(player).toContain("<video");
    expect(player).toContain("controls");
    expect(player).toContain('src="/admin/review/media/wave-1"');
    expect(player).not.toContain("autoplay");
    expect(player).not.toContain("loop");
    expect(player).not.toMatch(/scaleX|hflip|vflip/);
    const form = readFileSync("components/ReviewActionForm.tsx", "utf8");
    expect(form).toContain("useFormStatus");
    expect(form).toContain("Working…");
    expect(form).toContain("disabled={pending}");
  });

  it("hides the review video from anyone who is not a passkey admin", async () => {
    auth.mockResolvedValue(null);
    const anonymous = await GET(new Request("http://localhost/admin/review/media/wave-1"), {
      params: Promise.resolve({ id: "wave-1" }),
    });
    expect(anonymous.status).toBe(404);
    expect(findUnique).not.toHaveBeenCalled();

    auth.mockResolvedValue({ user: { id: "desk-1", role: "ADMIN" } });
    const passwordOnly = await GET(new Request("http://localhost/admin/review/media/wave-1"), {
      params: Promise.resolve({ id: "wave-1" }),
    });
    expect(passwordOnly.status).toBe(404);

    auth.mockResolvedValue({ user: { id: "athlete-1", role: "ATHLETE", amr: "passkey" } });
    const athlete = await GET(new Request("http://localhost/admin/review/media/wave-1"), {
      params: Promise.resolve({ id: "wave-1" }),
    });
    expect(athlete.status).toBe(404);
    expect(serveStoredVideo).not.toHaveBeenCalled();
  });

  it("streams the stored original for a passkey admin and never returns a public cache", async () => {
    auth.mockResolvedValue({ user: { id: "desk-1", role: "ADMIN", amr: "passkey" } });
    findUnique.mockResolvedValue({ id: "wave-1", videoUrl: "/media/entries/wave-1" });
    serveStoredVideo.mockResolvedValue(
      new Response("clip", { status: 200, headers: { "Content-Type": "video/mp4", "Cache-Control": "private, no-store" } }),
    );
    const response = await GET(new Request("http://localhost/admin/review/media/wave-1"), {
      params: Promise.resolve({ id: "wave-1" }),
    });
    expect(response.status).toBe(200);
    expect(serveStoredVideo).toHaveBeenCalledWith("/media/entries/wave-1", null);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(await response.text()).toBe("clip");
  });
});
