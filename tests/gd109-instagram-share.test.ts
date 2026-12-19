import { describe, expect, it, vi } from "vitest";
import { athleteCardShareFileName, athleteCardSharePath, shareAthleteCard } from "@/lib/athlete-card-share";

function pngResponse() {
  return new Response(new Uint8Array([137, 80, 78, 71]), {
    status: 200,
    headers: { "content-type": "image/png" },
  });
}

describe("GD-109 Instagram share with download fallback", () => {
  it("names post and story files with handle, week, and format", () => {
    expect(athleteCardShareFileName("thiago-lemos", 3, "post")).toBe("gsr-thiago-lemos-w3-post.png");
    expect(athleteCardShareFileName("thiago-lemos", 3, "story")).toBe("gsr-thiago-lemos-w3-story.png");
    expect(athleteCardSharePath("thiago-lemos", "post", "en")).toBe("/athlete/thiago-lemos/card.png?format=post");
    expect(athleteCardSharePath("thiago-lemos", "story", "pt")).toBe("/athlete/thiago-lemos/card.png?format=story&lang=pt");
  });

  it("shares the PNG file when the browser can share files", async () => {
    const share = vi.fn(async (_payload: { files?: File[]; title?: string; text?: string }) => undefined);
    const download = vi.fn();
    const result = await shareAthleteCard({
      handle: "thiago-lemos",
      week: 3,
      format: "post",
      locale: "en",
      deps: {
        fetch: async () => pngResponse(),
        navigator: {
          canShare: ({ files }) => Boolean(files?.[0] && files[0].type === "image/png"),
          share,
        },
        download,
      },
    });
    expect(result).toBe("shared");
    expect(share).toHaveBeenCalledTimes(1);
    const shared = share.mock.calls.at(0)?.at(0);
    expect(shared?.files?.[0]?.name).toBe("gsr-thiago-lemos-w3-post.png");
    expect(shared?.files?.[0]?.type).toBe("image/png");
    expect(download).not.toHaveBeenCalled();
  });

  it("ignores AbortError when the share sheet is dismissed", async () => {
    const download = vi.fn();
    const abort = Object.assign(new Error("dismissed"), { name: "AbortError" });
    const result = await shareAthleteCard({
      handle: "thiago-lemos",
      week: 3,
      format: "story",
      locale: "en",
      deps: {
        fetch: async () => pngResponse(),
        navigator: {
          canShare: () => true,
          share: async () => {
            throw abort;
          },
        },
        download,
      },
    });
    expect(result).toBe("aborted");
    expect(download).not.toHaveBeenCalled();
  });

  it("downloads the PNG on desktop or when file share is unavailable", async () => {
    const download = vi.fn();
    const result = await shareAthleteCard({
      handle: "thiago-lemos",
      week: 3,
      format: "post",
      locale: "en",
      deps: {
        fetch: async () => pngResponse(),
        navigator: {},
        download,
      },
    });
    expect(result).toBe("downloaded");
    expect(download).toHaveBeenCalledTimes(1);
    expect(download.mock.calls[0]?.[0]?.name).toBe("gsr-thiago-lemos-w3-post.png");
  });

  it("falls back to download when share fails with a non-AbortError", async () => {
    const download = vi.fn();
    const result = await shareAthleteCard({
      handle: "thiago-lemos",
      week: 3,
      format: "story",
      locale: "pt",
      deps: {
        fetch: async () => pngResponse(),
        navigator: {
          canShare: () => true,
          share: async () => {
            throw new Error("share failed");
          },
        },
        download,
      },
    });
    expect(result).toBe("downloaded");
    expect(download.mock.calls[0]?.[0]?.name).toBe("gsr-thiago-lemos-w3-story.png");
  });
});
