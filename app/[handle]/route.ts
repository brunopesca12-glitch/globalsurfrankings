import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { keepPtPath } from "@/lib/locale-path";
import { missedPage } from "@/lib/missed-page";
import { isPublicHandle } from "@/lib/reserved-handles";
import { siteGateResponse } from "@/lib/site-gate";

export const dynamic = "force-dynamic";

/**
 * Short public address: /[handle] opens /athlete/[handle].
 * Unknown or reserved handles stay on the plain 404, never the app shell,
 * so a missing page does not load `_next` assets.
 */
async function respond(request: Request, { params }: { params: Promise<{ handle: string }> }): Promise<Response> {
  const denied = siteGateResponse(request.headers.get("authorization"));
  if (denied) return denied;
  const { handle } = await params;
  if (!isPublicHandle(handle)) return missedPage(request);
  try {
    const athlete = await prisma.athlete.findUnique({ where: { slug: handle }, select: { slug: true } });
    if (!athlete) return missedPage(request);
    const locale = request.headers.get("x-gsr-locale") === "pt" ? "pt" : "en";
    const destination = keepPtPath(`/athlete/${encodeURIComponent(athlete.slug)}`, locale);
    return NextResponse.redirect(new URL(destination, request.url), 307);
  } catch {
    return missedPage(request);
  }
}

export const GET = respond;
export const HEAD = respond;
