import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import PrivacyPage from "@/app/privacy/page";
import { PtPrivacy } from "@/components/pt/Pages";
import { afterEach, describe, expect, it } from "vitest";
import { copy } from "@/lib/i18n";
import { defenseNoticeMailOpen, sendBanDecisionNotice, sendConductNotice } from "@/lib/mailer";
import { saoPauloToday } from "@/lib/age";
import { saoPauloDateTime } from "@/lib/retention";
import { preseasonEnabled, preseasonGate, seasonWindow, showClosedTestNotice } from "@/lib/seasons";
import { bannedMayOpen } from "@/lib/suspension";
import { maxUploadBytes, maxUploadMb, uploadPathAllowed } from "@/lib/upload-limit";
import { uploadTokenRefusal } from "@/lib/upload-token";

const saved = {
  preseason: process.env.GSR_PRESEASON_ENABLED,
  invites: process.env.GSR_PRESEASON_INVITES,
  upload: process.env.GSR_MAX_UPLOAD_MB,
  scope: process.env.GSR_EMAIL_SCOPE,
};

afterEach(() => {
  if (saved.preseason === undefined) delete process.env.GSR_PRESEASON_ENABLED;
  else process.env.GSR_PRESEASON_ENABLED = saved.preseason;
  if (saved.invites === undefined) delete process.env.GSR_PRESEASON_INVITES;
  else process.env.GSR_PRESEASON_INVITES = saved.invites;
  if (saved.upload === undefined) delete process.env.GSR_MAX_UPLOAD_MB;
  else process.env.GSR_MAX_UPLOAD_MB = saved.upload;
  if (saved.scope === undefined) delete process.env.GSR_EMAIL_SCOPE;
  else process.env.GSR_EMAIL_SCOPE = saved.scope;
});

describe("December switch", () => {
  it("stays off unless the value is exactly 1, and then requires the allowlist", () => {
    delete process.env.GSR_PRESEASON_ENABLED;
    delete process.env.GSR_PRESEASON_INVITES;
    expect(preseasonEnabled()).toBe(false);
    expect(seasonWindow("2026-12-15")).toBe("before");
    expect(preseasonGate("2026-12-15", "ada@example.com")).toBe("closed");
    expect(showClosedTestNotice("2026-12-15", "ada@example.com")).toBe(false);

    process.env.GSR_PRESEASON_ENABLED = "0";
    expect(preseasonEnabled()).toBe(false);
    expect(preseasonGate("2026-12-15", "ada@example.com")).toBe("closed");

    process.env.GSR_PRESEASON_ENABLED = "1";
    expect(preseasonEnabled()).toBe(true);
    expect(seasonWindow("2026-12-15")).toBe("preseason");
    expect(preseasonGate("2026-12-15", "ada@example.com")).toBe("closed");
    expect(showClosedTestNotice("2026-12-15", "ada@example.com")).toBe(false);

    process.env.GSR_PRESEASON_INVITES = "Ada@Example.com, Bea@example.com";
    expect(preseasonGate("2026-12-15", "ada@example.com")).toBe("open");
    expect(showClosedTestNotice("2026-12-15", "ADA@example.com")).toBe(true);
    expect(preseasonGate("2026-12-15", "cy@example.com")).toBe("closed");
    expect(showClosedTestNotice("2026-12-15", "cy@example.com")).toBe(false);

    const january = saoPauloToday(new Date("2027-01-04T15:00:00.000Z"));
    expect(january).toBe("2027-01-04");
    expect(seasonWindow(january)).toBe("season");
    expect(showClosedTestNotice(january, "ada@example.com")).toBe(false);
    expect(preseasonGate(january, "ada@example.com")).toBe("outside");

    const turn = new Date("2027-01-01T02:30:00.000Z");
    expect(saoPauloToday(turn)).toBe("2026-12-31");
    expect(seasonWindow(saoPauloToday(turn))).toBe("preseason");
    expect(showClosedTestNotice(saoPauloToday(turn), "ada@example.com")).toBe(true);
    expect(readFileSync("app/lineup/page.tsx", "utf8")).not.toContain("preseasonPageTitle");
    expect(readFileSync("app/verdict/page.tsx", "utf8")).not.toContain("preseasonPageTitle");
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
    expect(readFileSync("app/my-waves/page.tsx", "utf8")).toContain("t.preseasonLabel");
    expect(readFileSync("app/enter/page.tsx", "utf8")).toContain("showClosedTestNotice");
  });
});

