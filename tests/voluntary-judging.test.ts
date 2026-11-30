import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { THEMES } from "@/lib/catalogue";
import { decideEntry } from "@/lib/entry-rules";

const tube = THEMES.find((theme) => theme.slug === "best-tube")!;

describe("judging does not gate a wave", () => {
  it("accepts an entry with no judging field", () => {
    expect(
      decideEntry({
        environment: "OCEAN",
        theme: tube,
        category: "OPEN",
        existingWeeks: [],
        isoYear: 2027,
        isoWeek: 1,
        today: "2027-01-04",
        videoUrl: "https://video.gsr.surf/demo/wave",
      }),
    ).toEqual({ ok: true, tollCents: 0 });
  });

  it("keeps the duty gate out of entry, Monday, and the queue", () => {
    const files = [
      "lib/entry-rules.ts",
      "lib/verdict.ts",
      "lib/tribunal.ts",
      "lib/constitution.ts",
      "lib/judge-queue.ts",
      "app/actions/entry.ts",
    ];
    const source = files.map((file) => readFileSync(file, "utf8")).join("\n");
    expect(source).not.toContain("dutyIsCurrent");
    expect(source).not.toContain("dutyCurrent");
    expect(source).not.toContain("WEEKLY_JUDGING_BALLOTS");
    expect(source).not.toContain('code: "DUTY"');
    expect(readFileSync("lib/verdict.ts", "utf8")).not.toContain("blocked");
  });
});
