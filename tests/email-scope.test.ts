import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/lib/i18n";
import { sendConductNotice, sendPlainEmail, sendResetEmail, sendVerdictEmail, verdictLetter } from "@/lib/mailer";

const db = vi.hoisted(() => ({
  verdictRunFindFirst: vi.fn(),
  userFindUnique: vi.fn(),
  dataRequestCreate: vi.fn(),
  dataRequestUpdateMany: vi.fn(),
  dataRequestFindUnique: vi.fn(),
  dataRequestUpdate: vi.fn(),
  guardianTokenDeleteMany: vi.fn(async () => ({ count: 0 })),
  guardianTokenCreateMany: vi.fn(async () => ({ count: 3 })),
  emailOutboxCreate: vi.fn(async () => ({})),
  flagFindUnique: vi.fn(),
  userUpdate: vi.fn(async () => ({})),
  conductCreate: vi.fn(async () => ({ id: "case-1" })),
  conductUpdateMany: vi.fn(async () => ({ count: 0 })),
  executeRaw: vi.fn(async () => 1),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    verdictRun: { findFirst: db.verdictRunFindFirst },
    user: { findUnique: db.userFindUnique, update: db.userUpdate },
    dataRequest: {
      create: db.dataRequestCreate,
      updateMany: db.dataRequestUpdateMany,
      findUnique: db.dataRequestFindUnique,
      update: db.dataRequestUpdate,
    },
    guardianToken: { deleteMany: db.guardianTokenDeleteMany, createMany: db.guardianTokenCreateMany },
    emailOutbox: { create: db.emailOutboxCreate },
    publicationFlag: { findUnique: db.flagFindUnique },
    conductCase: { create: db.conductCreate, updateMany: db.conductUpdateMany },
    $transaction: async (run: (tx: object) => Promise<unknown>) =>
      run({
        user: { update: db.userUpdate },
        conductCase: { create: db.conductCreate },
        $executeRaw: db.executeRaw,
      }),
  },
}));

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () => ({ user: { id: "u1", role: "ADMIN", amr: "passkey" } })),
}));

vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "gsr.surf" }),
}));

const eraseAccount = vi.hoisted(() => vi.fn(async () => ({ commitsKept: 0, blobs: 0 })));

vi.mock("@/lib/erasure", () => ({
  eraseAccount,
}));

import { resendGuardianLink, sendGuardianConsentEmail } from "@/app/actions/guardian";
import { requestDataRights, resolveDataRequest } from "@/app/actions/privacy-request";
import { suspendFromReport } from "@/app/actions/review";
import { PRIVACY_REQUEST_FILED, SUSPENDED_NOTICE } from "@/lib/notices";
import { notifyMondayVerdict } from "@/lib/monday";

const saved = {
  key: process.env.RESEND_API_KEY,
  scope: process.env.GSR_EMAIL_SCOPE,
  minAge: process.env.GSR_MIN_AGE,
};

function restoreEnv() {
  if (saved.key === undefined) delete process.env.RESEND_API_KEY;
  else process.env.RESEND_API_KEY = saved.key;
  if (saved.scope === undefined) delete process.env.GSR_EMAIL_SCOPE;
  else process.env.GSR_EMAIL_SCOPE = saved.scope;
  if (saved.minAge === undefined) delete process.env.GSR_MIN_AGE;
  else process.env.GSR_MIN_AGE = saved.minAge;
}

function okFetch() {
  return vi.fn(async () => new Response("{}", { status: 200 }));
}

const letter = verdictLetter({ name: "Ana", lines: [{ place: 1, title: "Best Tube" }], revealUrl: "https://gsr.surf/verdict" });

describe("email scope", () => {
  afterEach(() => {
    restoreEnv();
  });

  it("sends only the reset email unless GSR_EMAIL_SCOPE is exactly all", async () => {
    const blocked = okFetch();
    for (const scope of [undefined, "", "ALL", "all ", "reset"]) {
      if (scope === undefined) delete process.env.GSR_EMAIL_SCOPE;
      else process.env.GSR_EMAIL_SCOPE = scope;
      blocked.mockClear();
      expect(await sendPlainEmail({ apiKey: "key", to: "a@gsr.surf", subject: "s", text: "t", fetchImpl: blocked })).toEqual({
        sent: false,
        reason: "not_configured",
      });
      expect(
        await sendVerdictEmail({ apiKey: "key", to: "a@gsr.surf", letter, fetchImpl: blocked }),
      ).toEqual({ sent: false, reason: "not_configured" });
      expect(
        await sendConductNotice({ apiKey: "key", to: "a@gsr.surf", name: "Ana", due: new Date("2026-12-01T00:00:00.000Z"), fetchImpl: blocked }),
      ).toEqual({ sent: false, reason: "not_configured" });
      expect(blocked).not.toHaveBeenCalled();
      const resetFetch = okFetch();
      expect(
        await sendResetEmail({ apiKey: "key", to: "a@gsr.surf", resetUrl: "https://gsr.surf/reset-password?token=x", fetchImpl: resetFetch }),
      ).toEqual({ sent: true });
      expect(resetFetch).toHaveBeenCalledOnce();
    }

    process.env.GSR_EMAIL_SCOPE = "all";
    const open = okFetch();
    expect(await sendPlainEmail({ apiKey: "key", to: "a@gsr.surf", subject: "s", text: "t", fetchImpl: open })).toEqual({ sent: true });
    expect(await sendVerdictEmail({ apiKey: "key", to: "a@gsr.surf", letter, fetchImpl: open })).toEqual({ sent: true });
    expect(
      await sendConductNotice({ apiKey: "key", to: "a@gsr.surf", name: "Ana", due: new Date("2026-12-01T00:00:00.000Z"), fetchImpl: open }),
    ).toEqual({ sent: true });
    expect(open).toHaveBeenCalledTimes(3);
  });
});

