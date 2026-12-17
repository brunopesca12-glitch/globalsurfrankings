import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { EnvelopeCaption } from "@/lib/envelope";
import { coverLines, weekSeasonLine } from "@/lib/nomenclature";

/**
 * The two per-wave layers of the envelope, drawn at render time (lib/envelope-render.ts):
 * the division line of the opening card and the lower third (division · name · spot). Everything else in the
 * envelope is a static picture from the approved reference (assets/envelope/, scripts/envelope-assets.py).
 * Sizes, colours and positions follow render_art32_lt.py / envelope.py at 1280×720 (s = 720/1080).
 * next/og (satori + resvg) ships with Next.js: no new dependency, no new service.
 */
export const ENVELOPE_W = 1280;
export const ENVELOPE_H = 720;
const S = Math.min(ENVELOPE_W, ENVELOPE_H) / 1080;
const OCEAN = "11, 46, 79";
const PAPER = "rgb(245, 241, 232)";
const SAND = "rgb(216, 195, 160)";

export const ENVELOPE_ASSET_DIR = path.join(process.cwd(), "assets", "envelope");

type Fonts = { serifItalic: Buffer; serifBold: Buffer; serifSemiBold: Buffer; sans600: Buffer; sans500: Buffer; display: Buffer };
let fontsPromise: Promise<Fonts> | null = null;

function loadFonts(): Promise<Fonts> {
  fontsPromise ??= (async () => {
    const dir = path.join(ENVELOPE_ASSET_DIR, "fonts");
    const [serifItalic, serifBold, serifSemiBold, sans600, sans500, display] = await Promise.all([
      readFile(path.join(dir, "GSREnvelopeSerif-Italic-500.ttf")),
      readFile(path.join(dir, "GSREnvelopeSerif-700.ttf")),
      readFile(path.join(dir, "GSREnvelopeSerif-600.ttf")),
      readFile(path.join(dir, "Inter-600.ttf")),
      readFile(path.join(dir, "Inter-500.ttf")),
      readFile(path.join(dir, "Anton-Regular.ttf")),
    ]);
    return { serifItalic, serifBold, serifSemiBold, sans600, sans500, display };
  })();
  fontsPromise.catch(() => {
    fontsPromise = null;
  });
  return fontsPromise;
}

async function png(element: React.ReactElement): Promise<Buffer> {
  const fonts = await loadFonts();
  const response = new ImageResponse(element, {
    width: ENVELOPE_W,
    height: ENVELOPE_H,
    fonts: [
      { name: "Serif", data: fonts.serifItalic, weight: 500, style: "italic" },
      { name: "Serif", data: fonts.serifBold, weight: 700, style: "normal" },
      { name: "Serif", data: fonts.serifSemiBold, weight: 600, style: "normal" },
      { name: "Sans", data: fonts.sans600, weight: 600, style: "normal" },
      { name: "Sans", data: fonts.sans500, weight: 500, style: "normal" },
      { name: "Display", data: fonts.display, weight: 400, style: "normal" },
    ],
  });
  return Buffer.from(await response.arrayBuffer());
}

/** The reference cards set the apostrophe as a typographic one (Men’s). */
export function typographic(text: string): string {
  return text.replace(/'/g, "’");
}

/** Same shrink-to-fit as envelope.py fit(): the line never runs past 86 % of the width. */
export function titleFontSize(title: string): number {
  const base = Math.floor(78 * S);
  // Serif italic averages ~0.46 em per character.
  const fit = Math.floor((ENVELOPE_W * 0.86) / Math.max(1, title.length * 0.46));
  return Math.max(10, Math.min(base, fit));
}

/** Opening card, division line only (transparent): centred, baseline at ry + 100·s, as in render_art32_lt.py intro(). */
export function openingTitleLayer(caption: EnvelopeCaption): Promise<Buffer> {
  const top = ENVELOPE_H * 0.4;
  const ry = top + Math.floor(110 * S);
  const baseline = ry + Math.floor(100 * S);
  const size = titleFontSize(caption.title);
  // Line box = 1 em; the serif's baseline sits ~0.8 em below the top of the box.
  const boxTop = Math.round(baseline - size * 0.8);
  return png(
    <div style={{ display: "flex", width: "100%", height: "100%", position: "relative" }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: boxTop,
          width: "100%",
          display: "flex",
          justifyContent: "center",
          fontFamily: "Serif",
          fontStyle: "italic",
          fontWeight: 500,
          fontSize: size,
          lineHeight: 1,
          color: PAPER,
        }}
      >
        {typographic(caption.title)}
      </div>
    </div>,
  );
}

