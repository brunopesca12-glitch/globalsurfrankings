import { prisma } from "@/lib/db";
import { isEnvelopedPath } from "@/lib/envelope";
import { athleteAccess } from "@/lib/minor-privacy";

export type SponsorSample = { entryId: string; slug: string; original: string };

/**
 * Up to three placed waves that already have the approved GSR envelope (Bruno 09/12 10:09: a short
 * enveloped wave under each sponsorship block). Only public videos. A read failure shows the placeholder.
 */
export async function loadSponsorSamples(limit = 3): Promise<SponsorSample[]> {
  try {
    const rows = await prisma.entryMedia.findMany({
      where: { envelopedPath: { startsWith: "enveloped/" }, entry: { status: "PLACED", theme: { slug: "wave-pool" }, category: "OPEN", sex: "M" } },
      select: {
        envelopedPath: true,
        entry: {
          select: {
            id: true,
            videoUrl: true,
            athlete: {
              select: {
                slug: true,
                birthDate: true,
                user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } },
              },
            },
          },
        },
      },
      take: 12,
    });
    return rows
      .filter((row) => isEnvelopedPath(row.envelopedPath) && row.entry.videoUrl)
      .filter(
        (row) =>
          athleteAccess({
            birthDate: row.entry.athlete.birthDate,
            accountStatus: row.entry.athlete.user.accountStatus,
            signedUpMinor: row.entry.athlete.user.signedUpMinor,
            publicOptIn: row.entry.athlete.user.publicOptIn,
          }).publicVideo,
      )
      .slice(0, limit)
      .map((row) => ({ entryId: row.entry.id, slug: row.entry.athlete.slug, original: row.entry.videoUrl }));
  } catch {
    return [];
  }
}
