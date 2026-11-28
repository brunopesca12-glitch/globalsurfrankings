"use client";

import { useActionState } from "react";
import { submitDefense } from "@/app/actions/conduct";

export function DefenseForm() {
  const [state, action, pending] = useActionState(submitDefense, { error: null, sent: false });
  if (state.sent) return <p className="mt-6 text-sm text-ocean">Defense sent. The desk will record a decision.</p>;
  return (
    <form action={action} className="mt-6 space-y-3">
      {state.error ? <p className="text-sm text-stamp">{state.error}</p> : null}
      <label className="block text-sm">
        Your defense
        <textarea className="mt-1 w-full border border-line bg-white px-3 py-2" name="defense" rows={6} required maxLength={4000} />
      </label>
      <button className="min-h-12 bg-ocean px-4 text-paper" type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send defense"}
      </button>
    </form>
  );
}