/** Lower third (transparent): division / name / spot on an ocean panel with a sand bar, bottom-left, as envelope.py make_lower_third(). */
export function lowerThirdLayer(caption: EnvelopeCaption): Promise<Buffer> {
  const m = Math.floor(48 * S);
  const pad = Math.floor(26 * S);
  const bar = Math.floor(6 * S);
  const h = Math.floor(132 * S);
  const tagSize = Math.floor(15 * S);
  const nameSize = Math.floor(46 * S);
  const metaSize = Math.floor(21 * S);
  const y0 = ENVELOPE_H - m - h;
  const line = (baseline: number, size: number, ratio = 0.78) => Math.round(baseline - size * ratio);
  return png(
    <div style={{ display: "flex", width: "100%", height: "100%", position: "relative" }}>
      <div
        style={{
          position: "absolute",
          left: m,
          top: y0,
          height: h,
          maxWidth: ENVELOPE_W - 2 * m,
          display: "flex",
          flexDirection: "column",
          paddingLeft: pad,
          paddingRight: pad,
          backgroundColor: `rgba(${OCEAN}, ${215 / 255})`,
          borderLeft: `${bar}px solid ${SAND}`,
          boxShadow: `0 0 ${Math.floor(10 * S) * 2}px rgba(0, 0, 0, ${90 / 255})`,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: pad,
            top: line(Math.floor(34 * S), tagSize, 0.76),
            display: "flex",
            fontFamily: "Sans",
            fontWeight: 600,
            fontSize: tagSize,
            lineHeight: 1,
            letterSpacing: Math.floor(15 * S * 0.3),
            color: SAND,
            whiteSpace: "nowrap",
          }}
        >
          {typographic(caption.tag)}
        </div>
        <div
          style={{
            position: "absolute",
            left: pad,
            top: line(Math.floor(82 * S), nameSize, 0.8),
            display: "flex",
            fontFamily: "Serif",
            fontWeight: 700,
            fontSize: nameSize,
            lineHeight: 1,
            color: PAPER,
            whiteSpace: "nowrap",
          }}
        >
          {caption.name}
        </div>
        {caption.spot ? (
          <div
            style={{
              position: "absolute",
              left: pad,
              top: line(Math.floor(114 * S), metaSize, 0.76),
              display: "flex",
              fontFamily: "Sans",
              fontWeight: 500,
              fontSize: metaSize,
              lineHeight: 1,
              color: "rgba(245, 241, 232, 0.86)",
              whiteSpace: "nowrap",
            }}
          >
            {caption.spot}
          </div>
        ) : null}
        {/* Invisible copies give the panel its width (the widest of the three lines), like envelope.py. */}
        <div style={{ display: "flex", flexDirection: "column", opacity: 0, height: 0, overflow: "hidden" }}>
          <div style={{ display: "flex", fontFamily: "Sans", fontWeight: 600, fontSize: tagSize, letterSpacing: Math.floor(15 * S * 0.3), whiteSpace: "nowrap" }}>{typographic(caption.tag)}</div>
          <div style={{ display: "flex", fontFamily: "Serif", fontWeight: 700, fontSize: nameSize, whiteSpace: "nowrap" }}>{caption.name}</div>
          <div style={{ display: "flex", fontFamily: "Sans", fontWeight: 500, fontSize: metaSize, whiteSpace: "nowrap" }}>{caption.spot}</div>
        </div>
      </div>
    </div>,
  );
}

