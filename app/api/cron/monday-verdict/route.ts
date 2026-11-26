import { cronAuthorized, isBoardDropOpen, isSaoPauloMonday } from "@/lib/board-drop";
import { notifyMondayVerdict } from "@/lib/monday";
import { runMondayVerdict } from "@/lib/verdict";

export const dynamic = "force-dynamic";

/** Monday noon America/Sao_Paulo (UTC-3, no DST). Vercel cron is UTC, so the schedule is 15:00 UTC. */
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
