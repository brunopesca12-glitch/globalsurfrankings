import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import PrivacyPage from "@/app/privacy/page";
import { PtPrivacy } from "@/components/pt/Pages";
import { afterEach, describe, expect, it } from "vitest";
import { copy } from "@/lib/i18n";
import { defenseNoticeMailOpen, sendBanDecisionNotice, sendConductNotice } from "@/lib/mailer";
import { decemberEntryRefused, preseasonEnabled, preseasonPageTitle, seasonWindow } from "@/lib/seasons";
import { bannedMayOpen } from "@/lib/suspension";
import { maxUploadBytes, maxUploadMb, uploadPathAllowed } from "@/lib/upload-limit";

const saved = {
  preseason: process.env.GSR_PRESEASON_ENABLED,
  upload: process.env.GSR_MAX_UPLOAD_MB,
  scope: process.env.GSR_EMAIL_SCOPE,
};

afterEach(() => {
  if (saved.preseason === undefined) delete process.env.GSR_PRESEASON_ENABLED;
  else process.env.GSR_PRESEASON_ENABLED = saved.preseason;
  if (saved.upload === undefined) delete process.env.GSR_MAX_UPLOAD_MB;
  else process.env.GSR_MAX_UPLOAD_MB = saved.upload;
  if (saved.scope === undefined) delete process.env.GSR_EMAIL_SCOPE;
  else process.env.GSR_EMAIL_SCOPE = saved.scope;
});

describe("December switch", () => {
  it("keeps preseason when the env is absent or 1, and turns it off at 0", () => {
    delete process.env.GSR_PRESEASON_ENABLED;
    expect(preseasonEnabled()).toBe(true);
    expect(seasonWindow("2026-12-15")).toBe("preseason");
    expect(preseasonPageTitle("2026-12-15")).toBe("Preseason");
    expect(decemberEntryRefused("2026-12-15")).toBe(false);
    expect(preseasonPageTitle("2026-11-30")).toBeNull();

    process.env.GSR_PRESEASON_ENABLED = "1";
    expect(preseasonEnabled()).toBe(true);
    expect(seasonWindow("2026-12-15")).toBe("preseason");
    expect(preseasonPageTitle("2026-12-31")).toBe("Preseason");

    process.env.GSR_PRESEASON_ENABLED = "0";
    expect(preseasonEnabled()).toBe(false);
    expect(seasonWindow("2026-12-15")).toBe("before");
    expect(preseasonPageTitle("2026-12-15")).toBeNull();
    expect(decemberEntryRefused("2026-12-15")).toBe(true);
    expect(decemberEntryRefused("2027-01-01")).toBe(false);
  });

  it("uses the approved refusal and the fixed closed-test notice", () => {
    const en = copy("en").decemberClosed;
    const pt = copy("pt").decemberClosed;
    expect(en).toBe("December is a closed, invite-only test. Season One is scheduled to open on 1 January 2027.");
    expect(pt).toBe("Dezembro é um teste fechado, só para convidados. A Season One está prevista para abrir em 1º de janeiro de 2027.");
    expect(en.toLowerCase()).not.toMatch(/prize|points|preseason/);
    expect(pt.toLowerCase()).not.toMatch(/pr[eê]mio|pontos|pr[eé]-temporada/);

    expect(copy("en").closedTestNotice).toBe("Closed test: this result earns no points and is not part of the official record");
    expect(copy("pt").closedTestNotice).toBe("Teste fechado: este resultado não gera pontos nem entra no registro oficial");
    delete process.env.GSR_PRESEASON_ENABLED;
    expect(readFileSync("app/enter/page.tsx", "utf8")).toContain("t.closedTestNotice");
    process.env.GSR_PRESEASON_ENABLED = "0";
    expect(preseasonEnabled()).toBe(false);
    for (const file of ["app/lineup/page.tsx", "app/my-waves/page.tsx", "app/verdict/page.tsx", "app/judge/history/page.tsx"]) {
      expect(readFileSync(file, "utf8")).toContain("preseasonPageTitle");
    }
  });
});

