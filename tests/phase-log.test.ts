import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { phaseLog, thrownOutcome } from "@/lib/phase-log";

function clock(...times: number[]) {
  let i = 0;
  return () => times[Math.min(i++, times.length - 1)]!;
}

describe("phase log", () => {
  it("prints one line with each phase and the total", () => {
    const lines: string[] = [];
    const log = phaseLog("judge/ballot", clock(0, 40, 140, 150), (line) => lines.push(line));
    log.mark("auth");
    log.mark("queue");
    log.done();
    log.done("again");
    expect(lines).toEqual(["phase judge/ballot ok auth=40 queue=100 total=150"]);
  });

  it("keeps an outcome set earlier", () => {
    const lines: string[] = [];
    const log = phaseLog("placeWaveState", clock(0, 5, 9), (line) => lines.push(line));
    log.mark("auth");
    log.outcome("sealed");
    log.done();
    expect(lines[0]).toBe("phase placeWaveState sealed auth=5 total=9");
  });

  it("names Next redirects as redirects, not errors", () => {
    expect(thrownOutcome({ digest: "NEXT_REDIRECT;replace;/judge;307;" })).toBe("redirect");
    expect(thrownOutcome(new Error("boom"))).toBe("error");
  });

  it("labels and phase names are fixed words, never request data", () => {
    const files = [
      "app/actions/ballot.ts",
      "app/actions/auth.ts",
      "app/actions/judge-home.ts",
      "app/judge/ballot/page.tsx",
      "app/judge/welcome/page.tsx",
      "app/judge/media/[ballotId]/[side]/route.ts",
      "app/judge/media/stack/[entryId]/route.ts",
    ];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      const calls = [...source.matchAll(/(?:timed|phaseLog|log\.mark)\(([^,)]*)/g)].map((m) => m[1]!.trim());
      expect(calls.length, file).toBeGreaterThan(0);
      for (const arg of calls) expect(arg, `${file}: ${arg}`).toMatch(/^"[a-zA-Z/]+"$/);
    }
  });
});

describe("remux keeps the moov atom at the front", () => {
  it("passes +faststart to ffmpeg and still copies the streams", () => {
    const source = readFileSync("lib/strip-metadata.ts", "utf8");
    expect(source).toContain('"-movflags",\n      "+faststart",');
    expect(source).toContain('"-c",\n      "copy",');
    expect(source).toContain('"-map_metadata",\n      "-1",');
  });
});
