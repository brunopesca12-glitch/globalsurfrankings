import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BlobDeleteError } from "@/lib/blob-object";
import {
  PRIVACY_DELETION_FILED_EN,
  PRIVACY_DELETION_FILED_PT,
  PRIVACY_ERASE_FAILED,
  PRIVACY_FILING_SUBJECT_EN,
  PRIVACY_FILING_SUBJECT_PT,
  PRIVACY_REQUEST_FILED,
  privacyFilingCopy,
} from "@/lib/notices";

const locale = vi.hoisted(() => vi.fn(async () => "en" as "en" | "pt"));
const eraseAccount = vi.hoisted(() => vi.fn(async () => ({ commitsKept: 0, blobs: 1 })));
const sendPlainEmail = vi.hoisted(() => vi.fn(async () => ({ sent: true })));
const order = vi.hoisted(() => [] as string[]);

vi.mock("@/lib/locale", () => ({ getLocale: locale }));
vi.mock("@/lib/erasure", () => ({ eraseAccount }));
vi.mock("@/lib/mailer", () => ({ sendPlainEmail }));

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(async () => ({ user: { id: "admin", role: "ADMIN", amr: "passkey" } })),
}));

const dataRequestUpdate = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: vi.fn(async () => ({ email: "a@gsr.surf", name: "Ana" })) },
    dataRequest: {
      findUnique: vi.fn(async () => ({
        id: "req",
        status: "OPEN",
        kind: "DELETION",
        user: { id: "athlete", email: "a@gsr.surf", name: "Ana" },
      })),
      update: dataRequestUpdate,
      updateMany: vi.fn(),
      create: vi.fn(async () => ({ id: "new" })),
    },
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        $executeRaw: async () => 0,
        dataRequest: { findFirst: async () => null, create: async () => ({ id: "new" }) },
      }),
    ),
  },
}));

vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

import { requestDataRights, resolveDataRequest } from "@/app/actions/privacy-request";

function deletionForm(): FormData {
  const form = new FormData();
  form.set("id", "req");
  return form;
}

describe("privacy filing copy", () => {
  beforeEach(() => {
    order.length = 0;
    locale.mockReset();
    locale.mockResolvedValue("en");
    eraseAccount.mockReset();
    sendPlainEmail.mockReset();
    dataRequestUpdate.mockReset();
    eraseAccount.mockImplementation(async () => {
      order.push("erase");
      return { commitsKept: 0, blobs: 1 };
    });
    sendPlainEmail.mockImplementation(async () => {
      order.push("email");
      return { sent: true };
    });
  });

  it("uses the exact filing sentences and does not say the account is already gone", () => {
    expect(privacyFilingCopy("en", "DELETION")).toEqual({
      subject: PRIVACY_FILING_SUBJECT_EN,
      lines: [PRIVACY_DELETION_FILED_EN],
    });
    expect(privacyFilingCopy("pt", "DELETION")).toEqual({
      subject: PRIVACY_FILING_SUBJECT_PT,
      lines: [PRIVACY_DELETION_FILED_PT],
    });
    expect(PRIVACY_DELETION_FILED_EN).toBe("We received your deletion request. We delete within 15 days.");
    expect(PRIVACY_DELETION_FILED_PT).toBe("Recebemos seu pedido de exclusão. Apagamos em até 15 dias.");
    expect(PRIVACY_FILING_SUBJECT_PT).toBe("A GSR recebeu seu pedido de privacidade");
    expect(privacyFilingCopy("en", "ACCESS").lines.join(" ")).toBe(
      "We received your access request. We will process it. This email confirms it was filed.",
    );
    expect(privacyFilingCopy("pt", "CORRECTION").lines.join(" ")).toContain("pedido de correção");
    expect(privacyFilingCopy("pt", "ACCESS").subject).toBe(PRIVACY_FILING_SUBJECT_PT);
    for (const line of [PRIVACY_REQUEST_FILED, "Pedido registrado.", ...privacyFilingCopy("en", "DELETION").lines]) {
      expect(line.toLowerCase()).not.toMatch(/removed|deleted|apagad|removid/);
    }
    expect(readFileSync("app/admin/privacy/page.tsx", "utf8")).toContain("PRIVACY_ERASE_FAILED");
    expect(PRIVACY_ERASE_FAILED).toBe("The account was not deleted. The request is still open.");
    const carried = readFileSync("app/actions/privacy-request.ts", "utf8");
    expect(carried).toContain("Your deletion request was carried out. Your videos, profile, email, and personal details are removed.");
  });

  it("sends the Portuguese deletion receipt from the filing action", async () => {
    locale.mockResolvedValue("pt");
    const form = new FormData();
    form.set("kind", "DELETION");
    await expect(requestDataRights({ error: null, sent: false }, form)).resolves.toEqual({ error: null, sent: true });
    expect(sendPlainEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: PRIVACY_FILING_SUBJECT_PT,
        text: expect.stringContaining(PRIVACY_DELETION_FILED_PT),
      }),
    );
  });

  it("does not email when Blob deletion fails, and leaves the request open", async () => {
    eraseAccount.mockRejectedValue(new BlobDeleteError(1));
    await expect(resolveDataRequest(deletionForm())).rejects.toThrow("REDIRECT /admin/privacy?error=erase");
    expect(sendPlainEmail).not.toHaveBeenCalled();
    expect(dataRequestUpdate).not.toHaveBeenCalled();
  });

  it("does not email when erasure fails for any other reason", async () => {
    eraseAccount.mockRejectedValue(new Error("database unavailable"));
    await expect(resolveDataRequest(deletionForm())).rejects.toThrow("REDIRECT /admin/privacy?error=erase");
    expect(sendPlainEmail).not.toHaveBeenCalled();
    expect(dataRequestUpdate).not.toHaveBeenCalled();
  });

  it("sends the carried-out email only after erasure succeeds", async () => {
    await expect(resolveDataRequest(deletionForm())).rejects.toThrow("REDIRECT /admin/privacy?saved=deleted");
    expect(order).toEqual(["erase", "email"]);
    expect(sendPlainEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: "Your GSR account has been deleted",
        text: expect.stringContaining("Your deletion request was carried out."),
      }),
    );
  });
});
