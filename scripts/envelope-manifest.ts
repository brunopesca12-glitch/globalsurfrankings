/**
 * Builds the envelope manifest (one lower third per entry) from database rows.
 * Input: JSON array of { id, displayName, slug, spot, themeSlug, category, sex } read from the database.
 * Output: JSON array with the three lower-third lines for each entry. Nothing is typed by hand.
 * Usage: npx tsx scripts/envelope-manifest.ts rows.json > manifest.json
 */
import { readFileSync } from "node:fs";
import { themeBySlug } from "../lib/catalogue";
import { envelopeCaption } from "../lib/envelope";

type Row = { id: string; displayName: string; slug: string; spot: string | null; themeSlug: string; category: string; sex: string };

const rows = JSON.parse(readFileSync(process.argv[2]!, "utf8")) as Row[];
const manifest = rows.map((row) => {
  const theme = themeBySlug(row.themeSlug);
  if (!theme) throw new Error(`Unknown modality ${row.themeSlug} for ${row.id}`);
  return { id: row.id, slug: row.slug, ...envelopeCaption({ themeName: theme.name, category: row.category, sex: row.sex, displayName: row.displayName, spot: row.spot }) };
});
process.stdout.write(JSON.stringify(manifest, null, 1) + "\n");
