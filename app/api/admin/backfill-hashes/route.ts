import { auth } from "@/lib/auth";
import { cronAuthorized } from "@/lib/cron-auth";
import { backfillMissingWaveHashes } from "@/lib/recompute-hashes";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** Optional cap so one call stays inside maxDuration. No query means every missing wave. */
const MAX_LIMIT = 25;

function parseLimit(request: Request): number | undefined {
  const raw = new URL(request.url).searchParams.get("limit");
  if (raw == null || raw.trim() === "") return undefined;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) return undefined;
  return Math.min(value, MAX_LIMIT);
}

async function authorize(request: Request): Promise<"ok" | "unauthenticated" | "forbidden"> {
  const session = await auth();
  if (session?.user?.role === "ADMIN" && session.user.amr === "passkey") return "ok";
  if (session?.user?.role === "ADMIN") return "forbidden";
  if (cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) return "ok";
  if (session?.user) return "forbidden";
  return "unauthenticated";
}

/** Desk or cron trigger: recompute missing wave fingerprints inside the Vercel runtime. */
export async function POST(request: Request) {
  const access = await authorize(request);
  if (access === "forbidden") {
    return Response.json({ ok: false, reason: "forbidden" }, { status: 403 });
  }
  if (access !== "ok") {
    return Response.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }
  const limit = parseLimit(request);
  const result = await backfillMissingWaveHashes(limit ? { limit } : undefined);
  return Response.json({
    beforeMissing: result.beforeMissing,
    afterMissing: result.afterMissing,
    updated: result.updated,
    updatedIds: result.updatedIds,
    missingFileIds: result.missingFileIds,
    failed: result.failed,
  });
}
