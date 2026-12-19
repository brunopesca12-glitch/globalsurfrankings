import { prisma } from "@/lib/db";

const MAX_REFERENCES = 2;

/** Copy up to two keyframes from a newly cleared wave onto the athlete profile. */
export async function rememberReferenceFrames(athleteId: string, entryId: string): Promise<void> {
  if (!prisma.athleteReferenceFrame) return;
  const existing = await prisma.athleteReferenceFrame.count({ where: { athleteId } });
  if (existing >= MAX_REFERENCES) return;
  const frames = await prisma.entryKeyframe.findMany({
    where: { entryId },
    orderBy: { position: "asc" },
    select: { bytes: true, position: true },
  });
  if (frames.length === 0) return;
  const pick =
    frames.length === 1
      ? [frames[0]!]
      : [frames[Math.floor(frames.length / 2)]!, frames[Math.min(frames.length - 1, Math.floor(frames.length / 2) + 1)]!];
  let position = existing;
  for (const frame of pick) {
    if (position >= MAX_REFERENCES) break;
    await prisma.athleteReferenceFrame.create({
      data: {
        athleteId,
        position,
        bytes: frame.bytes,
        sourceEntryId: entryId,
      },
    });
    position += 1;
  }
}

export async function loadReferenceFrames(athleteId: string): Promise<{ mimeType: "image/jpeg"; bytes: Uint8Array }[]> {
  if (!prisma.athleteReferenceFrame) return [];
  const rows = await prisma.athleteReferenceFrame.findMany({
    where: { athleteId },
    orderBy: { position: "asc" },
    take: MAX_REFERENCES,
    select: { bytes: true },
  });
  return rows.map((row) => ({ mimeType: "image/jpeg" as const, bytes: new Uint8Array(row.bytes) }));
}
