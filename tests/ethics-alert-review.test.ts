import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => vi.fn());
const findUnique = vi.hoisted(() => vi.fn());
const update = vi.hoisted(() => vi.fn());
const redirectToSignIn = vi.hoisted(() =>
  vi.fn(async () => {
    throw new Error("REDIRECT /enter");
  }),
);

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/db", () => ({ prisma: { entry: { findUnique, update } } }));
vi.mock("@/lib/sign-in-redirect", () => ({ redirectToSignIn }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Object.assign(new Error(`REDIRECT ${url}`), { digest: `NEXT_REDIRECT;replace;${url};307;` });
  },
}));

import { dismissEthicsAlert } from "@/app/actions/review";

describe("ethics alert actions on the review desk", () => {
  beforeEach(() => {
    auth.mockReset();
    findUnique.mockReset();
    update.mockReset();
    redirectToSignIn.mockClear();
  });

  it("puts Close ethics alert and Remove this wave on every ethics card, with Working…", () => {
    const page = readFileSync("app/admin/review/page.tsx", "utf8");
    const ethics = page.slice(page.indexOf("Ethics alerts"), page.indexOf("Already posted"));
    expect(ethics).toContain("ReviewWavePlayer");
    expect(ethics).toContain('action={dismissEthicsAlert}');
    expect(ethics).toContain('idle="Close ethics alert"');
    expect(ethics).toContain('action={removeEntry}');
    expect(ethics).toContain('idle="Remove this wave"');
    expect(ethics).toContain("ReviewActionForm");
    expect(page).toContain("enters judging with an ethics alert");
    expect(page).toContain("These waves stay in judging.");
    expect(page).not.toContain("ethics alert holds");
    const form = readFileSync("components/ReviewActionForm.tsx", "utf8");
    expect(form).toContain("Working…");
    const action = readFileSync("app/actions/review.ts", "utf8");
    const dismiss = action.slice(
      action.indexOf("export async function dismissEthicsAlert"),
      action.indexOf("export async function dismissFlag"),
    );
    expect(dismiss).toContain("requireAdmin()");
    expect(action).toContain("requireAdminPasskey");
    expect(dismiss).toContain("ethicsAlert: false");
    expect(dismiss).toContain('ethicsNote: ""');
    expect(dismiss).not.toContain("reviewStatus");
    expect(dismiss).not.toContain("scheduleEnvelope");
  });

  it("closes the ethics alert without changing judging, after a passkey admin watches the wave", async () => {
    auth.mockResolvedValue({ user: { id: "desk-1", role: "ADMIN", amr: "passkey" } });
    findUnique.mockResolvedValue({ id: "wave-ethics" });
    update.mockResolvedValue({});
    const form = new FormData();
    form.set("entryId", "wave-ethics");
    await expect(dismissEthicsAlert(form)).rejects.toThrow("REDIRECT /admin/review?saved=ethics");
    expect(update).toHaveBeenCalledWith({
      where: { id: "wave-ethics" },
      data: { ethicsAlert: false, ethicsNote: "" },
    });
  });

  it("refuses to close an ethics alert without the passkey admin check", async () => {
    const form = new FormData();
    form.set("entryId", "wave-ethics");

    auth.mockResolvedValue(null);
    await expect(dismissEthicsAlert(form)).rejects.toThrow("REDIRECT /enter");
    expect(update).not.toHaveBeenCalled();

    auth.mockResolvedValue({ user: { id: "desk-1", role: "ADMIN" } });
    await expect(dismissEthicsAlert(form)).rejects.toThrow("REDIRECT /enter");
    expect(update).not.toHaveBeenCalled();

    auth.mockResolvedValue({ user: { id: "athlete-1", role: "ATHLETE", amr: "passkey" } });
    await expect(dismissEthicsAlert(form)).rejects.toThrow("REDIRECT /enter");
    expect(findUnique).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("leaves the queue unchanged when the ethics-alert wave is gone", async () => {
    auth.mockResolvedValue({ user: { id: "desk-1", role: "ADMIN", amr: "passkey" } });
    findUnique.mockResolvedValue(null);
    const form = new FormData();
    form.set("entryId", "missing");
    await expect(dismissEthicsAlert(form)).rejects.toThrow("REDIRECT /admin/review?error=missing");
    expect(update).not.toHaveBeenCalled();
  });
});
