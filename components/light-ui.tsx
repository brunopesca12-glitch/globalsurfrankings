import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { LocaleHref } from "@/components/LocaleSwitch";
import { copy } from "@/lib/i18n";
import { keepPtPath, type Locale } from "@/lib/locale-path";

export const HERO_STILL = "/illustrative/b10.jpg";

/** Light auth screens. Same card, lime button, and 44px targets as the home. */
export const lightCard =
  "rounded-[14px] border border-[#d9dde0] bg-white px-5 py-6 text-[#0b0d0e] md:px-8 md:py-8";
export const lightField =
  "mt-1 min-h-11 w-full min-w-0 max-w-full rounded-lg border border-[#d9dde0] bg-white px-3 text-base text-[#0b0d0e]";
export const lightButton =
  "inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#c8ff3d] px-4 text-base font-bold text-[#0b0d0e] disabled:opacity-60";
export const lightLink = "inline-flex min-h-11 min-w-11 items-center text-[#3f6b00]";
export const lightCheck = "flex min-h-11 items-center gap-3 text-sm";
export const lightCheckBox = "h-5 w-5 shrink-0 accent-[#3f6b00]";
export const lightCheckLink = "flex min-h-11 min-w-0 flex-1 items-center text-[#3f6b00]";

export const EXAMPLE_STILLS = [
  "/illustrative/b24.jpg",
  "/illustrative/b16.jpg",
  "/illustrative/b28.jpg",
  "/illustrative/b17.jpg",
  "/illustrative/b06.jpg",
  "/illustrative/b10.jpg",
] as const;

export function illustrativeLabel(locale: Locale): string {
  return locale === "pt" ? "Imagem ilustrativa" : "Illustrative image";
}

export function exampleNotice(locale: Locale): string {
  return locale === "pt"
    ? "Exemplo de layout. Ainda sem dados reais. Ilustrativo."
    : "Example layout. No real data yet. Illustrative.";
}

export function ExampleNote({ locale }: { locale: Locale }) {
  return (
    <p className="flex items-center gap-2 rounded-lg border border-[#a9dcd5] bg-[#eaf7f5] px-3 py-2 text-[13px] text-[#0b5a52]">
      <Icon name="info" className="h-4 w-4 shrink-0" />
      {exampleNotice(locale)}
    </p>
  );
}

export function IllustrativeTag({ locale, className = "" }: { locale: Locale; className?: string }) {
  return (
    <span className={`absolute right-3 top-3 z-10 rounded bg-black/55 px-2.5 py-1 text-[11.5px] text-white backdrop-blur ${className}`}>
      {illustrativeLabel(locale)}
    </span>
  );
}

const chipOn = "border-[#0b0d0e] bg-[#c8ff3d] font-semibold text-[#0b0d0e]";
const chipOff = "border-[#d9dde0] bg-white text-[#59636a]";

export function FilterChip({ href, on, children }: { href: string; on: boolean; children: ReactNode }) {
  return (
    <LocaleHref
      href={href}
      className={`inline-flex min-h-11 shrink-0 items-center rounded-md border px-4 text-sm ${on ? chipOn : chipOff}`}
    >
      {children}
    </LocaleHref>
  );
}

export function ViewSwitch({ locale, active }: { locale: Locale; active: "ranking" | "waves" | "following" }) {
  const t = copy(locale);
  const items = [
    { id: "ranking" as const, href: keepPtPath("/ranking", locale), label: locale === "en" ? "Ranking" : t.rankings },
    { id: "waves" as const, href: "/lineup", label: locale === "en" ? "Waves" : t.submissions },
    { id: "following" as const, href: "/lineup?tab=following", label: t.following },
  ];
  return (
    <div className="inline-flex max-w-full flex-wrap rounded-lg border border-[#d9dde0] bg-white p-1">
      {items.map((item) => (
        <LocaleHref
          key={item.id}
          href={item.href}
          className={`inline-flex min-h-11 items-center rounded-md px-4 text-[15px] ${item.id === active ? "bg-[#c8ff3d] font-semibold text-[#0b0d0e]" : "text-[#59636a]"}`}
        >
          {item.label}
        </LocaleHref>
      ))}
    </div>
  );
}