describe("blocked routes", () => {
  afterEach(() => {
    restoreEnv();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  function blockMail() {
    process.env.RESEND_API_KEY = "live-key";
    delete process.env.GSR_EMAIL_SCOPE;
    delete process.env.GSR_MIN_AGE;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("skips the Monday verdict letter and still returns", async () => {
    const fetchMock = blockMail();
    db.verdictRunFindFirst.mockResolvedValue({
      placed: 1,
      verdicts: [
        {
          entryId: "e1",
          entry: {
            placement: { place: 1 },
            theme: { name: "Best Tube", slug: "tube" },
            athlete: {
              birthDate: new Date("1990-01-01T00:00:00.000Z"),
              user: { email: "a@gsr.surf", name: "Ana", guardianConsents: [] },
            },
          },
        },
      ],
    });
    await expect(notifyMondayVerdict("https://gsr.surf")).resolves.toEqual({
      sent: 0,
      failed: 0,
      skipped: "not_configured",
      from: "GSR <no-reply@gsr.surf>",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps a privacy request and does not say an email went out", async () => {
    const fetchMock = blockMail();
    db.userFindUnique.mockResolvedValue({ email: "a@gsr.surf", name: "Ana" });
    db.dataRequestCreate.mockResolvedValue({ id: "req" });
    const form = new FormData();
    form.set("kind", "ACCESS");
    form.set("note", "please");
    await expect(requestDataRights({ error: null, sent: false }, form)).resolves.toEqual({ error: null, sent: true });
    expect(db.dataRequestCreate).toHaveBeenCalledOnce();
    expect(db.dataRequestUpdateMany).not.toHaveBeenCalled();
    expect(PRIVACY_REQUEST_FILED).toBe("Request filed.");
    expect(PRIVACY_REQUEST_FILED.toLowerCase()).not.toContain("email");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps the guardian link in the outbox and does not say it was emailed", async () => {
    const fetchMock = blockMail();
    await expect(
      sendGuardianConsentEmail({ userId: "u1", nickname: "Ana", guardianEmail: "g@gsr.surf", band: "13-15" }),
    ).resolves.toBe("outbox");
    expect(db.emailOutboxCreate).toHaveBeenCalledOnce();
    expect(fetchMock).not.toHaveBeenCalled();

    db.userFindUnique.mockResolvedValue({
      id: "u1",
      name: "Ana",
      accountStatus: "PENDING_GUARDIAN",
      guardian: { email: "g@gsr.surf", signupBand: "13-15" },
    });
    await expect(resendGuardianLink()).rejects.toThrow("REDIRECT /guardian?held=1");
    expect(copy("en").guardianWaitingBody).not.toMatch(/sent|emailed/i);
    expect(copy("en").guardianWaitingHeld).toBe("The link was not emailed.");
    expect(copy("pt").guardianWaitingBody).not.toMatch(/Enviamos/);
    expect(copy("pt").guardianWaitingHeld).toBe("O link não foi enviado por e-mail.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("deletes the account without sending the deletion email unless the scope is all", async () => {
    const fetchMock = blockMail();
    db.dataRequestFindUnique.mockResolvedValue({
      id: "req",
      status: "OPEN",
      kind: "DELETION",
      user: { id: "athlete", email: "a@gsr.surf", name: "Ana" },
    });
    const form = new FormData();
    form.set("id", "req");
    await expect(resolveDataRequest(form)).rejects.toThrow("REDIRECT /admin/privacy?saved=deleted");
    expect(eraseAccount).toHaveBeenCalledWith("athlete");
    expect(fetchMock).not.toHaveBeenCalled();

    process.env.GSR_EMAIL_SCOPE = "all";
    const open = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", open);
    await expect(resolveDataRequest(form)).rejects.toThrow("REDIRECT /admin/privacy?saved=deleted");
    expect(open).toHaveBeenCalledOnce();
    const [, init] = open.mock.calls[0] as unknown as [string, { body?: string }];
    const body = JSON.parse(init?.body ?? "{}") as { subject?: string };
    expect(body.subject).toBe("Your GSR account has been deleted");
  });

  it("suspends the account and does not say a notice email went out", async () => {
    const fetchMock = blockMail();
    db.flagFindUnique.mockResolvedValue({
      id: "f1",
      entryId: "e1",
      entry: { athlete: { userId: "athlete", user: { email: "a@gsr.surf", name: "Ana" } } },
    });
    const form = new FormData();
    form.set("flagId", "f1");
    await expect(suspendFromReport(form)).rejects.toThrow("REDIRECT /admin/review?saved=suspended");
    expect(db.userUpdate).toHaveBeenCalledOnce();
    expect(db.conductCreate).toHaveBeenCalledOnce();
    expect(db.conductUpdateMany).not.toHaveBeenCalled();
    expect(SUSPENDED_NOTICE).toBe("Account suspended. The ranking stands.");
    expect(SUSPENDED_NOTICE.toLowerCase()).not.toContain("email");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
