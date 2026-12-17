import type { Metadata } from "next";
import { ageBand, saoPauloToday, type AgeBand } from "@/lib/age";

export type AccountState = "ACTIVE" | "PENDING_GUARDIAN";
export type Visibility = "pending-guardian" | "ranked-private" | "public";

export type AccountAccess = {
  band: AgeBand | null;
  visibility: Visibility;
  /** Pending accounts cannot enter. An accepted minor can. */
  upload: boolean;
  /** Pending accounts are omitted. Accepted minors are on the board under a nickname. */
  onBoard: boolean;
  publicProfile: boolean;
  publicVideo: boolean;
  noindex: boolean;
  follow: boolean;
  wallet: boolean;
  judgeNamePublic: boolean;
};

export const PENDING_UPLOAD_MESSAGE =
  "Your guardian has not accepted yet. You can sign in, and you cannot enter a wave until they do.";

export const X_ROBOTS_NOINDEX = "noindex, nofollow";

const PENDING: Omit<AccountAccess, "band"> = {
  visibility: "pending-guardian",
  upload: false,
  onBoard: false,
  publicProfile: false,
  publicVideo: false,
  noindex: true,
  follow: false,
  wallet: false,
  judgeNamePublic: false,
};

const RANKED_PRIVATE: Omit<AccountAccess, "band"> = {
  visibility: "ranked-private",
  upload: true,
  onBoard: true,
  publicProfile: false,
  publicVideo: false,
  noindex: true,
  follow: false,
  wallet: false,
  judgeNamePublic: false,
};

const PUBLIC: Omit<AccountAccess, "band"> = {
  visibility: "public",
  upload: true,
  onBoard: true,
  publicProfile: true,
  publicVideo: true,
  noindex: false,
  follow: true,
  wallet: true,
  judgeNamePublic: true,
};

/**
 * Band-level check. Pages and routes use `athleteAccess`, which requires the whole record.
 * A pending guardian decision stays closed. Turning 18 does not publish a former minor.
 */
export function accountAccess(input: {
  birthIso: string;
  todayIso: string;
  status: AccountState;
  /** Opened while under 18. Stays private after the 18th birthday until they opt in. */
  signedUpMinor: boolean;
  publicOptIn: boolean;
}): AccountAccess {
  const band = ageBand(input.birthIso, input.todayIso);
  if (input.status === "PENDING_GUARDIAN") return { ...PENDING, band };
  if (band === "18+" && input.signedUpMinor && !input.publicOptIn) return { ...RANKED_PRIVATE, band, upload: true };
  if (band === "18+") return { ...PUBLIC, band };
  if (band === "13-15" || band === "16-17") return { ...RANKED_PRIVATE, band };
  return { ...RANKED_PRIVATE, band, upload: false, onBoard: false };
}

export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Every public surface must pass this whole record. The flags are not optional. */
export type VisibilitySubject = {
  birthDate: Date | null;
  accountStatus: AccountState;
  signedUpMinor: boolean;
  publicOptIn: boolean;
};

export function athleteAccess(subject: VisibilitySubject, today = new Date()): AccountAccess {
  const todayIso = saoPauloToday(today);
  if (!subject.birthDate) {
    if (subject.accountStatus === "PENDING_GUARDIAN") {
      return accountAccess({ birthIso: "invalid", todayIso, status: subject.accountStatus, signedUpMinor: true, publicOptIn: false });
    }
    if (subject.signedUpMinor && !subject.publicOptIn) return { ...RANKED_PRIVATE, band: "18+", upload: true };
    return { ...PUBLIC, band: "18+" };
  }
  return accountAccess({
    birthIso: isoDate(subject.birthDate),
    todayIso,
    status: subject.accountStatus,
    signedUpMinor: subject.signedUpMinor,
    publicOptIn: subject.publicOptIn,
  });
}

export const VISIBILITY_SURFACES = [
  "profile",
  "video",
  "media",
  "lineup",
  "share",
  "card",
  "feed",
  "follow",
  "judgeName",
  "sitemap",
  "receipt",
] as const;

