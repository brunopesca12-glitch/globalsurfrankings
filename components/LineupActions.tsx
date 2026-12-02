"use client";

import Link from "next/link";
import { useState } from "react";
import { toggleFollow, toggleShaka } from "@/app/actions/lineup";
import { Icon } from "@/components/icons";
import { copy } from "@/lib/i18n";
import { keepPtPath, type Locale } from "@/lib/locale-path";

const control =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border border-[#d9dde0] bg-white px-3 text-[#0b0d0e]";

export function LineupActions({
  entryId,
  athleteId,
  shakaOn,
  shakaCount,
  following,
  self,
  signedIn,
  allowFollow,
  shareHref,
  locale = "en",
  judgeLabel,
  showFollow = true,
}: {
  entryId: string;
  athleteId: string;
  shakaOn: boolean;
  shakaCount: number;
  following: boolean;
  self: boolean;
  signedIn: boolean;
  allowFollow: boolean;
  shareHref: string;
  locale?: Locale;
  judgeLabel?: string;
  showFollow?: boolean;
}) {
  const t = copy(locale);
  const [shaka, setShaka] = useState({ on: shakaOn, count: shakaCount });
  const [follow, setFollow] = useState(following);
  const [busy, setBusy] = useState(false);
  const heart = <Icon name="heart" className={`h-[22px] w-[22px] ${shaka.on ? "fill-current" : ""}`} />;

  const like = signedIn ? (
    <button
      type="button"
      disabled={busy}
      aria-pressed={shaka.on}
      aria-label={`Shaka ${shaka.count}`}
      className={control}
      onClick={() => {
        setBusy(true);
        toggleShaka(entryId)
          .then((next) => {
            if (next) setShaka(next);
          })
          .finally(() => setBusy(false));
      }}
    >
      {heart}
      <span className="font-semibold tabular-nums">{shaka.count}</span>
    </button>
  ) : (
    <Link href={keepPtPath("/sign-in", locale)} aria-label="Shaka" className={control}>
      {heart}
    </Link>
  );

  return (
    <div className="flex flex-wrap items-center gap-3">
      {like}
      {signedIn && showFollow && !self && allowFollow ? (
        <button
          type="button"
          disabled={busy}
          aria-pressed={follow}
          aria-label={follow ? t.following : t.follow}
          className={control}
          onClick={() => {
            setBusy(true);
            toggleFollow(athleteId)
              .then((next) => {
                if (next) setFollow(next.on);
              })
              .finally(() => setBusy(false));
          }}
        >
          <Icon name="user" className="h-[22px] w-[22px]" />
        </button>
      ) : null}
      {shareHref ? (
        <Link href={shareHref} aria-label="Story" className={`${control} h-[50px] w-[50px] px-0`}>
          <Icon name="share" className="h-[22px] w-[22px]" />
        </Link>
      ) : null}
      {judgeLabel ? (
        <Link
          href="/judge"
          className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-[#c8ff3d] px-6 py-3 text-[17px] font-bold text-[#0b0d0e]"
        >
          <Icon name="scale" className="h-5 w-5" />
          {judgeLabel}
        </Link>
      ) : null}
    </div>
  );
}
