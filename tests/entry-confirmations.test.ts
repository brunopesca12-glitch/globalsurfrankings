import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CONFIRMATIONS_REQUIRED,
  OLD_ENTRY_FORM_REFUSAL,
  confirmationLabel,
  entryConfirmationDecision,
} from "@/lib/entry-confirmations";

const on = "on";

describe("four entry confirmations", () => {
  it("accepts the four boxes and ignores a leftover filmer box", () => {
    expect(
      entryConfirmationDecision({ surfer: on, unpublished: on, owner: on, window: on, filmer: on }),
    ).toEqual({ ok: true });
  });

  it("refuses an older post that only has surfer and filmer", () => {
    expect(entryConfirmationDecision({ surfer: on, unpublished: on, owner: null, window: null, filmer: on })).toEqual({
      ok: false,
      message: OLD_ENTRY_FORM_REFUSAL,
    });
  });

  it("refuses when any one of the four is missing", () => {
    expect(entryConfirmationDecision({ surfer: null, unpublished: on, owner: on, window: on }).ok).toBe(false);
    expect(entryConfirmationDecision({ surfer: on, unpublished: null, owner: on, window: on })).toEqual({
      ok: false,
      message: CONFIRMATIONS_REQUIRED,
    });
    expect(entryConfirmationDecision({ surfer: on, unpublished: on, owner: null, window: on }).ok).toBe(false);
    expect(entryConfirmationDecision({ surfer: on, unpublished: on, owner: on, window: null }).ok).toBe(false);
  });

  it("shows Julia's marker and does not ask for a filmer name", () => {
    for (const n of [1, 2, 3, 4] as const) {
      expect(confirmationLabel({ n, locale: "en", minor: false })).toContain("[CONFIRMAÇÃO");
      expect(confirmationLabel({ n, locale: "pt", minor: true })).toContain("redação final do Compliance");
    }
    const form = readFileSync("components/Forms.tsx", "utf8");
    expect(form).toContain('name="owner"');
    expect(form).toContain('name="window"');
    expect(form).not.toContain('name="filmer"');
    expect(readFileSync("prisma/schema.prisma", "utf8")).not.toMatch(/filmerName/);
  });
});
