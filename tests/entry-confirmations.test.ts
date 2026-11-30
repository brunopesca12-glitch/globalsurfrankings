import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CONFIRMATION_VERSION,
  CONFIRMATIONS_REQUIRED,
  OLD_ENTRY_FORM_REFUSAL,
  confirmationLabel,
  confirmationRecord,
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

  it("shows Kai's four lines, the same for an adult and a minor", () => {
    const en = [
      "I am the surfer in this wave.",
      "This wave is unpublished: I have not posted it anywhere else.",
      "I own this footage.",
      "I surfed this wave within this contest's window.",
    ];
    const pt = [
      "Sou eu o surfista nesta onda.",
      "Esta onda é inédita: não publiquei em nenhum outro lugar.",
      "Sou o proprietário destas imagens.",
      "Surfei esta onda dentro da janela deste campeonato.",
    ];
    for (const n of [1, 2, 3, 4] as const) {
      expect(confirmationLabel({ n, locale: "en", minor: false })).toBe(en[n - 1]);
      expect(confirmationLabel({ n, locale: "en", minor: true })).toBe(en[n - 1]);
      expect(confirmationLabel({ n, locale: "pt", minor: false })).toBe(pt[n - 1]);
      expect(confirmationLabel({ n, locale: "pt", minor: true })).toBe(pt[n - 1]);
    }
    const form = readFileSync("components/Forms.tsx", "utf8");
    expect(form).toContain('name="owner"');
    expect(form).toContain('name="window"');
    expect(form).not.toContain('name="filmer"');
    expect(readFileSync("prisma/schema.prisma", "utf8")).not.toMatch(/filmerName/);
  });

  it("stores each confirmation with its text, the version, and the time", () => {
    const at = new Date("2027-01-04T15:00:00.000Z");
    const stored = confirmationRecord({ locale: "pt", minor: true, at });
    expect(stored.confirmationVersion).toBe(CONFIRMATION_VERSION);
    expect(stored.surferConfirmedAt).toBe(at);
    expect(stored.unpublishedConfirmedAt).toBe(at);
    expect(stored.ownerConfirmedAt).toBe(at);
    expect(stored.windowConfirmedAt).toBe(at);
    expect(stored.surferConfirmationText).toBe("Sou eu o surfista nesta onda.");
    expect(stored.unpublishedConfirmationText).toBe("Esta onda é inédita: não publiquei em nenhum outro lugar.");
    expect(stored.ownerConfirmationText).toBe("Sou o proprietário destas imagens.");
    expect(stored.windowConfirmationText).toBe("Surfei esta onda dentro da janela deste campeonato.");
  });
});
