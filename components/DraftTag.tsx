import type { Locale } from "@/lib/locale-path";

/** Kai 09/12 10:27: every new copy from Bruno's package is visibly a draft until Bruno approves it. */
export function DraftTag({ locale, className = "" }: { locale: Locale; className?: string }) {
  return (
    <span
      data-testid="draft-tag"
      className={`inline-flex items-center rounded bg-[#fff4d6] px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#6b4e00] ${className}`}
    >
      {locale === "pt" ? "Rascunho" : "Draft"}
    </span>
  );
}