/* ---------------------------------------------------------------------------------------------------------------
 * New envelope standard (Bruno 15/12, approved 14:37; Art. 32 as rewritten 15/12 15:00; PACOTE lines 465-473).
 * Layout and typography follow the approved references /workspace/sponsors-cards/v6/cover_2lines_*.png (cover) and
 * v5/still_back*.png, v5/still_wave.png, v5/still_sub_rolex.png, drawn at 1920×1080; sizes below are those values
 * scaled by K = 1280/1920 to the platform's 1280×720.
 * ---------------------------------------------------------------------------------------------------------------- */
const K = ENVELOPE_W / 1920;
const k = (v: number) => Math.round(v * K * 100) / 100;
const CREAM = "rgb(245, 241, 232)";
const GOLD = "rgb(226, 196, 134)";
/** Playfair italic ascender (hhea) and the italic cap height, in em. */
const ITALIC_ASC = 1.082;

export type EnvelopeSponsors = {
  /** Modality Sponsor: starts the cover name. Empty/absent = no sponsor (launch). */
  modalitySponsor?: string | null;
  /** Founding Presenter / Leaderboard Sponsor: discreet subtitle on the back cover. */
  leaderboardSponsor?: string | null;
  /** Sub-ranking and its sponsor: the extra card, only in the sub-ranking context (Art. 32). */
  subRanking?: { name: string; sponsor: string } | null;
};

export type EnvelopeCover = {
  /** Column-2 title, with the Modality Sponsor in front when there is one. */
  title: string;
  week: number;
  season: number;
};

function sponsorText(value: string | null | undefined): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

/** The top-right GSR watermark (assets/envelope/bug.png), the only mark on the cover and on the wave. */
async function watermark(): Promise<string> {
  const bytes = await readFile(path.join(ENVELOPE_ASSET_DIR, "bug.png"));
  return `data:image/png;base64,${bytes.toString("base64")}`;
}

async function ocean(): Promise<string> {
  const bytes = await readFile(path.join(ENVELOPE_ASSET_DIR, "ocean-bg.png"));
  return `data:image/png;base64,${bytes.toString("base64")}`;
}

function background(src: string) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} width={ENVELOPE_W} height={ENVELOPE_H} alt="" style={{ position: "absolute", left: 0, top: 0 }} />
  );
}

/** Top of a satori line box (line-height 1) that puts the baseline at `baseline`, for the italic serif. */
function italicTop(baseline: number, size: number): number {
  return Math.round(baseline - size * ITALIC_ASC);
}

/** Shrink a line so it stays inside 88 % of the width (estimate by average glyph width). */
function fitSize(size: number, text: string, emPerChar: number): number {
  const fit = Math.floor((ENVELOPE_W * 0.88) / Math.max(1, text.length * emPerChar));
  return Math.max(10, Math.min(size, fit));
}

/**
 * Cover, before the wave: the column-2 week name (starting with the Modality Sponsor when there is one), on two lines
 * when long (line 2 "OF THE WEEK", slightly smaller), then "WEEK n · SEASON yyyy"; only the GSR watermark top-right.
 * Lettering is the site heading face (Anton), bold condensed sans, uppercase, as on the sponsors cards.
 * No written "Global Surf Rankings", no Founding Presenter.
 */
