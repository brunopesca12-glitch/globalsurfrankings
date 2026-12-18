/**
 * Founding Presenter seat.
 * Empty by default: no strip, no suffix, no "[YOUR BRAND]".
 * A configured seat is a real name plus an optional dark brand color and official logo.
 * Brand color is for the leaderboard strip and the name underline only.
 */

export type FoundingPresenter = {
  name: string;
  /** Dark brand color. Used only on the leaderboard strip and the name underline. */
  color: string;
  /** Official logo URL. Drawn at its own aspect ratio, never recolored. */
  logoSrc: string | null;
};

const COLOR = /^#(?:[0-9a-fA-F]{6})$/;

/** A blank seat, a bracket placeholder, or the words "your brand". */
export function emptyPresenterSeat(name: string | null | undefined): boolean {
  const clean = (name ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return true;
  if (/^\[.*\]$/.test(clean)) return true;
  if (/your brand/i.test(clean)) return true;
  return false;
}

export function readFoundingPresenter(env: NodeJS.ProcessEnv = process.env): FoundingPresenter | null {
  const name = (env.GSR_FOUNDING_PRESENTER_NAME ?? "").replace(/\s+/g, " ").trim();
  if (emptyPresenterSeat(name)) return null;
  const color = (env.GSR_FOUNDING_PRESENTER_COLOR ?? "").trim();
  const logo = (env.GSR_FOUNDING_PRESENTER_LOGO ?? "").trim();
  return {
    name: name.slice(0, 80),
    color: COLOR.test(color) ? color : "#0b0d0e",
    logoSrc: logo || null,
  };
}
