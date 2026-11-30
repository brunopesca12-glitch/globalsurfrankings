import { prisma } from "@/lib/db";
import { dueFootageWhere } from "@/lib/footage-hold";
import { loadHeldFootageIds } from "@/lib/held-footage";
import { resolveKeyframeClock } from "@/lib/keyframe-retention";
import { cronAuthorized } from "@/lib/monday";

export const dynamic = "force-dynamic";

/** Deletes private originals and keyframes whose retention date has passed. An open case, an unresolved flag, and a wave in review stay. Public copies and content hashes stay. */
export async function GET(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }
  const now = new Date();
  const heldForOriginals = await loadHeldFootageIds();
  const removed = await prisma.privateFootage.deleteMany({ where: dueFootageWhere(now, heldForOriginals) });
  const open = await prisma.entryKeyframe.findMany({
    where: { retainUntil: null },
    select: {
      id: true,
      createdAt: true,
      retainUntil: true,
      entry: {
        select: {
          createdAt: true,
          athlete: { select: { birthDate: true, user: { select: { signedUpMinor: true } } } },
        },
      },
    },
  });
  let stamped = 0;
  for (const row of open) {
    const clock = resolveKeyframeClock({
      id: row.id,
      createdAt: row.createdAt,
      retainUntil: row.retainUntil,
      entryCreatedAt: row.entry.createdAt,
      birthIso: row.entry.athlete.birthDate.toISOString().slice(0, 10),
      signedUpMinor: row.entry.athlete.user.signedUpMinor,
    });
    if (!clock.stamp) continue;
    await prisma.entryKeyframe.update({ where: { id: row.id }, data: { retainUntil: clock.retainUntil } });
    stamped += 1;
  }
  const heldForFrames = await loadHeldFootageIds();
  const frames = await prisma.entryKeyframe.deleteMany({ where: dueFootageWhere(now, heldForFrames) });
  return Response.json({
    ok: true,
    removed: removed.count,
    keyframes: frames.count,
    stamped,
    held: heldForFrames.length,
  });
}
