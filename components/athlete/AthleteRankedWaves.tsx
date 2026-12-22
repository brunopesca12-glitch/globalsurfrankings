import Link from "next/link";
import { WavePlayer } from "@/components/WavePlayer";
import { fieldPlaceLabel, thisWeekModalityLabel, weekLabel, wavePagePath, type AthleteRankedWave } from "@/lib/published-wave-view";
import { formatPoints } from "@/lib/format";
import type { Locale } from "@/lib/locale-path";

export function AthleteRankedWaves({
  waves,
  locale,
}: {
  waves: AthleteRankedWave[];
  locale: Locale;
}) {
  const pt = locale === "pt";
  return (
    <section data-testid="athlete-ranked-waves" className="mx-auto mt-10 w-full max-w-[720px] px-4 pb-10">
      <h2 className="font-serif text-[32px] leading-none">{pt ? "Ondas classificadas" : "Ranked waves"}</h2>
      <p className="mt-2 text-[15px] text-[#59636a]">
        {pt
          ? "Só as ondas já publicadas na segunda. O lugar da semana aparece com o tamanho do field."
          : "Only waves published on Monday. Each weekly place is shown with that week's field size."}
      </p>
      {waves.length === 0 ? (
        <p data-testid="athlete-ranked-waves-empty" className="mt-5 text-[16px] text-[#59636a]">
          {pt ? "Nenhuma onda publicada ainda." : "No published waves yet."}
        </p>
      ) : (
        <ol className="mt-5 space-y-6">
          {waves.map((wave) => (
            <li
              key={wave.entryId}
              data-testid={`athlete-wave-${wave.entryId}`}
              className="overflow-hidden rounded-[14px] border border-[#d9dde0] bg-white"
            >
              {wave.showVideo && wave.playbackSrc ? (
                <div data-testid="athlete-wave-player" className="bg-black">
                  <WavePlayer url={wave.playbackSrc} title={`${wave.displayName} · ${thisWeekModalityLabel(wave.modality, locale)}`} surfPoster={wave.posterFrame} />
                </div>
              ) : (
                <p data-testid="athlete-wave-private" className="bg-[#f4f6f6] px-4 py-8 text-center text-[15px] text-[#59636a]">
                  {pt ? "O vídeo desta onda não é público." : "This wave's video is not public."}
                </p>
              )}
              <div className="space-y-1 px-4 py-3">
                <p className="text-[16px] font-semibold">
                  {thisWeekModalityLabel(wave.modality, locale)} · {weekLabel(wave.week, locale)}
                </p>
                <p data-testid="athlete-wave-place" className="text-[15px] text-[#59636a]">
                  <span className="font-semibold text-[#0b0d0e]">{fieldPlaceLabel(wave.weeklyPlace, wave.fieldSize, locale)}</span>
                  {" · "}
                  {formatPoints(wave.points)} {pt ? "pts" : "pts"}
                </p>
                {wave.showVideo ? (
                  <p>
                    <Link href={wavePagePath(wave.entryId)} className="text-[14px] font-semibold text-[#3f6b00] underline">
                      {pt ? "Página da onda →" : "Full wave page →"}
                    </Link>
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
