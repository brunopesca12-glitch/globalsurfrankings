import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { copy } from "@/lib/i18n";

function source(path: string): string {
  return readFileSync(path, "utf8");
}

describe("list judging copy", () => {
  it("says judges place each wave in a list", () => {
    const ptJudges = source("app/pt/judges/page.tsx");
    const ptRules = source("app/pt/rules/page.tsx");
    const judges = source("app/judges/page.tsx"); // metadata kept on the redirect route (GD-86 item 4)
    const rules = source("app/rules/page.tsx");
    const faq = source("app/faq/page.tsx");
    const invite = source("app/invite/[token]/page.tsx");

    expect(ptJudges).toContain("O que um juiz da GSR faz. Juízes encaixam cada onda numa lista.");
    expect(ptRules).toContain("As regras da GSR. A inscrição é gratuita. Juízes encaixam cada onda numa lista.");
    expect(ptJudges).not.toContain("Juízes comparam as ondas.");
    expect(ptRules).not.toContain("Juízes comparam as ondas.");
    expect(judges).toContain("What a GSR judge does. Judges place each wave in a list.");
    expect(rules).toContain("Judges place each wave in a list.");
    expect(faq).toContain("Judges place each wave in a list.");
    expect(faq).toContain("judges who place each wave in a list");
    expect(faq).not.toContain("Judges compare waves.");
    expect(faq).not.toContain("judges who compare waves");
    expect(invite).toContain("Judges place each wave in a list.");
    expect(invite).not.toContain("Compare the waves.");
    expect(copy("en").compareTitle).toBe("Judges place each wave in a list.");
    expect(copy("pt").compareTitle).toBe("Juízes encaixam cada onda numa lista.");
    const privacy = source("components/pt/Pages.tsx");
    expect(privacy).toContain("quais ondas você colocou na lista e a ordem que guardou");
    expect(privacy).not.toContain("quais ondas você comparou");
  });

  it("keeps the desk line while a fresh ballot still needs two waves", () => {
    const desk = source("app/admin/judge/page.tsx");
    const ballot = source("lib/fresh-ballot.ts");
    expect(desk).toContain("fewer than two current waves are left for that account to compare.");
    expect(ballot).toContain("if (best.length < 2)");
    expect(ballot).toContain("if (created.length < 2) return { ok: false, reason: \"not_enough_waves\" }");
  });
});
