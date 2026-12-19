import type { AthleteCardData } from "@/lib/athlete-card";
import { nameFontSize } from "@/lib/athlete-card-lines";
import { subrankingCardLine, subrankingRankLabel } from "@/lib/athlete-card-subrankings";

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

function visibleSubrankings(data: AthleteCardData) {
  return (data.subrankings ?? []).filter((item) => subrankingCardLine(item) && item.title.trim());
}

function SubrankingBlock({
  data,
  rankSize,
  titleSize,
  rowHeight,
  headingSize,
}: {
  data: AthleteCardData;
  rankSize: number;
  titleSize: number;
  rowHeight: number;
  headingSize: number;
}) {
  const items = visibleSubrankings(data);
  if (items.length === 0) return null;
  const heading = data.locale === "pt" ? "Sub-rankings" : "Sub-rankings";
  return (
    <div
      data-testid="athlete-card-subrankings"
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
      }}
    >
      <div
        style={{
          display: "flex",
          fontSize: headingSize,
          fontWeight: 700,
          letterSpacing: "0.12em",
          color: MUTED,
          textTransform: "uppercase",
          marginBottom: 8,
        }}
      >
        {heading}
      </div>
      {items.map((item, index) => {
        const rank = subrankingRankLabel(item.rank, item.field);
        if (!rank) return null;
        return (
          <div
            key={item.slug}
            style={{
              display: "flex",
              alignItems: "center",
              height: rowHeight,
              borderTop: `2px solid ${LINE}`,
              ...(index === items.length - 1 ? { borderBottom: `2px solid ${LINE}` } : {}),
              width: "100%",
            }}
          >
            <div
              style={{
                display: "flex",
                width: rankSize >= 40 ? 140 : 88,
                flexShrink: 0,
                fontFamily: "Anton",
                fontSize: rankSize,
                fontWeight: 400,
                lineHeight: 1,
                color: LIME,
              }}
            >
              {rank}
            </div>
            <div
              style={{
                display: "flex",
                flex: 1,
                fontFamily: "Anton",
                fontSize: titleSize,
                fontWeight: 400,
                textTransform: "uppercase",
                lineHeight: 1.05,
                color: WHITE,
              }}
            >
              {item.title}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PostStoryCard({ data, format }: { data: AthleteCardData; format: "post" | "story" }) {
  const story = format === "story";
  const size = SIZES[format];
  const subs = visibleSubrankings(data);
  const compact = !story && subs.length > 0;
  const nameSize = nameFontSize(data.name, compact ? 104 : 120, 920);
  const rowHeight = data.rookie ? (story ? 240 : 200) : story ? 196 : compact ? 108 : 140;
  const numberSize = compact ? 80 : 96;
  const titleSize = compact ? 38 : 44;
  return (
    <div
      style={{
        width: size.width,
        height: size.height,
        background: BG,
        color: WHITE,
        padding: story ? "150px 80px 72px" : compact ? "56px 80px" : "72px 80px",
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
          marginTop: story ? 190 : compact ? 48 : 96,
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
              fontSize: compact ? 28 : 32,
              color: MUTED,
              marginTop: compact ? 12 : 18,
            }}
          >
            {data.subtitle}
          </div>
        ) : null}
      </div>
      <div
        style={{
          marginTop: story ? 120 : compact ? 28 : 64,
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
            numberSize={numberSize}
            titleSize={titleSize}
            subtitleSize={compact ? 22 : 26}
            last={data.rookie && index === data.rows.length - 1}
          />
        ))}
      </div>
      {subs.length > 0 ? (
        <div
          style={{
            marginTop: story ? 48 : 20,
            display: "flex",
            flexDirection: "column",
            width: "100%",
          }}
        >
          <SubrankingBlock
            data={data}
            rankSize={story ? 48 : compact ? 36 : 44}
            titleSize={story ? 36 : compact ? 28 : 32}
            rowHeight={story ? 72 : compact ? 48 : 56}
            headingSize={story ? 22 : 18}
          />
        </div>
      ) : null}
      <div
        style={{
          position: "absolute",
          left: 80,
          right: 80,
          bottom: story ? 120 : compact ? 48 : 64,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          borderTop: `2px solid ${LINE}`,
          paddingTop: compact ? 20 : 30,
        }}
      >
        <div style={{ display: "flex", fontSize: compact ? 30 : 34, fontWeight: 700, color: WHITE }}>{data.footerLeft}</div>
        <div style={{ display: "flex", fontSize: 24, color: MUTED }}>{data.footerRight}</div>
      </div>
    </div>
  );
}

function OgCard({ data }: { data: AthleteCardData }) {
  const size = SIZES.og;
  const nameSize = nameFontSize(data.name, 92, 400);
  const rows = data.rows.slice(0, data.rookie ? 1 : 2);
  const subs = visibleSubrankings(data);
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
      <div style={{ display: "flex", gap: 30, marginTop: 40, width: "100%" }}>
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
          {subs.length > 0 ? (
            <div style={{ display: "flex", marginTop: 24, width: "100%" }}>
              <SubrankingBlock data={data} rankSize={28} titleSize={22} rowHeight={40} headingSize={16} />
            </div>
          ) : null}
        </div>
        <div style={{ width: 640, flexShrink: 0, display: "flex", flexDirection: "column" }}>
          {rows.map((row, index) => (
            <StatRow
              key={`${row.title}-${index}`}
              row={row}
              height={subs.length > 0 ? 112 : 130}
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
