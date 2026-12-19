import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: string[] = [];
let diverged: string | null = null;
vi.mock("next/cache", () => ({ revalidatePath: () => undefined, revalidateTag: () => undefined }));
vi.mock("@/lib/board-drop", () => ({ cronAuthorized: () => true, isBoardDropOpen: () => true, isSaoPauloMonday: () => true }));
vi.mock("@/lib/monday", () => ({ notifyMondayVerdict: async () => (calls.push("mail"), { sent: 0, failed: 0, skipped: "none", from: "" }) }));
vi.mock("@/lib/verdict", () => ({ runMondayVerdict: async () => (calls.push("verdict"), { placed: 1, held: 0 }) }));
vi.mock("@/lib/public-log/run", () => ({
  logCheckBeforePublish: async () => (calls.push("check"), diverged),
  sealLogIfConfigured: async () => (calls.push("seal"), { status: "not_configured", missing: ["GSR_LOG_SIGNING_KEY"] }),
  anchorLogIfConfigured: async () => (calls.push("anchor"), { status: "not_configured", missing: ["GSR_ANCHOR_RPC_URL"] }),
}));

const { GET } = await import("@/app/api/cron/monday-verdict/route");

describe("Monday job order and the publication block (Pacote nº 4 instr. 5 and 6, ORDEM 12/12 nº 1)", () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it("check, results, mail, seal, then the stamp: one scheduled task", async () => {
    diverged = null;
    const response = await GET(new Request("https://staging.example/api/cron/monday-verdict"));
    expect(response.status).toBe(200);
    expect(calls).toEqual(["check", "verdict", "mail", "seal", "anchor"]);
  });

  it("a log that does not recompute blocks the publication", async () => {
    diverged = "result of run r does not recompute";
    const response = await GET(new Request("https://staging.example/api/cron/monday-verdict"));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ ok: false, reason: "log_check_diverged" });
    expect(calls).toEqual(["check"]);
  });
});
