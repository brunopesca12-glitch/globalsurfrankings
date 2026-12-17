/**
 * The desk badge and the sentence beside it on My Waves.
 * A real space sits between them so the badge and the sentence never run together.
 */
export function WaveCheckLine({ label, note }: { label: string; note: string }) {
  return (
    <p className="mt-2 flex flex-wrap items-baseline gap-2 text-sm" data-testid="wave-check">
      <span className="border border-line px-2 py-0.5 text-xs uppercase tracking-wider text-ink/70">{label}</span>
      {note ? <span className="text-ink/70">{` ${note}`}</span> : null}
    </p>
  );
}
