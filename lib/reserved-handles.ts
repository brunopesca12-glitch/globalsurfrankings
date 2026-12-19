/**
 * Handles that collide with a site route, a Next internal, or a public file.
 * Creation, profile completion, invites, and `/[handle]` all use this set.
 */
export const RESERVED_HANDLES = new Set(
  [
    "leaderboard",
    "league",
    "rules",
    "judge",
    "judges",
    "me",
    "athlete",
    "sponsors",
    "submit",
    "pt",
    "en",
    "api",
    "auth",
    "login",
    "logout",
    "signup",
    "sign-up",
    "sign-in",
    "register",
    "admin",
    "privacy",
    "terms",
    "verify",
    "log",
    "media",
    "constitution",
    "faq",
    "about",
    "settings",
    "account",
    "profile",
    "waves",
    "subrankings",
    "ranking",
    "rankings",
    "robots.txt",
    "sitemap.xml",
    "favicon.ico",
    "_next",
    "enter",
    "my-waves",
    "practice",
    "how-it-works",
    "documents",
    "documentos",
    "tenders",
    "surfers",
    "reset-password",
    "forgot-password",
    "guardian",
    "invite",
    "audit",
    "board",
    "calendar",
    "hashboards",
    "purse",
    "escrow",
    "eye",
    "verdict",
    "regulamento",
    "lineup",
    "videos",
    "t",
    "icon",
    "opengraph-image",
    "not-found",
  ].map((handle) => handle.toLowerCase()),
);

const HANDLE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function normalizeHandle(value: string): string {
  return value.trim().toLowerCase();
}

export function isReservedHandle(value: string): boolean {
  return RESERVED_HANDLES.has(normalizeHandle(value));
}

export function isHandleFormat(value: string): boolean {
  const handle = normalizeHandle(value);
  return handle.length >= 1 && handle.length <= 48 && HANDLE_PATTERN.test(handle);
}

export function isPublicHandle(value: string): boolean {
  return isHandleFormat(value) && !isReservedHandle(value);
}
