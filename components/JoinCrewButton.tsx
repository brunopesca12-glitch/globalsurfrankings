"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { joinCrew } from "@/app/actions/subranking-picks";

export function JoinCrewButton({ tag, locale }: { tag: string; locale: "en" | "pt" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      data-testid="crew-join"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        void joinCrew(tag).then(() => {
          setBusy(false);
          router.refresh();
        });
      }}
      className="inline-flex min-h-11 items-center rounded-[10px] bg-[#D9590B] px-4 text-[15px] font-bold text-white"
    >
      {locale === "pt" ? "Entrar" : "Join"}
    </button>
  );
}
