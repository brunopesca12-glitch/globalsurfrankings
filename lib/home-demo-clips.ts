import { prisma } from "@/lib/db";
import { playableHomeDemoEntryIds, resolveHomeDemoClips, type DemoClipSet } from "@/lib/demo-clips";

/** Server-only. Looks up every id in GSR_DEMO_CLIP_ENTRY_IDS. Never throws. */
export async function loadHomeDemoClips(
  env: Record<string, string | undefined> = process.env,
): Promise<DemoClipSet | undefined> {
  return resolveHomeDemoClips(env, async (ids) => {
    const rows = await prisma.entry.findMany({
      where: { id: { in: [...ids] } },
      select: { id: true, videoUrl: true, media: { select: { entryId: true } } },
    });
    return playableHomeDemoEntryIds(rows);
  });
}