describe("upload cap", () => {
  it("defaults to 64 and ignores an invalid value", () => {
    delete process.env.GSR_MAX_UPLOAD_MB;
    expect(maxUploadMb()).toBe(64);
    expect(maxUploadBytes()).toBe(64 * 1024 * 1024);
    process.env.GSR_MAX_UPLOAD_MB = "1";
    expect(maxUploadMb()).toBe(1);
    process.env.GSR_MAX_UPLOAD_MB = "0";
    expect(maxUploadMb()).toBe(64);
    process.env.GSR_MAX_UPLOAD_MB = "nope";
    expect(maxUploadMb()).toBe(64);
    process.env.GSR_MAX_UPLOAD_MB = "1.5";
    expect(maxUploadMb()).toBe(64);
    expect(uploadPathAllowed("waves/clip.mp4")).toBe(true);
    expect(uploadPathAllowed("waves/clip.txt")).toBe(false);
    expect(readFileSync("components/Forms.tsx", "utf8")).toContain("multipart: true");
    expect(readFileSync("app/api/video-upload/route.ts", "utf8")).toContain("maxUploadBytes()");
    expect(readFileSync("app/api/video-upload/route.ts", "utf8")).toContain("uploadPathAllowed");
  });
});

describe("ban notice and account gate", () => {
  it("sends the decision email only when the defense scope is open, and uses the given account url", async () => {
    delete process.env.GSR_EMAIL_SCOPE;
    expect(defenseNoticeMailOpen()).toBe(false);
    const fetchImpl = (async () => new Response("ok")) as unknown as typeof fetch;
    const blocked = await sendBanDecisionNotice({
      apiKey: "key",
      to: "a@example.com",
      name: "Ada",
      reason: "The defense was read.",
      accountUrl: "https://example.test/account",
      fetchImpl,
    });
    expect(blocked.sent).toBe(false);
    process.env.GSR_EMAIL_SCOPE = "defense-notice";
    let posted = "";
    const sent = await sendBanDecisionNotice({
      apiKey: "key",
      to: "a@example.com",
      name: "Ada",
      reason: "The defense was read.",
      accountUrl: "https://example.test/account",
      fetchImpl: (async (_url: string, init?: RequestInit) => {
        posted = String(init?.body ?? "");
        return new Response("ok");
      }) as unknown as typeof fetch,
    });
    expect(sent.sent).toBe(true);
    expect(posted).toContain("The defense was read.");
    expect(posted).toContain("https://example.test/account");
    expect(posted).not.toContain("https://gsr.surf");

    let conduct = "";
    await sendConductNotice({
      apiKey: "key",
      to: "a@example.com",
      name: "Ada",
      due: new Date("2027-03-01T15:00:00.000Z"),
      accountUrl: "https://auth.example/account/defense",
      fetchImpl: (async (_url: string, init?: RequestInit) => {
        conduct = String(init?.body ?? "");
        return new Response("ok");
      }) as unknown as typeof fetch,
    });
    expect(conduct).toContain("https://auth.example/account/defense");
    expect(conduct).not.toContain("https://gsr.surf");
  });

  it("lets a banned account open only the two account pages, and states the ANPD right", () => {
    expect(bannedMayOpen("/account")).toBe(true);
    expect(bannedMayOpen("/pt/account")).toBe(true);
    expect(bannedMayOpen("/account/defense")).toBe(false);
    expect(bannedMayOpen("/judge")).toBe(false);
    expect(copy("en").yourDataBody).toBe(
      "We review access, correction and deletion requests. The LGPD gives 15 days to answer an access or confirmation request (art. 19, II). A deletion request is decided by the desk, also within 15 days. If we miss that deadline, you can complain to the ANPD (art. 18, § 1).",
    );
    expect(copy("pt").yourDataBody).toBe(
      "Analisamos pedidos de acesso, correção ou exclusão. A LGPD dá 15 dias para responder a um pedido de acesso ou confirmação (art. 19, II). Um pedido de exclusão é decidido pela mesa, também em até 15 dias. Se não cumprirmos esse prazo, você pode reclamar à ANPD (art. 18, § 1º).",
    );
    expect(renderToStaticMarkup(createElement(PrivacyPage))).toContain("complain to the ANPD (art. 18, § 1).");
    expect(renderToStaticMarkup(createElement(PtPrivacy))).toContain("reclamar à ANPD (art. 18, § 1º).");
  });
});
