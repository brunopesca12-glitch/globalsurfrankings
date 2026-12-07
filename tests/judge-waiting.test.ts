import { describe, expect, it } from "vitest";
import { waitingLine } from "@/lib/judge-waiting";

describe("'N of 8 waiting' on the ballot", () => {
  it("counts the open ballots on the desk out of the weekly queue of 8, EN and PT", () => {
    expect(waitingLine(8, "en")).toBe("8 of 8 waiting");
    expect(waitingLine(1, "en")).toBe("1 of 8 waiting");
    expect(waitingLine(5, "pt")).toBe("5 de 8 aguardando");
  });
  it("never shows more than 8 or less than 0", () => {
    expect(waitingLine(11, "en")).toBe("8 of 8 waiting");
    expect(waitingLine(-2, "en")).toBe("0 of 8 waiting");
  });
});
