import { cronAuthorized, isBoardDropOpen, isSaoPauloMonday } from "@/lib/board-drop";
import { notifyMondayVerdict } from "@/lib/monday";
import { runMondayVerdict } from "@/lib/verdict";

export const dynamic = "force-dynamic";

/** Monday noon America/Sao_Paulo. Vercel cron is a fixed UTC value (`0 15 * * 1`). Brazil has had no DST since 2019 (Decreto 9.772/2019). If DST returns (UTC−2), change the cron to `0 14 * * 1` so the drop stays at noon São Paulo; do not change the UTC week boundary. */
export async function GET(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }
  const now = new Date();
  if (!isBoardDropOpen(now)) {
    return Response.json({ ok: true, skipped: isSaoPauloMonday(now) ? "before_noon" : "not_monday" });
  }
  try {
    const result = await runMondayVerdict();
    const origin = new URL(request.url).origin;
    const mail = await notifyMondayVerdict(origin);
    return Response.json({ ok: true, placed: result.placed, held: result.held, mail });
  } catch {
    return Response.json({ ok: false, reason: "verdict_failed" }, { status: 500 });
  }
}
