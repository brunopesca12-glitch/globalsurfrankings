import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { categoryLabel, divisionLabel, leaderboardDivisionLabel } from "@/lib/category";
import { rankingDivisions } from "@/lib/ranking-divisions";
import { DENSE_MAX_FRAMES, VISION_SAMPLE_COUNT, ffmpegPath } from "@/lib/video-frames";
import { VISION_FRAME_COUNT } from "@/lib/vision";
import { envelopeArgs, renderEnvelope } from "@/lib/envelope-render";
import { envelopeSpecForEntry } from "@/lib/envelope-spec";
import {
  classifyPcm,
  publicOriginalAllowed,
  publishedAudioMustStay,
  readAudioVerdict,
  shouldMutePublishedAudio,
} from "@/lib/publication-audio";
import { ART5_EN } from "@/lib/constitution-text";
import { envelopeNeeded } from "@/lib/envelope-job";
import { publicPlayback } from "@/lib/envelope";

function pcmFrom(kind: "sea" | "voice" | "silence", seconds = 1.2): Int16Array {
  const rate = 16_000;
  const n = Math.floor(rate * seconds);
  const out = new Int16Array(n);
  for (let i = 0; i < n; i += 1) {
    if (kind === "silence") out[i] = 0;
    else if (kind === "sea") out[i] = Math.round((Math.random() * 2 - 1) * 6000);
    else {
      const t = i / rate;
      const hz = 140 + 30 * Math.sin(2 * Math.PI * 3 * t);
      const sample = 0.35 * Math.sin(2 * Math.PI * hz * t) + 0.15 * Math.sin(2 * Math.PI * hz * 2 * t);
      out[i] = Math.round(sample * 32767);
    }
  }
  return out;
}

describe("60 s checks", () => {
  it("compares a 60 s clip at 60 fps and samples densely enough for a short tube", () => {
    expect(DENSE_MAX_FRAMES).toBeGreaterThanOrEqual(60 * 60);
    expect(VISION_SAMPLE_COUNT).toBe(40);
    expect(VISION_FRAME_COUNT).toBe(40);
  });
});

describe("public division labels", () => {
  it("uses Grandmasters 50+ and Kahuna 60+ in English and Portuguese", () => {
    expect(categoryLabel("MASTERS_50")).toBe("Grandmasters 50+");
    expect(categoryLabel("MASTERS_60")).toBe("Kahuna 60+");
    expect(categoryLabel("MASTERS_50", "pt")).toBe("Grandmasters 50+");
    expect(categoryLabel("MASTERS_60", "pt")).toBe("Kahuna 60+");
    expect(leaderboardDivisionLabel("MASTERS_50")).toBe("Grandmasters 50+");
    expect(divisionLabel("MASTERS_50", "M")).toBe("Grandmasters 50+ men");
    expect(divisionLabel("MASTERS_60", "W")).toBe("Kahuna 60+ women");
    expect(divisionLabel("MASTERS_50", "M", "pt")).toBe("Grandmasters 50+ masculino");
    expect(divisionLabel("MASTERS_60", "W", "pt")).toBe("Kahuna 60+ feminino");
    expect(rankingDivisions("en").map((item) => item.label)).toContain("Grandmasters 50+ men");
    expect(rankingDivisions("pt").map((item) => item.label)).toContain("Kahuna 60+ feminino");
  });

  it("uses the display names on the public rules, terms, and guide copy", () => {
    const files = [
      "app/rules/page.tsx",
      "components/SurfersGuide.tsx",
      "components/pt/audience.tsx",
      "app/terms/page.tsx",
      "components/pt/Pages.tsx",
      "components/HomeExplainer.tsx",
    ];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      expect(text).toContain("Grandmasters 50+");
      expect(text).toContain("Kahuna 60+");
      expect(text).not.toMatch(/Masters 40\+, 50\+, 60\+/);
    }
    expect(readFileSync("components/SurfersGuide.tsx", "utf8")).toContain("up to {maxLabel}");
    expect(readFileSync("components/pt/audience.tsx", "utf8")).toContain("{maxLabel}");
  });

  it("leaves Constitution Art. 5 named 50+ and 60+", () => {
    expect(ART5_EN).toContain("Open, Masters 40+, 50+, 60+, sub-18 and sub-15");
    expect(ART5_EN).not.toContain("Grandmasters");
    expect(ART5_EN).not.toContain("Kahuna");
  });
});

describe("envelope cover follows the stored modality", () => {
  it("keeps Pool Tube of the Week for a Pool Tube wave", () => {
    const spec = envelopeSpecForEntry({
      themeSlug: "pool-tube",
      isoYear: 2026,
      isoWeek: 50,
      seasonVintage: 2026,
      seasonStartsOn: "2026-12-01",
      coverReading: { tube: "no", stance: "frontside" },
    });
    expect(spec.cover.title).toBe("Pool Tube of the Week");
  });

  it("does not re-render a stored envelope on download or on a later visit", () => {
    const route = readFileSync("app/media/entries/[id]/enveloped/route.ts", "utf8");
    expect(route).not.toContain("reEnvelopeBatch");
    expect(route).toContain("Download does not re-render or replace a file that is already stored.");
    expect(envelopeNeeded("enveloped/cmx9a0buk001ymk7htmrs4tz5-read15-cv-pool-frontside-lines-abc.mp4", Date.now())).toBe(false);
    expect(envelopeNeeded("enveloped/cmxgv630l0001mj028giwrgi3-read15-abc.mp4", Date.now())).toBe(false);
    expect(envelopeNeeded(null, Date.now())).toBe(true);
  });
});