export async function coverLayer(cover: EnvelopeCover): Promise<Buffer> {
  const [bg, mark] = await Promise.all([ocean(), watermark()]);
  const lines = coverLines(cover.title);
  const two = lines.line2 !== null;
  const size1 = fitSize(k(two ? 128 : 92), lines.line1.toUpperCase(), 0.55);
  const size2 = Math.round(size1 * (96 / 128));
  // Two lines: v6 baselines 520 and 660, week line 770. One line: v5 baseline 560, week line 690 (1920×1080).
  const base1 = k(two ? 520 : 560);
  const base2 = k(660);
  const baseWeek = k(two ? 770 : 690);
  const weekSize = k(24);
  const display = (text: string, baseline: number, size: number) => (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: Math.round(baseline - size * 0.82),
        width: "100%",
        display: "flex",
        justifyContent: "center",
        fontFamily: "Display",
        fontWeight: 400,
        fontSize: size,
        lineHeight: 1,
        letterSpacing: Math.round(size * 0.02),
        color: CREAM,
        whiteSpace: "nowrap",
      }}
    >
      {text.toUpperCase()}
    </div>
  );
  return png(
    <div style={{ display: "flex", width: "100%", height: "100%", position: "relative" }}>
      {background(bg)}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={mark} width={ENVELOPE_W} height={ENVELOPE_H} alt="" style={{ position: "absolute", left: 0, top: 0 }} />
      {display(lines.line1, base1, size1)}
      {two ? display(lines.line2!, base2, size2) : null}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: Math.round(baseWeek - weekSize * 0.95),
          width: "100%",
          display: "flex",
          justifyContent: "center",
          fontFamily: "Sans",
          fontWeight: 600,
          fontSize: weekSize,
          lineHeight: 1,
          letterSpacing: k(7),
          color: GOLD,
          whiteSpace: "nowrap",
        }}
      >
        {weekSeasonLine(cover.week, cover.season)}
      </div>
    </div>,
  );
}

/**
 * Back cover: "GLOBAL SURF RANKINGS" in the site heading face, with "presented by [Founding Presenter]" as a discreet
 * subtitle only when that sponsor exists; "The best surfer wins." in upright sans; gsr.surf; GSR top-right.
 */
export async function backCoverLayer(leaderboardSponsor?: string | null): Promise<Buffer> {
  const [bg, mark] = await Promise.all([ocean(), watermark()]);
  const sponsor = sponsorText(leaderboardSponsor);
  const title = "GLOBAL SURF RANKINGS";
  const titleSize = fitSize(k(78), title, 0.52);
  const subSize = k(22);
  const tagSize = k(44);
  const domainSize = k(36);
  const centred = (baseline: number, size: number, asc: number) => ({
    position: "absolute" as const,
    left: 0,
    top: Math.round(baseline - size * asc),
    width: "100%",
    display: "flex",
    justifyContent: "center",
    lineHeight: 1,
    whiteSpace: "nowrap" as const,
  });
  return png(
    <div style={{ display: "flex", width: "100%", height: "100%", position: "relative" }}>
      {background(bg)}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={mark} width={ENVELOPE_W} height={ENVELOPE_H} alt="" style={{ position: "absolute", left: 0, top: 0 }} />
      <div
        style={{
          ...centred(k(150), titleSize, 0.82),
          fontFamily: "Display",
          fontWeight: 400,
          fontSize: titleSize,
          letterSpacing: Math.round(titleSize * 0.02),
          color: CREAM,
        }}
      >
        {title}
      </div>
      {sponsor ? (
        <div
          style={{
            ...centred(k(228), subSize, 0.95),
            fontFamily: "Sans",
            fontWeight: 600,
            fontSize: subSize,
            letterSpacing: k(5),
            color: SAND,
          }}
        >
          {`PRESENTED BY ${sponsor.toUpperCase()}`}
        </div>
      ) : null}
      <div
        style={{
          ...centred(k(520), tagSize, 0.95),
          fontFamily: "Sans",
          fontWeight: 500,
          fontSize: tagSize,
          color: CREAM,
        }}
      >
        The best surfer wins.
      </div>
      <div
        style={{
          ...centred(k(968), domainSize, 0.95),
          fontFamily: "Sans",
          fontWeight: 600,
          fontSize: domainSize,
          color: CREAM,
        }}
      >
        gsr.surf
      </div>
    </div>,
  );
}

