/** Same-origin stand-ins for the broken video.gsr.surf host. Distinct colors, no athlete identity. */
export const DEMO_CLIPS = ["ocean.mp4", "sand.mp4", "foam.mp4", "gold.mp4"] as const;

/** Hosts that only ever held stand-in clips. Real uploads are not in this list. */
export function isStandInHost(url: string): boolean {
  if (url.startsWith("/")) return false;
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return host === "video.gsr.surf" || host === "demo.gsr.surf" || host === "upload.gsr.surf";
  } catch {
    return false;
  }
}

export function isUnplayableHost(url: string): boolean {
  if (url.startsWith("/")) return false;
  try {
    new URL(url);
  } catch {
    return true;
  }
  return isStandInHost(url);
}

function hash(seed: string): number {
  let value = 0;
  for (let i = 0; i < seed.length; i += 1) value = (value * 33 + seed.charCodeAt(i)) >>> 0;
  return value;
}

export function demoClipFor(seed: string): (typeof DEMO_CLIPS)[number] {
  return DEMO_CLIPS[hash(seed) % DEMO_CLIPS.length]!;
}

/** Two sides of one ballot always get different clips. */
export function demoPair(ballotId: string): { drawn: string; board: string } {
  const drawn = demoClipFor(`${ballotId}:drawn`);
  let board = demoClipFor(`${ballotId}:board`);
  if (board === drawn) board = DEMO_CLIPS[(DEMO_CLIPS.indexOf(drawn) + 1) % DEMO_CLIPS.length]!;
  return { drawn: `/demo-waves/${drawn}`, board: `/demo-waves/${board}` };
}

/**
 * Staging-only home demo. GSR_DEMO_CLIP_ENTRY_IDS is a comma-separated list of Entry ids
 * (three or more; the first three are incoming, first, and second). Each plays through
 * /media/entries/<id>. Never active when VERCEL_ENV is production — an explicit check
 * falls back to the shipped /demo-waves stand-ins even if the env var is set.
 * A missing, malformed, or unplayable id also falls back; the home must not error.
 */
export type DemoClipSet = { ocean: string; sand: string; foam: string };

const ENTRY_ID = /^[a-z0-9]{20,32}$/;
const HOME_DEMO_SLOTS = 3;

export function parseHomeDemoClipIds(raw: string | undefined): string[] | undefined {
  const ids = (raw ?? "").split(",").map((id) => id.trim()).filter(Boolean);
  if (ids.length < HOME_DEMO_SLOTS) return undefined;
  if (!ids.every((id) => ENTRY_ID.test(id))) return undefined;
  return ids;
}

export function homeDemoClips(env: Record<string, string | undefined> = process.env): DemoClipSet | undefined {
  if (env.VERCEL_ENV === "production") return undefined;
  const ids = parseHomeDemoClipIds(env.GSR_DEMO_CLIP_ENTRY_IDS);
  if (!ids) return undefined;
  const [ocean, sand, foam] = ids;
  return {
    ocean: `/media/entries/${ocean}`,
    sand: `/media/entries/${sand}`,
    foam: `/media/entries/${foam}`,
  };
}

/**
 * Same production and parse rules as homeDemoClips, then checks that every parsed id is
 * present and playable. A lookup failure, a missing id, or a thrown error returns undefined
 * so the home can keep the current /demo-waves demo and never surface an error.
 */
export async function resolveHomeDemoClips(
  env: Record<string, string | undefined> = process.env,
  present?: (ids: readonly string[]) => Promise<ReadonlySet<string>> | ReadonlySet<string>,
): Promise<DemoClipSet | undefined> {
  try {
    if (env.VERCEL_ENV === "production") return undefined;
    const ids = parseHomeDemoClipIds(env.GSR_DEMO_CLIP_ENTRY_IDS);
    if (!ids) return undefined;
    if (present) {
      const found = await present(ids);
      if (ids.some((id) => !found.has(id))) return undefined;
    }
    return homeDemoClips(env);
  } catch {
    return undefined;
  }
}

/** An id is playable when it has EntryMedia or a /media/entries/ URL, not a colored stand-in. */
export function playableHomeDemoEntryIds(
  rows: { id: string; videoUrl: string | null; media: { entryId: string } | null }[],
): Set<string> {
  const ok = new Set<string>();
  for (const row of rows) {
    if (row.media != null || (row.videoUrl != null && row.videoUrl.startsWith("/media/entries/"))) {
      ok.add(row.id);
    }
  }
  return ok;
}

