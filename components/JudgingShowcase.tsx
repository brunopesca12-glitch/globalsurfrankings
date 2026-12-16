import Image from "next/image";
import { DraftTag } from "@/components/DraftTag";
import { EXAMPLE_STILLS } from "@/components/light-ui";
import type { Locale } from "@/lib/locale-path";

/**
 * The judging page in miniature (Bruno 09/12 10:04 and 10:20): a finger drags one new wave into the
 * stockpile and the ranking moves. One piece, reused on the home and on /how-it-works.
 * CSS-only loop (globals.css "gsr-sc-"); with reduced motion it shows the end state. Example stills only.
 */
export const SHOWCASE_STEPS = {
  en: ["Submit", "Stockpile", "Judge", "Rank"],
  pt: ["Enviar", "Stockpile", "Julgar", "Ranquear"],
} as const;

export function JudgingShowcase({ locale, tone = "light" }: { locale: Locale; tone?: "light" | "dark" }) {
  const steps = SHOWCASE_STEPS[locale];
  const pt = locale === "pt";
  return (
    <figure data-testid="judging-showcase" className="mx-auto w-full max-w-[560px]">
      <div className="relative aspect-square w-full overflow-hidden rounded-[14px] border border-[#d9dde0] bg-white text-[#0b0d0e] shadow-[0_1px_2px_rgba(0,0,0,.04)] md:aspect-[5/4]">
        <div className="absolute inset-x-0 top-0 flex items-center justify-between border-b border-[#d9dde0] px-3 py-2 text-[11px] text-[#59636a]">
          <span className="font-semibold text-[#0b0d0e]">{pt ? "Julgar · Pool Ride · Men's Open" : "Judge · Pool Ride · Men's Open"}</span>
          <span className="flex items-center gap-2">
            <span>{pt ? "Exemplo" : "Example"}</span>
            <DraftTag locale={locale} />
          </span>
        </div>
        <p className="absolute left-[4%] top-[10%] text-[10px] uppercase tracking-[0.16em] text-[#59636a]">{pt ? "Onda nova" : "New wave"}</p>
        <p className="absolute left-[52%] top-[10%] text-[10px] uppercase tracking-[0.16em] text-[#59636a]">{pt ? "Seu stockpile" : "Your stockpile"}</p>
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className={`absolute left-[46%] w-[5%] text-center font-serif text-[18px] text-[#59636a] ${index === 3 ? "gsr-sc-fourth" : ""}`}
            style={{ top: `${18 + index * 20 + 4}%` }}
          >
            {index + 1}
          </span>
        ))}
        <span className="gsr-sc-row absolute left-[52%] top-[18%] h-[16%] w-[44%] overflow-hidden rounded-[8px] border border-[#d9dde0] bg-[#f4f6f6]">
          <Image src={EXAMPLE_STILLS[0]!} alt="" fill className="object-cover" sizes="240px" />
        </span>
        <span className="gsr-sc-row gsr-sc-shift absolute left-[52%] top-[38%] h-[16%] w-[44%] overflow-hidden rounded-[8px] border border-[#d9dde0] bg-[#f4f6f6]">
          <Image src={EXAMPLE_STILLS[1]!} alt="" fill className="object-cover" sizes="240px" />
        </span>
        <span className="gsr-sc-row gsr-sc-shift absolute left-[52%] top-[58%] h-[16%] w-[44%] overflow-hidden rounded-[8px] border border-[#d9dde0] bg-[#f4f6f6]">
          <Image src={EXAMPLE_STILLS[2]!} alt="" fill className="object-cover" sizes="240px" />
        </span>
        <span className="gsr-sc-card absolute left-[4%] top-[18%] z-10 h-[16%] w-[44%]">
          <span className="absolute inset-0 overflow-hidden rounded-[8px] border-2 border-[#3f6b00] bg-[#f4f6f6] shadow-lg">
            <Image src={EXAMPLE_STILLS[3]!} alt="" fill className="object-cover" sizes="240px" />
          </span>
          <span aria-hidden className="gsr-sc-finger absolute left-[55%] top-[45%] h-9 w-9 rounded-full border-2 border-white bg-[#0b0d0e]/45 shadow-[0_0_0_6px_rgba(200,255,61,.45)]" />
        </span>
        <span className="gsr-sc-rank absolute bottom-[4%] left-[4%] right-[4%] z-10 rounded-[8px] border border-[#0b0d0e] bg-[#c8ff3d] px-3 py-2 text-center text-[13px] font-semibold">
          {pt ? "Colocada em 2º · o ranking atualiza na segunda" : "Placed 2nd · the ranking updates on Monday"}
        </span>
      </div>
      <ol className="mt-3 grid grid-cols-4 gap-2" aria-label={pt ? "Passo a passo" : "Step by step"}>
        {steps.map((step, index) => (
          <li
            key={step}
            className={`gsr-sc-step gsr-sc-step-${index + 1} rounded-md border px-1 py-2 text-center text-[12px] font-semibold ${tone === "dark" ? "border-white/40 text-white" : "border-[#d9dde0] text-[#0b0d0e]"}`}
          >
            {index + 1}. {step}
          </li>
        ))}
      </ol>
    </figure>
  );
}