/** Extra card after the back cover (≤1.5 s): "[Sub-ranking] by [brand]". */
export async function subRankingCardLayer(card: { name: string; sponsor: string }): Promise<Buffer> {
  const bg = await ocean();
  const nameSize = fitSize(k(120), card.name, 0.52);
  const bySize = k(44);
  const brandSize = k(64);
  return png(
    <div style={{ display: "flex", width: "100%", height: "100%", position: "relative" }}>
      {background(bg)}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: Math.round(k(540) - nameSize * 1.0),
          width: "100%",
          display: "flex",
          justifyContent: "center",
          fontFamily: "Serif",
          fontWeight: 600,
          fontSize: nameSize,
          lineHeight: 1,
          color: CREAM,
          whiteSpace: "nowrap",
        }}
      >
        {typographic(card.name)}
      </div>
      <div
        style={{
          position: "absolute",
          left: Math.round(ENVELOPE_W / 2 - k(45)),
          top: Math.round(k(640)),
          width: Math.round(k(90)),
          height: Math.max(1, Math.round(k(2))),
          display: "flex",
          backgroundColor: GOLD,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: italicTop(k(712), bySize),
          width: "100%",
          display: "flex",
          justifyContent: "center",
          fontFamily: "Serif",
          fontStyle: "italic",
          fontWeight: 500,
          fontSize: bySize,
          lineHeight: 1,
          color: SAND,
        }}
      >
        by
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: Math.round(k(830) - brandSize * 1.0),
          width: "100%",
          display: "flex",
          justifyContent: "center",
          fontFamily: "Serif",
          fontWeight: 700,
          fontSize: brandSize,
          lineHeight: 1,
          letterSpacing: k(4),
          color: GOLD,
          whiteSpace: "nowrap",
        }}
      >
        {card.sponsor.toUpperCase()}
      </div>
    </div>,
  );
}

/**
 * Athlete caption during the wave (v5 ov_plate): the athlete's name and, below, where the wave was surfed, on an
 * ocean plate with a gold bar, bottom-left. No modality or division line.
 */
export function athleteCaptionLayer(caption: Pick<EnvelopeCaption, "name" | "spot">): Promise<Buffer> {
  const x0 = k(48);
  const y1 = k(1022);
  const bh = k(104);
  const y0 = y1 - bh;
  const pad = k(34);
  const bar = k(7);
  const nameSize = k(52);
  const spotSize = k(25);
  return png(
    <div style={{ display: "flex", width: "100%", height: "100%", position: "relative" }}>
      <div
        style={{
          position: "absolute",
          left: x0,
          top: y0,
          height: bh,
          maxWidth: ENVELOPE_W - 2 * x0,
          display: "flex",
          flexDirection: "column",
          paddingLeft: pad,
          paddingRight: pad,
          backgroundColor: "rgba(12, 40, 70, 0.933)",
          borderLeft: `${bar}px solid ${GOLD}`,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: pad,
            top: Math.round(k(58) - nameSize * 1.0),
            display: "flex",
            fontFamily: "Serif",
            fontWeight: 700,
            fontSize: nameSize,
            lineHeight: 1,
            color: CREAM,
            whiteSpace: "nowrap",
          }}
        >
          {caption.name}
        </div>
        {caption.spot ? (
          <div
            style={{
              position: "absolute",
              left: pad,
              top: Math.round(k(92) - spotSize * 0.95),
              display: "flex",
              fontFamily: "Sans",
              fontWeight: 500,
              fontSize: spotSize,
              lineHeight: 1,
              color: "rgb(225, 230, 235)",
              whiteSpace: "nowrap",
            }}
          >
            {caption.spot}
          </div>
        ) : null}
        <div style={{ display: "flex", flexDirection: "column", opacity: 0, height: 0, overflow: "hidden" }}>
          <div style={{ display: "flex", fontFamily: "Serif", fontWeight: 700, fontSize: nameSize, whiteSpace: "nowrap" }}>{caption.name}</div>
          <div style={{ display: "flex", fontFamily: "Sans", fontWeight: 500, fontSize: spotSize, whiteSpace: "nowrap" }}>{caption.spot}</div>
        </div>
      </div>
    </div>,
  );
}
