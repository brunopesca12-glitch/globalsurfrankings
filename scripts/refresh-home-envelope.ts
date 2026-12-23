/**
 * Rebuild assets/showcase/home-pool-envelope.mp4 with the current back cover.
 * Pass the original wave as argv[2] to re-render the whole envelope.
 * Without a source file, the existing envelope is kept and only the back cover
 * is replaced with the current renderer card ("The best wave wins.").
 * Never mirrors or trims the wave.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { envelopeCaption } from "../lib/envelope";
import { backCoverLayer } from "../lib/envelope-layers";
import { envelopeDuration, renderEnvelope } from "../lib/envelope-render";
import { HOME_SHOWCASE_FILE } from "../lib/showcase-file";
import { ffmpegPath, parseDuration } from "../lib/video-frames";
import { ENVELOPE_TIMING } from "../lib/envelope";

async function renderFromSource(sourcePath: string) {
  const source = new Uint8Array(readFileSync(sourcePath));
  const caption = envelopeCaption({
    themeName: "Pool Ride",
    category: "OPEN",
    sex: "M",
    displayName: "Nereu Valcora",
    spot: "Itacoatiara",
  });
  const rendered = await renderEnvelope(
    source,
    caption,
    { cover: { title: "Wave Pool Ride of the Week", week: 1, season: 2027 }, context: "main" },
    { timeoutMs: 300_000 },
  );
  writeFileSync(HOME_SHOWCASE_FILE, rendered.bytes);
  console.log(JSON.stringify({ mode: "source", bytes: rendered.bytes.byteLength, probe: rendered.probe, ms: rendered.ms }));
}

async function replaceBackCover() {
  const dir = mkdtempSync(path.join(tmpdir(), "gsr-home-back-"));
  const backPath = path.join(dir, "back.png");
  writeFileSync(backPath, await backCoverLayer(null));
  const probe = spawnSync(ffmpegPath(), ["-hide_banner", "-i", HOME_SHOWCASE_FILE]).stderr.toString();
  const duration = parseDuration(probe);
  if (!duration) throw new Error("could not read homepage envelope duration");
  const { introS, outroS, crossfadeS } = ENVELOPE_TIMING;
  const waveSeconds = duration - introS - outroS + 2 * crossfadeS;
  const fadeStart = introS - crossfadeS + waveSeconds - crossfadeS;
  const output = path.join(dir, "out.mp4");
  const fps = "30000/1001";
  const done = spawnSync(
    ffmpegPath(),
    [
      "-hide_banner",
      "-y",
      "-i",
      HOME_SHOWCASE_FILE,
      "-loop",
      "1",
      "-t",
      outroS.toFixed(3),
      "-framerate",
      fps,
      "-i",
      backPath,
      "-filter_complex",
      `[1:v]fps=${fps},format=yuva420p,fade=t=in:st=0:d=${crossfadeS}:alpha=1,setpts=PTS+${fadeStart.toFixed(3)}/TB[back];[0:v][back]overlay=0:0:eof_action=pass,format=yuv420p[v]`,
      "-map",
      "[v]",
      "-map",
      "0:a?",
      "-t",
      duration.toFixed(3),
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "20",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-movflags",
      "+faststart",
      output,
    ],
    { encoding: "utf8" },
  );
  if (done.status !== 0) throw new Error(done.stderr || "ffmpeg failed");
  writeFileSync(HOME_SHOWCASE_FILE, readFileSync(output));
  console.log(JSON.stringify({ mode: "back-cover", duration, waveSeconds, fadeStart, expected: envelopeDuration(waveSeconds) }));
}

const source = process.argv[2];
const run = source ? renderFromSource(source) : replaceBackCover();
run.catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
