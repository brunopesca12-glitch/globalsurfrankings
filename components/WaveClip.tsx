"use client";

import { useCallback, useEffect, useRef, useState, type Ref, type VideoHTMLAttributes } from "react";

function claimRef(ref: Ref<HTMLVideoElement> | undefined, node: HTMLVideoElement | null) {
  if (!ref) return;
  if (typeof ref === "function") {
    ref(node);
    return;
  }
  ref.current = node;
}

/**
 * Whether this clip should be playing.
 * Off screen, it pauses. Reduced motion stays on the first frame until Play.
 * `hold` is a caller that already owns playback, such as the inactive side of a duel.
 */
export function waveShouldPlay(input: {
  reducedMotion: boolean;
  visible: boolean;
  hold: boolean;
  userPlayed: boolean;
}): boolean {
  if (!input.visible || input.hold) return false;
  if (input.reducedMotion && !input.userPlayed) return false;
  return true;
}

function frameClass(className: string | undefined): { frame: string; video: string } {
  const name = className ?? "";
  const positioned = /\b(absolute|fixed|relative)\b/.test(name);
  const cover = name.includes("object-cover");
  return {
    frame: positioned ? name : `relative ${name}`.trim(),
    video: cover ? "h-full w-full object-cover" : "h-full w-full object-contain",
  };
}

/** Sets the muted property. The attribute alone does not let autoplay start, and it does not lock the controls. */
export function WaveClip({
  videoRef,
  className,
  hold = false,
  loop,
  children,
  onVisibleChange,
  visibleThreshold = 0,
  ...props
}: VideoHTMLAttributes<HTMLVideoElement> & {
  videoRef?: Ref<HTMLVideoElement>;
  hold?: boolean;
  /** Called when the clip enters or leaves the screen (at `visibleThreshold`). */
  onVisibleChange?: (visible: boolean) => void;
  /** Share of the clip that must be on screen to count as visible. Default 0: any pixel. */
  visibleThreshold?: number;
}) {
  const nodeRef = useRef<HTMLVideoElement | null>(null);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(true);
  const [userPlayed, setUserPlayed] = useState(false);
  const src = props.src;
  const notifyVisible = useRef(onVisibleChange);
  notifyVisible.current = onVisibleChange;

  const ref = useCallback(
    (node: HTMLVideoElement | null) => {
      if (node) node.muted = true;
      nodeRef.current = node;
      claimRef(videoRef, node);
    },
    [videoRef],
  );

  useEffect(() => {
    setUserPlayed(false);
  }, [src]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const node = nodeRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        const next = Boolean(entry?.isIntersecting);
        setVisible(next);
        notifyVisible.current?.(next);
      },
      { threshold: visibleThreshold },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [src, visibleThreshold]);

  const playing = waveShouldPlay({ reducedMotion: reduced, visible, hold, userPlayed });

  useEffect(() => {
    const node = nodeRef.current;
    if (!node) return;
    if (!playing) {
      node.pause();
      return;
    }
    const pending = node.play();
    if (pending) pending.catch(() => undefined);
  }, [playing, src]);

  // A play() that was refused before the file had data is not retried by the browser.
  // When data arrives and the clip should be playing, start it again.
  const retry = useCallback(() => {
    const node = nodeRef.current;
    if (!node || !playing || !node.paused) return;
    const pending = node.play();
    if (pending) pending.catch(() => undefined);
  }, [playing]);
  const { onCanPlay, onLoadedData, onLoadedMetadata } = props;

  const { frame, video } = frameClass(className);
  const showPlay = reduced && !userPlayed;

  return (
    <span className={frame}>
      <video
        {...props}
        className={video}
        ref={ref}
        autoPlay={!showPlay}
        muted
        loop={loop !== false}
        playsInline
        preload={showPlay ? "metadata" : props.preload}
        onCanPlay={(event) => {
          retry();
          onCanPlay?.(event);
        }}
        onLoadedData={(event) => {
          retry();
          onLoadedData?.(event);
        }}
        onLoadedMetadata={(event) => {
          retry();
          onLoadedMetadata?.(event);
        }}
      >
        {children}
      </video>
      {showPlay ? (
        <button
          type="button"
          className="absolute inset-0 z-10 flex min-h-[44px] items-center justify-center bg-black/25 text-sm text-white"
          aria-label="Play"
          onClick={() => setUserPlayed(true)}
        >
          Play
        </button>
      ) : null}
    </span>
  );
}
