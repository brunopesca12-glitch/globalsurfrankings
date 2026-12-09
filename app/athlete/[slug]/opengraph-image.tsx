import { ImageResponse } from "next/og";
import { strongestModality } from "@/lib/athlete-card";
import { THEMES, themeBySlug } from "@/lib/catalogue";
import { prisma } from "@/lib/db";
import { getSeasonRankings, pointsForAthlete } from "@/lib/data";
import { formatPoints } from "@/lib/format";
import { athleteAccess } from "@/lib/minor-privacy";

export const alt = "Global Surf Rankings athlete";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Link preview for WhatsApp/Instagram (Bruno 09/12 10:25): name, season points and strongest modality.
 * A profile that cannot be public gets the plain GSR card, never the name.
 */
export default async function AthleteOpenGraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let card: { name: string; points: string; strongest: string } | null = null;
  try {
    const athlete = await prisma.athlete.findUnique({
      where: { slug },
      select: { id: true, displayName: true, birthDate: true, user: { select: { accountStatus: true, signedUpMinor: true, publicOptIn: true } } },
    });
    if (
      athlete &&
      athleteAccess({
        birthDate: athlete.birthDate,
        accountStatus: athlete.user.accountStatus,
        signedUpMinor: athlete.user.signedUpMinor,
        publicOptIn: athlete.user.publicOptIn,
      }).publicProfile
    ) {
      const editions = await getSeasonRankings();
      const best = strongestModality(editions, athlete.id, THEMES.map((theme) => theme.slug));
      card = {
        name: athlete.displayName,
        points: formatPoints(pointsForAthlete(editions, athlete.id)),
        strongest: best ? (themeBySlug(best)?.name ?? best) : "",
      };
    }
  } catch {
    card = null;
  }
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", background: "#fafafa", color: "#0b0d0e", padding: "72px", borderTop: "24px solid #c8ff3d" }}>
        <div style={{ display: "flex", fontSize: 28, letterSpacing: 6, color: "#3f6b00" }}>GLOBAL SURF RANKINGS</div>
        <div style={{ display: "flex", fontSize: 96, marginTop: 18, fontWeight: 800 }}>{card ? card.name.toUpperCase() : "The best wave wins."}</div>
        {card ? (
          <div style={{ display: "flex", fontSize: 40, marginTop: 24, gap: 32 }}>
            <span style={{ display: "flex", background: "#c8ff3d", padding: "4px 16px" }}>{card.points} pts</span>
            {card.strongest ? <span style={{ display: "flex" }}>Strongest: {card.strongest}</span> : null}
          </div>
        ) : null}
        <div style={{ display: "flex", fontSize: 30, marginTop: 28, color: "#59636a" }}>gsr.surf</div>
      </div>
    ),
    { ...size },
  );
}
