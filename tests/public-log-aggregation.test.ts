import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  AGGREGATION_VERSION,
  aggregate,
  canonicalOutput,
  contestKeyOf,
  insertAtPlace,
  outputSha256,
} from "@/lib/public-log/aggregation";
import { goldenInput, key } from "./public-log-aggregation-input";

describe("gsr-aggregation/1 (Pacote nº 4 instr. 5)", () => {
  it("gives the golden board for a fixed input: insert worst first, holes kept, held waves listed", () => {
    const output = aggregate(goldenInput);
    expect(output.version).toBe(AGGREGATION_VERSION);
    expect(output.boardsAfter[key]).toEqual([
      { entry: "p1", place: 1 },
      { entry: "e1", place: 2 },
      { entry: "p2", place: 3 },
      { entry: "e3", place: 4 },
      { entry: "e2", place: 5 },
      { entry: "p4", place: 7 },
    ]);
    expect(output.held).toEqual([
      { entry: "e4", reason: "held_quorum" },
      { entry: "e5", reason: "held_duty" },
      { entry: "e6", reason: "held_no_place" },
    ]);
    expect(output.placed.map((row) => row.entry)).toEqual(["e2", "e3", "e1"]);
  });

  it("does not depend on input order", () => {
    const shuffled = { ...goldenInput, waves: [...goldenInput.waves].reverse().map((wave) => ({ ...wave, ballots: [...wave.ballots].reverse() })) };
    expect(outputSha256(aggregate(shuffled))).toBe(outputSha256(aggregate(goldenInput)));
  });

  it("gives the same bytes in another process with another time zone and locale", () => {
    const here = canonicalOutput(aggregate(goldenInput));
    const script = `
      import { aggregate, canonicalOutput } from "./lib/public-log/aggregation.ts";
      import { goldenInput } from "./tests/public-log-aggregation-input.ts";
      process.stdout.write(canonicalOutput(aggregate(goldenInput)));
    `;
    for (const [tz, lang] of [["Pacific/Kiritimati", "ja_JP.UTF-8"], ["America/Sao_Paulo", "pt_BR.UTF-8"], ["UTC", "C"]] as const) {
      const out = execFileSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", script], {
        cwd: path.resolve(__dirname, ".."),
        env: { ...process.env, TZ: tz, LANG: lang, LC_ALL: lang },
        encoding: "utf8",
      });
      expect(out).toBe(here);
    }
  });

  it("insertAtPlace keeps holes the way the code always has", () => {
    const board = [{ entry: "a", place: 1 }, { entry: "b", place: 3 }];
    expect(insertAtPlace(board, "x", 2)).toEqual([{ entry: "a", place: 1 }, { entry: "x", place: 2 }, { entry: "b", place: 4 }]);
    // A place past the end is clamped to rows + 1 (2 rows → 3), as verdict.ts clamps before insertAt.
    expect(insertAtPlace(board, "x", 9)).toEqual([{ entry: "a", place: 1 }, { entry: "x", place: 3 }, { entry: "b", place: 4 }]);
    expect(insertAtPlace(board, "x", 1)).toEqual([{ entry: "x", place: 1 }, { entry: "a", place: 2 }, { entry: "b", place: 4 }]);
  });

  it("the procedure's source is pinned: any change must ship as a new AGGREGATION_VERSION", () => {
    const root = path.resolve(__dirname, "..");
    const source = ["lib/public-log/aggregation.ts", "lib/median.ts"].map((file) => readFileSync(path.join(root, file), "utf8")).join("\n");
    expect({ version: AGGREGATION_VERSION, sha256: createHash("sha256").update(source).digest("hex") }).toEqual({
      version: "gsr-aggregation/1",
      sha256: "f32d664af89737b1eae1cacfec562b81f6c3d62c205b64d659b9c207cae07912",
    });
  });
});
