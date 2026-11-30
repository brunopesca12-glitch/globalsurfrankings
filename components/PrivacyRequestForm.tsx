"use client";

import { useActionState } from "react";
import { requestDataRights, type RequestState } from "@/app/actions/privacy-request";
import { PRIVACY_REQUEST_FILED } from "@/lib/mail-notices";

export function PrivacyRequestForm() {
  const [state, action, pending] = useActionState(requestDataRights, { error: null, sent: false } satisfies RequestState);
  if (state.sent) return <p className="mt-4 text-sm text-ocean">{PRIVACY_REQUEST_FILED}</p>;
  return (
    <form action={action} className="mt-4 space-y-3">
      {state.error ? <p className="text-sm text-stamp">{state.error}</p> : null}
      <label className="block text-sm">
        Request
        <select className="mt-1 w-full border border-line bg-white px-3 py-2" name="kind" defaultValue="ACCESS">
          <option value="ACCESS">Access my data</option>
          <option value="CORRECTION">Correct my data</option>
          <option value="DELETION">Delete my account</option>
        </select>
      </label>
      <label className="block text-sm">
        Note
        <textarea className="mt-1 w-full border border-line bg-white px-3 py-2" name="note" rows={3} maxLength={2000} />
      </label>
      <button className="min-h-12 bg-ocean px-4 text-paper" type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send request"}
      </button>
    </form>
  );
}
