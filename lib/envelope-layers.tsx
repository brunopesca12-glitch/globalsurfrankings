import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { EnvelopeCaption } from "@/lib/envelope";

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

type Fonts = { serifItalic: Buffer; serifBold: Buffer; sans600: Buffer; sans500: Buffer };
let fontsPromise: Promise<Fonts> | null = null;

function loadFonts(): Promise<Fonts> {
  fontsPromise ??= (async () => {
    const dir = path.join(ENVELOPE_ASSET_DIR, "fonts");
    const [serifItalic, serifBold, sans600, sans500] = await Promise.all([
      readFile(path.join(dir, "GSREnvelopeSerif-Italic-500.ttf")),
      readFile(path.join(dir, "GSREnvelopeSerif-700.ttf")),
      readFile(path.join(dir, "Inter-600.ttf")),
      readFile(path.join(dir, "Inter-500.ttf")),
    ]);
    return { serifItalic, serifBold, sans600, sans500 };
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
      { name: "Sans", data: fonts.sans600, weight: 600, style: "normal" },
      { name: "Sans", data: fonts.sans500, weight: 500, style: "normal" },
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
