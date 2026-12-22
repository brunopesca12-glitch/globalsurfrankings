"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

export function EveryTitleStrip({
  locale,
  children,
}: {
  locale: "en" | "pt";
  children: ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const measure = useCallback(() => {
    const node = scroller.current;
    if (!node) return;
    const max = Math.max(0, node.scrollWidth - node.clientWidth);
    setAtStart(node.scrollLeft <= 2);
    setAtEnd(node.scrollLeft >= max - 2);
  }, []);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    measure();
    node.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      node.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  function scrollByCard(direction: -1 | 1) {
    const node = scroller.current;
    if (!node) return;
    node.scrollBy({ left: direction * 296, behavior: "smooth" });
  }

  const pt = locale === "pt";
  return (
    <div data-testid="every-title-strip" className="relative mt-5">
      <div className="mb-3 flex items-center justify-end gap-2">
        <button
          type="button"
          data-testid="every-title-prev"
          aria-label={pt ? "Títulos anteriores" : "Previous titles"}
          disabled={atStart}
          onClick={() => scrollByCard(-1)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-[#0b0d0e] bg-white text-[20px] font-semibold disabled:cursor-not-allowed disabled:opacity-35"
        >
          ←
        </button>
        <button
          type="button"
          data-testid="every-title-next"
          aria-label={pt ? "Próximos títulos" : "Next titles"}
          disabled={atEnd}
          onClick={() => scrollByCard(1)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-[#0b0d0e] bg-white text-[20px] font-semibold disabled:cursor-not-allowed disabled:opacity-35"
        >
          →
        </button>
      </div>
      <div className="relative">
        <div
          ref={scroller}
          data-testid="every-title-scroller"
          className="flex gap-4 overflow-x-auto scroll-smooth pb-2"
        >
          {children}
        </div>
        {!atEnd ? (
          <div
            data-testid="every-title-continue"
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#fafafa] to-transparent"
          />
        ) : null}
      </div>
      <p data-testid="every-title-hint" className="mt-2 text-[13px] text-[#59636a]">
        {pt ? "Use as setas ou deslize para ver os 17 títulos." : "Use the arrows or swipe to see all 17 titles."}
      </p>
    </div>
  );
}
