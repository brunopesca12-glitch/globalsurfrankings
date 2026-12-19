import type { KnownWave } from "@/lib/duplicates";
import { prisma } from "@/lib/db";

type WaveReader = {
  entry: {
    findMany: (args: {
      select: { contentSha256: true; publicSha256: true; frameHashes: true; videoUrl: true };
    }) => Promise<{ contentSha256: string | null; publicSha256: string | null; frameHashes: string[]; videoUrl: string }[]>;
  };
  removedWaveFingerprint?: {
    findMany: (args: {
      select: { contentSha256: true; publicSha256: true; frameHashes: true };
    }) => Promise<{ contentSha256: string | null; publicSha256: string | null; frameHashes: string[] }[]>;
  };
};

/** Live entries plus fingerprints of waves the desk removed. */
export async function loadKnownWaves(client: WaveReader = prisma): Promise<KnownWave[]> {
  const live = await client.entry.findMany({
    select: { contentSha256: true, publicSha256: true, frameHashes: true, videoUrl: true },
  });
  const removed = client.removedWaveFingerprint?.findMany
    ? await client.removedWaveFingerprint.findMany({
        select: { contentSha256: true, publicSha256: true, frameHashes: true },
      })
    : [];
  return [
    ...live,
    ...removed.map((row) => ({
      contentSha256: row.contentSha256,
      publicSha256: row.publicSha256,
      frameHashes: row.frameHashes,
      videoUrl: "",
      withheld: true,
    })),
  ];
}
