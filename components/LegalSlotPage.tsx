import { LEGAL_SLOTS, type LegalSlotId } from "@/lib/legal-slots";

export function LegalSlotPage({ slot, title }: { slot: LegalSlotId; title: string }) {
  const text = LEGAL_SLOTS[slot].trim();
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <p className="text-xs uppercase tracking-[0.22em] text-gold">Global Surf Rankings</p>
      <h1 className="mt-2 font-serif text-5xl">{title}</h1>
      {text ? (
        <div className="mt-8 whitespace-pre-wrap leading-relaxed text-ink/85">{text}</div>
      ) : (
        <p className="mt-8 text-lg text-ink/75">Final text coming soon.</p>
      )}
    </div>
  );
}
