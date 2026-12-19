import type { AthleteCardData } from "@/lib/athlete-card";
import { nameFontSize } from "@/lib/athlete-card-lines";

export type AthleteCardFormat = "post" | "story" | "og";

const BG = "#0B0D0E";
const WHITE = "#FFFFFF";
const LIME = "#C8FF3D";
const MUTED = "#9AA3A9";
const LINE = "#2A3033";

const SIZES: Record<AthleteCardFormat, { width: number; height: number }> = {
  post: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
  og: { width: 1200, height: 630 },
};

export function athleteCardSize(format: AthleteCardFormat): { width: number; height: number } {
  return SIZES[format];
}

function TopBar({
  weekLabel,
  logoSize,
  weekSize,
}: {
  weekLabel: string;
  logoSize: number;
  weekSize: number;
}) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        width: "100%",
      }}
    >
      <div
        style={{
          display: "flex",
          fontFamily: "Anton",
          fontSize: logoSize,
          fontWeight: 400,
          color: WHITE,
          borderBottom: "7px solid #C8FF3D",
          paddingBottom: 4,
          lineHeight: 1,
          textTransform: "uppercase",
        }}
      >
        GLOBAL SURF RANKINGS
      </div>
      <div
        style={{
          display: "flex",
          fontSize: weekSize,
          fontWeight: 700,
          letterSpacing: "0.14em",
          color: MUTED,
        }}
      >
        {weekLabel}
      </div>
    </div>
  );
}

function StatRow({
  row,
  height,
  numberWidth,
  numberSize,
  titleSize,
  subtitleSize,
  last,
  nowrapTitle,
}: {
  row: AthleteCardData["rows"][number];
  height: number;
  numberWidth: number;
  numberSize: number;
  titleSize: number;
  subtitleSize: number;
  last: boolean;
  nowrapTitle?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        height,
        borderTop: `2px solid ${LINE}`,
        ...(last ? { borderBottom: `2px solid ${LINE}` } : {}),
        width: "100%",
      }}
    >
      <div
        style={{
          display: "flex",
          width: numberWidth,
          flexShrink: 0,
          fontFamily: "Anton",
          fontSize: numberSize,
          fontWeight: 400,
          lineHeight: 1,
          color: row.lime ? LIME : WHITE,
        }}
      >
        {row.number}
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        <div
          style={{
            display: "flex",
            fontFamily: "Anton",
            fontSize: titleSize,
            fontWeight: 400,
            textTransform: "uppercase",
            lineHeight: 1.05,
            color: WHITE,
            ...(nowrapTitle ? { whiteSpace: "nowrap" as const } : {}),
          }}
        >
          {row.title}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: subtitleSize,
            color: MUTED,
            marginTop: 8,
          }}
        >
          {row.subtitle}
        </div>
      </div>
    </div>
  );
}

function PostStoryCard({ data, format }: { data: AthleteCardData; format: "post" | "story" }) {
  const story = format === "story";
  const size = SIZES[format];
  const nameSize = nameFontSize(data.name, 120, 920);
  const rowHeight = data.rookie ? (story ? 240 : 200) : story ? 196 : 140;
  return (
    <div
      style={{
        width: size.width,
        height: size.height,
        background: BG,
        color: WHITE,
        padding: story ? "150px 80px 72px" : "72px 80px",
        position: "relative",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        boxSizing: "border-box",
        fontFamily: "Inter, sans-serif",
      }}
    >
      <TopBar weekLabel={data.weekLabel} logoSize={38} weekSize={24} />
      <div
        style={{
          marginTop: story ? 190 : 96,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            display: "flex",
            fontFamily: "Anton",
            fontSize: nameSize,
            fontWeight: 400,
            textTransform: "uppercase",
            lineHeight: 1,
            color: WHITE,
          }}
        >
          {data.name}
        </div>
        {data.subtitle ? (
          <div
            style={{
              display: "flex",
              fontSize: 32,
              color: MUTED,
              marginTop: 18,
            }}
          >
            {data.subtitle}
          </div>
        ) : null}
      </div>
      <div
        style={{
          marginTop: story ? 120 : 64,
          display: "flex",
          flexDirection: "column",
          width: "100%",
        }}
      >
        {data.rows.map((row, index) => (
          <StatRow
            key={`${row.title}-${index}`}
            row={row}
            height={rowHeight}
            numberWidth={300}
            numberSize={96}
            titleSize={44}
            subtitleSize={26}
            last={data.rookie && index === data.rows.length - 1}
          />
        ))}
      </div>
      <div
        style={{
          position: "absolute",
          left: 80,
          right: 80,
          bottom: story ? 120 : 64,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          borderTop: `2px solid ${LINE}`,
          paddingTop: 30,
        }}
      >
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: WHITE }}>{data.footerLeft}</div>
        <div style={{ display: "flex", fontSize: 24, color: MUTED }}>{data.footerRight}</div>
      </div>
    </div>
  );
}

function OgCard({ data }: { data: AthleteCardData }) {
  const size = SIZES.og;
  const nameSize = nameFontSize(data.name, 92, 400);
  const rows = data.rows.slice(0, data.rookie ? 1 : 2);
  return (
    <div
      style={{
        width: size.width,
        height: size.height,
        padding: "56px 64px",
        background: BG,
        color: WHITE,
        position: "relative",
        display: "flex",
        flexDirection: "column",
        boxSizing: "border-box",
        fontFamily: "Inter, sans-serif",
      }}
    >
      <TopBar weekLabel={data.weekLabel} logoSize={30} weekSize={20} />
      <div style={{ display: "flex", gap: 30, marginTop: 56, width: "100%" }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              fontFamily: "Anton",
              fontSize: nameSize,
              fontWeight: 400,
              textTransform: "uppercase",
              lineHeight: 1,
              color: WHITE,
            }}
          >
            {data.name}
          </div>
          {data.subtitle ? (
            <div style={{ display: "flex", fontSize: 26, color: MUTED, marginTop: 16 }}>{data.subtitle}</div>
          ) : null}
        </div>
        <div style={{ width: 640, flexShrink: 0, display: "flex", flexDirection: "column" }}>
          {rows.map((row, index) => (
            <StatRow
              key={`${row.title}-${index}`}
              row={row}
              height={130}
              numberWidth={200}
              numberSize={84}
              titleSize={34}
              subtitleSize={22}
              last={index === rows.length - 1}
              nowrapTitle
            />
          ))}
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: 64,
          bottom: 48,
          display: "flex",
          fontSize: 26,
          fontWeight: 700,
          color: WHITE,
        }}
      >
        {data.footerLeft}
      </div>
    </div>
  );
}

/** Shared athlete card for the page and ImageResponse. Inline flex styles only. */
export function AthleteCard({ data, format }: { data: AthleteCardData; format: AthleteCardFormat }) {
  if (format === "og") return <OgCard data={data} />;
  return <PostStoryCard data={data} format={format} />;
}