describe("upload cap", () => {
  it("defaults to 64 and ignores an invalid value", () => {
    delete process.env.GSR_MAX_UPLOAD_MB;
    expect(maxUploadMb()).toBe(64);
    expect(maxUploadBytes()).toBe(64 * 1024 * 1024);
    process.env.GSR_MAX_UPLOAD_MB = "32";
    expect(maxUploadBytes()).toBe(32 * 1024 * 1024);
    process.env.GSR_MAX_UPLOAD_MB = "128";
    expect(maxUploadBytes()).toBe(128 * 1024 * 1024);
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
    expect(readFileSync("app/api/video-upload/route.ts", "utf8")).toContain("uploadTokenRefusal");
    expect(readFileSync("app/faq/page.tsx", "utf8")).toContain("maxUploadBytes()");
    expect(readFileSync("app/rules/page.tsx", "utf8")).toContain("maxUploadBytes()");
    expect(readFileSync("app/faq/page.tsx", "utf8")).toContain("whole and uncut");
    const day = "2026-12-15";
    process.env.GSR_PRESEASON_ENABLED = "1";
    process.env.GSR_PRESEASON_INVITES = "ada@example.com";
    expect(uploadTokenRefusal({ bannedAt: new Date(), suspendedAt: null, email: "ada@example.com", day, pathname: "waves/a.mp4" })).toBe("banned");
    expect(uploadTokenRefusal({ bannedAt: null, suspendedAt: new Date(), email: "ada@example.com", day, pathname: "waves/a.mp4" })).toBe("suspended");
    expect(uploadTokenRefusal({ bannedAt: null, suspendedAt: null, email: "ada@example.com", day, pathname: "waves/a.txt" })).toBe("type");
    expect(uploadTokenRefusal({ bannedAt: null, suspendedAt: null, email: "nope@example.com", day, pathname: "waves/a.mp4" })).toBe("closed");
    expect(uploadTokenRefusal({ bannedAt: null, suspendedAt: null, email: "ada@example.com", day, pathname: "waves/a.mp4" })).toBeNull();
  });
});

describe("ban notice and account gate", () => {
  it("sends the decision email only when the defense scope is open, and uses the given account url", async () => {
    delete process.env.GSR_EMAIL_SCOPE;
    expect(defenseNoticeMailOpen()).toBe(false);
    const fetchImpl = (async () => new Response("ok")) as unknown as typeof fetch;
    const decidedAt = new Date("2026-12-02T15:00:00.000Z");
    const blocked = await sendBanDecisionNotice({
      apiKey: "key",
      to: "a@example.com",
      name: "Ada",
      chargeLabel: "Wave fraud",
      decidedAt,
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
      chargeLabel: "Wave fraud",
      decidedAt,
      accountUrl: "https://example.test/account",
      fetchImpl: (async (_url: string, init?: RequestInit) => {
        posted = String(init?.body ?? "");
        return new Response("ok");
      }) as unknown as typeof fetch,
    });
    expect(sent.sent).toBe(true);
    expect(posted).toContain("Wave fraud");
    expect(posted).toContain(saoPauloDateTime(decidedAt));
    expect(posted).not.toContain("The defense was read");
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
    const privacy = renderToStaticMarkup(createElement(PrivacyPage));
    const ptPrivacy = renderToStaticMarkup(createElement(PtPrivacy));
    expect(privacy).toContain("complain to the ANPD (art. 18, § 1).");
    expect(privacy).not.toContain("We answer within 15 days");
    expect(ptPrivacy).toContain("reclamar à ANPD (art. 18, § 1º).");
    expect(ptPrivacy).not.toContain("Respondemos em 15 dias");
    expect(readFileSync("components/HomeExplainer.tsx", "utf8")).toContain("Season One is scheduled to open on 1 January 2027");
    expect(readFileSync("components/HomeExplainer.tsx", "utf8")).not.toContain("without a sponsor");
    expect(readFileSync("components/pt/audience.tsx", "utf8")).toContain("A Season One está prevista para abrir em 1º de janeiro de 2027");
  });
});
