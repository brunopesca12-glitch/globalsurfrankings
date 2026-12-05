"use client";

import { useFormStatus } from "react-dom";

/**
 * A submit button that answers the tap at once: disabled and showing `pendingLabel`
 * while its form's server action (and the page it redirects to) is on the way.
 * Without it a slow server looks like a button that did nothing.
 */
export function PendingSubmit({
  label,
  pendingLabel,
  className,
}: {
  label: string;
  pendingLabel: string;
  className: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button className={`${className} disabled:opacity-60`} type="submit" disabled={pending} aria-busy={pending}>
      {pending ? pendingLabel : label}
    </button>
  );
}
