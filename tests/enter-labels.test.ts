import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { copy } from "@/lib/i18n";

describe("approved /enter labels", () => {
  const forms = readFileSync("components/Forms.tsx", "utf8");
  const enter = readFileSync("app/enter/page.tsx", "utf8");
  const en = copy("en");
  const pt = copy("pt");

  it("uses Kai's unpublished wording, never a bare Pool, and always UTC−03", () => {
    expect(en.fileHelp).toContain("unpublished: never posted publicly (Instagram, YouTube or anywhere else)");
    expect(pt.fileHelp).toContain("inédita: nunca postada em público (Instagram, YouTube ou outro lugar)");
    expect(en.enterLead).toContain("Pool Ride, filmed only in a wave pool");
    expect(pt.enterLead).toContain("Pool Ride, gravada só em piscina de ondas");
    expect(enter).toContain('"Wave pool"');
    expect(enter).toContain('"Piscina de ondas"');
    expect(enter).not.toContain('? "Piscina" : "Pool"');
    expect(forms).toContain(" · wave pool only");
    expect(forms).toContain(" · só piscina de ondas");
    expect(forms).not.toContain("Wave Pool");
    expect(readFileSync("lib/week-close-copy.ts", "utf8")).toContain("UTC−03");
    expect(readFileSync("lib/week-close-copy.ts", "utf8")).not.toContain("horário de Brasília");
    expect(enter).not.toContain("horário de Brasília");
  });

  it("shows Uploading X% on the button, then Checking", () => {
    expect(forms).toContain("`Uploading ${progress}%`");
    expect(forms).toContain("`Enviando ${progress}%`");
    expect(forms).toContain("Uploading…");
    expect(forms).toContain("Enviando…");
    expect(forms).toContain("pending");
    expect(forms).toContain("t.checking");
    expect(forms).toContain("t.enterWave");
    expect(en.checking).toBe("Checking the video…");
    expect(pt.checking).toBe("Verificando o vídeo…");
  });
});
