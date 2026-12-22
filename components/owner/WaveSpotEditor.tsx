"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateWaveSpot } from "@/app/actions/wave-spot";

export function WaveSpotEditor({
  entryId,
  spotTag,
  locale,
}: {
  entryId: string;
  spotTag: string | null;
  locale: "en" | "pt";
}) {
  const router = useRouter();
  const [value, setValue] = useState(spotTag ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const pt = locale === "pt";
  return (
    <form
      className="mt-3 flex flex-wrap items-center gap-2"
      data-testid={`wave-spot-${entryId}`}
      onSubmit={(event) => {
        event.preventDefault();
        void updateWaveSpot(entryId, value).then((result) => {
          setMessage(result.ok ? (pt ? "Spot atualizado." : "Spot updated.") : result.error);
          if (result.ok) router.refresh();
        });
      }}
    >
      <label className="text-sm text-ink/70" htmlFor={`spot-${entryId}`}>
        {pt ? "Spot" : "Spot"}
      </label>
      <input
        id={`spot-${entryId}`}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="#pipeline"
        className="min-h-10 rounded-md border border-line px-2 text-sm"
      />
      <button type="submit" className="min-h-10 rounded-md border border-[#0b0d0e] bg-[#c8ff3d] px-3 text-sm font-semibold">
        {pt ? "Salvar Spot" : "Save Spot"}
      </button>
      {message ? <span className="text-sm text-ink/70">{message}</span> : null}
    </form>
  );
}
