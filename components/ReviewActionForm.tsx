"use client";

import { useFormStatus } from "react-dom";

const button = "border border-line px-3 py-2 text-sm disabled:opacity-60";

function ReviewSubmitButton({ idle, pendingLabel }: { idle: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={button} type="submit" disabled={pending} aria-busy={pending}>
      {pending ? pendingLabel : idle}
    </button>
  );
}

/** Desk review submit. Shows Working… as soon as the click is received. */
export function ReviewActionForm({
  action,
  idle,
  pendingLabel = "Working…",
  hidden,
}: {
  action: (formData: FormData) => void | Promise<void>;
  idle: string;
  pendingLabel?: string;
  hidden?: Record<string, string>;
}) {
  return (
    <form action={action}>
      {hidden
        ? Object.entries(hidden).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)
        : null}
      <ReviewSubmitButton idle={idle} pendingLabel={pendingLabel} />
    </form>
  );
}
