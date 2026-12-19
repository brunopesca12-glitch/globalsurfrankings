import { revalidatePath, revalidateTag } from "next/cache";
import { cronAuthorized, isBoardDropOpen, isUtcMonday } from "@/lib/board-drop";
import { notifyMondayVerdict } from "@/lib/monday";
import { runMondayVerdict } from "@/lib/verdict";
import { anchorLogIfConfigured, logCheckBeforePublish, sealLogIfConfigured } from "@/lib/public-log/run";

export const dynamic = "force-dynamic";

/** Monday 12:00 UTC. Vercel cron is `0 12 * * 1`. */
export async function GET(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }
  const now = new Date();
  if (!isBoardDropOpen(now)) {
    return Response.json({ ok: true, skipped: isUtcMonday(now) ? "before_noon" : "not_monday" });
  }
  try {
    // Pacote nº 4 instr. 5: a log that does not recompute blocks the publication (and alerts once).
    const diverged = await logCheckBeforePublish();
    if (diverged) return Response.json({ ok: false, reason: "log_check_diverged" }, { status: 500 });
    const result = await runMondayVerdict();
    revalidateTag("athlete-card");
    revalidatePath("/athlete/[slug]", "page");
    revalidatePath("/pt/athlete/[slug]", "page");
    revalidatePath("/athlete/[slug]/card.png");
    const origin = new URL(request.url).origin;
    const mail = await notifyMondayVerdict(origin);
    // Pacote nº 4 instr. 2: seal the week's events after the results (outside every user request).
    const log = await sealLogIfConfigured();
    // ORDEM 12/12 nº 1: the weekly public-chain stamp of the block just sealed, same scheduled task.
    const anchor = await anchorLogIfConfigured();
    return Response.json({ ok: true, placed: result.placed, held: result.held, mail, log, anchor });
  } catch {
    return Response.json({ ok: false, reason: "verdict_failed" }, { status: 500 });
  }
}