describe("judge report for a wave that does not fit the modality", () => {
  it("keeps the existing Report this wave control and sends the wave to desk review", () => {
    const queue = readFileSync("components/desktop/JudgeQueue.tsx", "utf8");
    expect(queue).toContain("Report this wave");
    expect(queue).toContain("Denunciar esta onda");
    expect(queue).toContain("Doesn't fit this modality");
    expect(queue).toContain("Não cabe nesta modalidade");
    expect(queue).toContain('data-testid="judge-does-not-fit"');
    expect(queue).toContain('name="reason" value="does-not-fit"');
    const action = readFileSync("app/actions/desktop.ts", "utf8");
    expect(action).toContain('reason === "does-not-fit"');
    expect(action).toContain('reviewStatus: "PENDING_REVIEW"');
    expect(action).toContain('modalityNote: "Doesn\'t fit this modality"');
    const review = readFileSync("app/admin/review/page.tsx", "utf8");
    expect(review).toContain('where: { reviewStatus: "PENDING_REVIEW" }');
    expect(review).toContain("status.note");
  });
});

describe("publication audio", () => {
  it("keeps sea noise and silence, and mutes voice or an uncertain reading", () => {
    expect(classifyPcm(pcmFrom("sea"))).toBe("sea");
    expect(classifyPcm(pcmFrom("silence"))).toBe("silent");
    expect(classifyPcm(pcmFrom("voice"))).toBe("voice");
    expect(shouldMutePublishedAudio("sea")).toBe(false);
    expect(shouldMutePublishedAudio("silent")).toBe(false);
    expect(shouldMutePublishedAudio("none")).toBe(false);
    expect(shouldMutePublishedAudio("voice")).toBe(true);
    expect(shouldMutePublishedAudio("uncertain")).toBe(true);
  });

  it("does not mute Bruno's already published wave", () => {
    expect(publishedAudioMustStay("cmxgv630l0001mj028giwrgi3")).toBe(true);
    expect(publishedAudioMustStay("some-new-wave")).toBe(false);
  });

  it("does not serve a new wave's voiced original while its envelope is pending", () => {
    const created = new Date("2026-12-23T17:00:00.000Z");
    expect(
      publicOriginalAllowed({ entryId: "new-wave", createdAt: created, enveloped: false }),
    ).toBe(false);
    expect(publicPlayback("new-wave", false, "/media/entries/new-wave", false).src).toBeNull();
    expect(
      publicOriginalAllowed({
        entryId: "old-wave",
        createdAt: new Date("2026-12-01T00:00:00.000Z"),
        enveloped: false,
      }),
    ).toBe(true);
    expect(
      publicOriginalAllowed({
        entryId: "cmxgv630l0001mj028giwrgi3",
        createdAt: created,
        enveloped: false,
      }),
    ).toBe(true);
    const route = readFileSync("app/media/entries/[id]/route.ts", "utf8");
    expect(route).toContain("displayedSha256");
    expect(route).not.toContain("publicOriginalAllowed");
    const ranking = readFileSync("app/ranking/page.tsx", "utf8");
    expect(ranking).toContain("publicOriginalAllowed");
    const sub = readFileSync("app/media/entries/[id]/enveloped/route.ts", "utf8");
    expect(sub).toContain("publishedEnvelopeShouldMute");
    expect(sub).toContain("muteAudio");
  });

  it("renders a new publication mute when the soundtrack is voice, and leaves the source bytes alone", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "gsr-voice-mute-"));
    try {
      const src = path.join(dir, "voice.mp4");
      execFileSync(ffmpegPath(), [
        "-hide_banner", "-loglevel", "error", "-y",
        "-f", "lavfi", "-i", "color=c=0x808080:s=320x240:r=30:d=1.2",
        "-f", "lavfi", "-i", "sine=frequency=160:sample_rate=48000:duration=1.2",
        "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", src,
      ]);
      const bytes = new Uint8Array(readFileSync(src));
      const before = Buffer.from(bytes).toString("hex");
      const verdict = await readAudioVerdict(bytes);
      expect(["voice", "uncertain"]).toContain(verdict);
      const muted = await renderEnvelope(
        bytes,
        { title: "Pool Tube · Men's Open", tag: "POOL TUBE · MEN'S OPEN", name: "Test", spot: "Pool" },
        { cover: { title: "Pool Tube of the Week", week: 1, season: 2026 } },
        { preset: "ultrafast", muteAudio: true },
      );
      expect(Buffer.from(bytes).toString("hex")).toBe(before);
      const args = envelopeArgs(
        { cover: "c.png", source: "s.mp4", bug: "b.png", back: "k.png", caption: "a.png" },
        { duration: 1.2, fps: 30, hasAudio: true },
        "out.mp4",
        "ultrafast",
        true,
      );
      expect(args.join(" ")).toContain("anullsrc");
      const raw = execFileSync(ffmpegPath(), ["-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-vn", "-ac", "1", "-ar", "8000", "-f", "s16le", "pipe:1"], {
        input: Buffer.from(muted.bytes),
        maxBuffer: 20 * 1024 * 1024,
      });
      const samples = new Int16Array(raw.buffer, raw.byteOffset, Math.floor(raw.byteLength / 2));
      const peak = samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
      expect(peak).toBeLessThan(400);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);
});
