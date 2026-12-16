import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ART16_EN, ART16_PT, ART16_TITLE, ART16_TITLE_PT } from "@/lib/art16";

const root = path.resolve(__dirname, "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

describe("site texts follow the new Art. 16 (Pacote nº 4 instr. 10, ORDEM 12/12 nº 3)", () => {
  it("uses Bruno's text literally", () => {
    expect(ART16_TITLE).toBe("Art. 16 The ballot is open and accountable.");
    expect(ART16_EN).toBe(
      "During the week, ballots are sealed: the public log shows only that a ballot was cast, never its content, and the judge may reorder their list until judging closes. When judging closes, each judge's final ballot is opened in the public log under that judge's name, so anyone can audit who placed which wave where and recompute the ranking. The platform does not promote individual ballots on its pages; they are open to anyone who audits the log.",
    );
  });

  it("the Portuguese Art. 16 is the official text, byte for byte", () => {
    expect(`${ART16_TITLE_PT} ◆ ${ART16_PT}`).toBe(
      "Art. 16 O voto é aberto e sujeito à prestação de contas. ◆ Durante a semana, as cédulas ficam seladas: o log público mostra apenas que uma cédula foi registrada, nunca o seu conteúdo, e o juiz pode reordenar a sua lista até o encerramento do julgamento. Quando o julgamento se encerra, a cédula final de cada juiz é aberta no log público sob o nome desse juiz, para que qualquer pessoa possa auditar quem colocou cada onda em cada posição e recalcular o ranking. A plataforma não promove cédulas individuais nas suas páginas; elas ficam abertas a quem auditar o log.",
    );
  });

  it("every page that said the vote is never published now shows Art. 16, with no draft tag", () => {
    for (const file of ["components/JudgesGuide.tsx", "app/privacy/page.tsx"]) {
      expect(read(file)).toContain("{ART16_EN}");
      expect(read(file)).not.toContain("{ART16_EN} <DraftTag />");
    }
    for (const file of ["components/pt/audience.tsx", "components/pt/Pages.tsx"]) {
      expect(read(file)).toContain("{ART16_PT}");
      expect(read(file)).not.toContain("{ART16_PT} <DraftTag />");
    }
    expect(read("app/faq/page.tsx")).toContain("${ART16_EN}");
    expect(read("app/faq/page.tsx")).not.toContain("(Rascunho.)");
    expect(read("content/pt/juiz_PT.md")).toContain(`${ART16_TITLE_PT} ◆ ${ART16_PT}`);
    expect(read("content/pt/juiz_PT.md")).not.toContain("RASCUNHO");
  });

  it("/rules says the sentence in EN and PT, with no draft tag", () => {
    expect(read("app/terms/page.tsx")).toContain(
      "Ballots stay sealed during the week; when judging closes, each judge&apos;s final ballot is opened in the public log.",
    );
    expect(read("app/terms/page.tsx")).not.toContain("opened in the public log. <DraftTag />");
    expect(read("components/pt/Pages.tsx")).toContain(
      "As cédulas ficam seladas durante a semana; quando o julgamento se encerra, a cédula final de cada juiz é aberta no log público.",
    );
    expect(read("components/pt/Pages.tsx")).not.toContain("aberta no log público. <DraftTag />");
    expect(read("app/terms/page.tsx")).not.toMatch(/stable pseudonym|can be checked/);
    expect(read("components/pt/Pages.tsx")).not.toMatch(/estável|podem ser conferidos/);
    expect(read("app/waves/[id]/receipt/page.tsx")).not.toMatch(/pseudonym|can be checked|Codes change/i);
  });

  it("no screen still says the ballot is secret, never published or that judges are not named", () => {
    const sources = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "app", "components", "content", "lib"], { cwd: root, encoding: "utf8" })
      .split("\n")
      .filter((file) => /\.(tsx?|md)$/.test(file));
    const banned = [
      /Individual ballots are not published/,
      /individual vote is not attributed/,
      /Judges\s+are not named/,
      /Cédulas individuais não são publicadas/,
      /voto individual não é atribuído/,
      /Os juízes não são nomeados/,
      /verific[aá]vel|audit[aá]vel|verifiable|auditable/i,
    ];
    for (const file of sources) {
      const text = read(file);
      const official = file.endsWith("GSR_Constitution_S1_FINAL-CANDIDATA_2026-12-04.md");
      for (const pattern of banned) {
        if (official && /audit/.test(pattern.source)) continue;
        expect(`${file}: ${pattern.test(text) ? pattern : "clean"}`).toBe(`${file}: clean`);
      }
    }
  });
});
