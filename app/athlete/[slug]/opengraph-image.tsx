import { ImageResponse } from "next/og";
import { AthleteCard, athleteCardSize } from "@/components/athlete/AthleteCard";
import { getAthleteCard } from "@/lib/athlete-card";
import { loadAthleteCardFonts } from "@/lib/athlete-card-fonts";

export const alt = "Global Surf Rankings athlete";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Link preview uses the same OG card as /athlete/[handle]/card.png?format=og. */
export default async function AthleteOpenGraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const card = await getAthleteCard(slug, "en");
  const fonts = await loadAthleteCardFonts();
  if (!card) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            background: "#0B0D0E",
            color: "#FFFFFF",
            padding: "72px",
          }}
        >
          <div style={{ display: "flex", fontSize: 28, letterSpacing: 6 }}>GLOBAL SURF RANKINGS</div>
          <div style={{ display: "flex", fontSize: 64, marginTop: 18 }}>The best wave wins.</div>
        </div>
      ),
      { ...athleteCardSize("og"), fonts },
    );
  }
  return new ImageResponse(<AthleteCard data={card} format="og" />, { ...athleteCardSize("og"), fonts });
}