export type VisibilitySurface = (typeof VISIBILITY_SURFACES)[number];

/** What each public surface is allowed to show. All of them use `athleteAccess`. */
/** Anonymous visitors never receive a minor's file. The owner and an admin may. Judges use the judge route. */
export function entryMediaAudience(input: {
  publicVideo: boolean;
  viewerId?: string | null;
  ownerId: string;
  viewerRole?: string | null;
}): "public" | "private" | "hidden" {
  if (input.publicVideo) return "public";
  if (input.viewerRole === "ADMIN") return "private";
  if (input.viewerId && input.viewerId === input.ownerId) return "private";
  return "hidden";
}

/** The signed-in owner, or an admin, may open a wave that has not been placed yet. */
export function ownerMayOpenUnplaced(input: {
  viewerId?: string | null;
  ownerId: string;
  viewerRole?: string | null;
}): boolean {
  if (input.viewerRole === "ADMIN") return true;
  return input.viewerId != null && input.viewerId === input.ownerId;
}

/**
 * Placed waves keep the public/private rule. A pending or unplaced wave's enveloped file
 * is only for its owner and an admin.
 */
export function waveFileAudience(input: {
  placed: boolean;
  publicVideo: boolean;
  viewerId?: string | null;
  ownerId: string;
  viewerRole?: string | null;
}): "public" | "private" | "hidden" {
  if (!input.placed) return ownerMayOpenUnplaced(input) ? "private" : "hidden";
  return entryMediaAudience(input);
}

export function surfaceIsOpen(access: AccountAccess, surface: VisibilitySurface): boolean {
  switch (surface) {
    case "profile":
    case "sitemap":
      return access.publicProfile;
    case "video":
    case "media":
    case "lineup":
    case "share":
    case "card":
    case "feed":
    case "receipt":
      return access.publicVideo;
    case "follow":
      return access.follow;
    case "judgeName":
      return access.judgeNamePublic;
  }
}

export function followAllowed(viewer: AccountAccess, target: AccountAccess): boolean {
  return viewer.follow && target.follow;
}

/** No direct messages exist. This is the rule if a message path is added. */
export function directMessageAllowed(left: AgeBand, right: AgeBand): boolean {
  const minor = (band: AgeBand) => band === "13-15" || band === "16-17";
  if (left === "under-13" || right === "under-13") return false;
  if (minor(left) && right === "18+") return false;
  if (minor(right) && left === "18+") return false;
  return true;
}

export function xRobotsTag(noindex: boolean): Record<string, string> {
  return noindex ? { "X-Robots-Tag": X_ROBOTS_NOINDEX } : {};
}

export function pageRobots(noindex: boolean): Metadata["robots"] {
  return noindex ? { index: false, follow: false } : { index: true, follow: true };
}

/** Brand image only. A minor's frame, photo, and name stay off the card. */
export function openGraphForPrivate(): { images: string[]; showsVideoFrame: false; showsRealName: false } {
  return {
    images: ["/opengraph-image"],
    showsVideoFrame: false,
    showsRealName: false,
  };
}

export function indexablePaths(input: {
  staticPaths: readonly string[];
  people: readonly { path: string; indexable: boolean }[];
}): string[] {
  return [...input.staticPaths, ...input.people.filter((person) => person.indexable).map((person) => person.path)];
}

/** The athlete cannot change date of birth. The desk can. */
export function resolveBirthDate(
  current: string,
  proposed: string | null,
  actor: "user" | "desk",
): { birthDate: string; changed: boolean } {
  if (actor === "desk" && proposed && proposed !== current && /^\d{4}-\d{2}-\d{2}$/.test(proposed)) {
    return { birthDate: proposed, changed: true };
  }
  return { birthDate: current, changed: false };
}

export function consentRetainedAfterDeletion<T extends { userId: string | null }>(
  proof: T,
): Omit<T, "userId"> {
  const kept: Omit<T, "userId"> & { userId?: string | null } = { ...proof };
  delete kept.userId;
  return kept;
}
