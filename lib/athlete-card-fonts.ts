import { readFile } from "node:fs/promises";
import path from "node:path";

export const ATHLETE_CARD_FONT_DIR = path.join(process.cwd(), "assets/athlete-card/fonts");

export async function loadAthleteCardFonts(): Promise<
  { name: string; data: ArrayBuffer; weight: 400 | 700; style: "normal" }[]
> {
  const [anton, inter, interBold] = await Promise.all([
    readFile(path.join(ATHLETE_CARD_FONT_DIR, "Anton-Regular.ttf")),
    readFile(path.join(ATHLETE_CARD_FONT_DIR, "Inter-Regular.ttf")),
    readFile(path.join(ATHLETE_CARD_FONT_DIR, "Inter-Bold.ttf")),
  ]);
  return [
    { name: "Anton", data: anton.buffer.slice(anton.byteOffset, anton.byteOffset + anton.byteLength), weight: 400, style: "normal" },
    { name: "Inter", data: inter.buffer.slice(inter.byteOffset, inter.byteOffset + inter.byteLength), weight: 400, style: "normal" },
    { name: "Inter", data: interBold.buffer.slice(interBold.byteOffset, interBold.byteOffset + interBold.byteLength), weight: 700, style: "normal" },
  ];
}
