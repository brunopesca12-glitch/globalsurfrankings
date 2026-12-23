import { auth } from "@/lib/auth";
import { cronAuthorized } from "@/lib/cron-auth";
import { parseReEnvelopeLimit, reEnvelopeBatch } from "@/lib/re-envelope";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

async function authorize(request: Request): Promise<"ok" | "unauthenticated" | "forbidden"> {
  const session = await auth();
  if (session?.user?.role === "ADMIN" && session.user.amr === "passkey") return "ok";
  if (session?.user?.role === "ADMIN") return "forbidden";
  if (cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) return "ok";
  if (session?.user) return "forbidden";
  return "unauthenticated";
}

async function readBody(request: Request): Promise<{ limit?: unknown; entryIds?: unknown; force?: unknown }> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return {};
  try {
    const body = (await request.json()) as { limit?: unknown; entryIds?: unknown; force?: unknown };
    return body && typeof body === "object" ? body : {};
  } catch {
    return {};
  }
}

/**
 * Desk or cron trigger. A wave that already has a stored envelope is left unchanged, including when force is set.
 * POST JSON `{ limit, entryIds, force }`. Default limit 5 so one call stays
 * inside maxDuration. Auth: ADMIN session or `Authorization: Bearer $CRON_SECRET`.
 *
 * curl -X POST "$STAGING/api/admin/re-envelope" \
 *   -H "Authorization: Bearer $CRON_SECRET" \
 *   -H "Content-Type: application/json" \
 *   -d '{"limit":5}'
 */
export async function POST(request: Request) {
  const access = await authorize(request);
  if (access === "forbidden") {
    return Response.json({ ok: false, reason: "forbidden" }, { status: 403 });
  }
  if (access !== "ok") {
    return Response.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }
  const url = new URL(request.url);
  const body = await readBody(request);
  const limit = parseReEnvelopeLimit(body.limit ?? url.searchParams.get("limit"));
  const entryIds = Array.isArray(body.entryIds)
    ? body.entryIds.filter((id): id is string => typeof id === "string")
    : undefined;
  const force = body.force === true || url.searchParams.get("force") === "1";
  const result = await reEnvelopeBatch({ limit, entryIds, force });
  return Response.json({
    ok: true,
    processed: result.processed,
    envelopedPaths: result.envelopedPaths,
    remaining: result.remaining,
    remainingIds: result.remainingIds,
    failed: result.failed,
  });
}
