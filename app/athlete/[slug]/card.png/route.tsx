import { unstable_cache } from "next/cache";
import { ImageResponse } from "next/og";
import { AthleteCard, athleteCardSize, type AthleteCardFormat } from "@/components/athlete/AthleteCard";
import { athleteCardCacheKey, getAthleteCard } from "@/lib/athlete-card";
import { loadAthleteCardFonts } from "@/lib/athlete-card-fonts";
import { isPublicHandle } from "@/lib/reserved-handles";

export const runtime = "nodejs";

const FORMATS = new Set<AthleteCardFormat>(["post", "story", "og"]);

function parseFormat(value: string | null): AthleteCardFormat {
  if (value && FORMATS.has(value as AthleteCardFormat)) return value as AthleteCardFormat;
  return "post";
}

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isPublicHandle(slug)) return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  const format = parseFormat(url.searchParams.get("format"));
  const locale = url.searchParams.get("lang") === "pt" ? "pt" : "en";
  const download = url.searchParams.get("download") === "1";
  const card = await unstable_cache(() => getAthleteCard(slug, locale), athleteCardCacheKey(slug, locale), {
    tags: ["athlete-card", `athlete-card-${slug}`],
  })();
  if (!card) return new Response("Not found", { status: 404 });
  const size = athleteCardSize(format);
  const fonts = await loadAthleteCardFonts();
  const image = new ImageResponse(<AthleteCard data={card} format={format} />, {
    ...size,
    fonts,
    headers: {
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      "CDN-Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      "Vercel-Cache-Tag": `athlete-card,athlete-card-${slug}`,
    },
  });
  if (download) {
    image.headers.set("Content-Disposition", `attachment; filename="gsr-${slug}-w${card.week}.png"`);
  }
  return image;
}
