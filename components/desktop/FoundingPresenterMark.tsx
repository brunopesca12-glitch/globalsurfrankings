import type { FoundingPresenter } from "@/lib/founding-presenter";

/** Dark brand strip. Rendered only on the leaderboard, and only when the seat is filled. */
export function FoundingPresenterStrip({ presenter }: { presenter: FoundingPresenter | null }) {
  if (!presenter) return null;
  return (
    <div data-testid="founding-presenter-strip" style={{ backgroundColor: presenter.color }} className="text-[#fafafa]">
      <div className="mx-auto flex h-11 max-w-[1440px] items-center justify-center gap-3 px-5 md:px-20">
        {presenter.logoSrc ? (
          // The official file is drawn as stored: the image optimizer would resample it.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={presenter.logoSrc}
            alt=""
            data-testid="founding-presenter-logo"
            className="h-7 w-auto max-w-[140px] object-contain"
          />
        ) : null}
        <p className="text-[12px] tracking-[0.16em]">
          GLOBAL SURF RANKINGS · PRESENTED BY · {presenter.name}
        </p>
      </div>
    </div>
  );
}

/** Smaller than the year title. The brand color is only the underline of the name. */
export function PresentedBySuffix({ presenter, locale }: { presenter: FoundingPresenter | null; locale: "en" | "pt" }) {
  if (!presenter) return null;
  const label = locale === "pt" ? "APRESENTADO POR" : "PRESENTED BY";
  return (
    <p data-testid="presenter-suffix" className="mt-2 text-[15px] tracking-[0.14em] text-[#0b0d0e]">
      {label}{" "}
      <span className="underline decoration-2 underline-offset-4" style={{ textDecorationColor: presenter.color }}>
        {presenter.name}
      </span>
    </p>
  );
}
