"use client";

import { useEffect, useRef, useState } from "react";
import { AthleteCard } from "@/components/athlete/AthleteCard";
import { AthleteRankedWaves } from "@/components/athlete/AthleteRankedWaves";
import type { AthleteCardData } from "@/lib/athlete-card";
import { shareAthleteCard } from "@/lib/athlete-card-share";
import type { AthleteRankedWave } from "@/lib/published-wave-view";

export function AthleteProfileView({
  data,
  locale,
  waves = [],
}: {
  data: AthleteCardData;
  locale: "en" | "pt";
  waves?: AthleteRankedWave[];
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const [box, setBox] = useState({ width: 540, height: 675 });
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<"post" | "story" | null>(null);

  useEffect(() => {
    function measure() {
      const desktop = window.innerWidth >= 1440 && window.innerHeight >= 900;
      if (desktop || window.innerWidth >= 768) {
        setScale(0.5);
        setBox({ width: 540, height: 675 });
        return;
      }
      const width = Math.max(0, window.innerWidth - 32);
      const next = width / 1080;
      setScale(next);
      setBox({ width, height: 1350 * next });
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`https://gsr.surf/${data.handle}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  async function exportCard(format: "post" | "story") {
    if (busy) return;
    setBusy(format);
    try {
      await shareAthleteCard({
        handle: data.handle,
        week: data.week,
        format,
        locale,
      });
    } catch {
      // Keep the page usable if the PNG cannot be fetched.
    } finally {
      setBusy(null);
    }
  }

  return (
    <div data-testid="athlete-card-page" style={{ width: "100%" }}>
      <style>{`
        @font-face { font-family: "Anton"; src: url("/fonts/Anton-Regular.ttf") format("truetype"); font-weight: 400; font-style: normal; font-display: block; }
        @font-face { font-family: "Inter"; src: url("/fonts/Inter-Regular.ttf") format("truetype"); font-weight: 400; font-style: normal; font-display: block; }
        @font-face { font-family: "Inter"; src: url("/fonts/Inter-Bold.ttf") format("truetype"); font-weight: 700; font-style: normal; font-display: block; }
      `}</style>
      <div
        ref={boxRef}
        className="cardbox"
        data-testid="athlete-cardbox"
        style={{
          width: box.width,
          height: box.height,
          margin: "28px auto 0",
          borderRadius: 14,
          overflow: "hidden",
          boxShadow: "0 12px 40px rgba(0,0,0,.18)",
        }}
      >
        <div style={{ transform: `scale(${scale})`, transformOrigin: "0 0", width: 1080, height: 1350 }}>
          <AthleteCard data={data} format="post" />
        </div>
      </div>
      <div
        data-testid="athlete-card-actions"
        style={{ marginTop: 22, display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap" }}
      >
        <button
          type="button"
          onClick={() => exportCard("post")}
          data-testid="instagram-post"
          disabled={busy !== null}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: 44,
            padding: "0 16px",
            borderRadius: 8,
            background: "#C8FF3D",
            color: "#0B0D0E",
            fontWeight: 700,
            border: "none",
            cursor: "pointer",
          }}
        >
          Instagram Post
        </button>
        <button
          type="button"
          onClick={() => exportCard("story")}
          data-testid="instagram-story"
          disabled={busy !== null}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: 44,
            padding: "0 16px",
            borderRadius: 8,
            border: "1px solid #0B0D0E",
            background: "#FFFFFF",
            color: "#0B0D0E",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Instagram Story
        </button>
        <button
          type="button"
          onClick={copyLink}
          data-testid="copy-link"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: 44,
            padding: "0 16px",
            borderRadius: 8,
            border: "1px solid #0B0D0E",
            background: "#FFFFFF",
            color: "#0B0D0E",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {copied ? (locale === "pt" ? "Link copiado" : "Link copied") : locale === "pt" ? "Copiar link" : "Copy link"}
        </button>
      </div>
      <AthleteRankedWaves waves={waves} locale={locale} />
    </div>
  );
}
