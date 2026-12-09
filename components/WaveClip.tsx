"use client";

import { useCallback, useEffect, useRef, useState, type Ref, type VideoHTMLAttributes } from "react";
import { stallStep, type StallWatch } from "@/lib/play-time";
import { SurfPoster } from "@/components/SurfPoster";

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
/** Pause, seek to where the clip stands, play. Wakes an element whose time is frozen. */
function nudge(node: HTMLVideoElement) {
  const at = node.currentTime;
  node.pause();
  try {
    node.currentTime = at;
  } catch {
    // Not seekable yet: play() below still runs.
  }
  node.play()?.catch(() => undefined);
}

/** Save currentTime, reload the file, restore currentTime, play. For a frozen element and a tap. */
function reloadAndPlay(node: HTMLVideoElement) {
  const at = node.currentTime;
  node.pause();
  node.load();
  try {
    node.currentTime = at;
  } catch {
    // Metadata is not there yet: the position is applied once it loads.
  }
  node.play()?.catch(() => undefined);
}

export function WaveClip({
  videoRef,
  className,
  hold = false,
  loop,
  children,
  onVisibleChange,
  visibleThreshold = 0,
  stallWatchdog = false,
  manual = false,
  surfPoster,
  ...props
}: VideoHTMLAttributes<HTMLVideoElement> & {
  videoRef?: Ref<HTMLVideoElement>;
  hold?: boolean;
  /** Called when the clip enters or leaves the screen (at `visibleThreshold`). */
  onVisibleChange?: (visible: boolean) => void;
  /** Share of the clip that must be on screen to count as visible. Default 0: any pixel. */
  visibleThreshold?: number;
  /**
   * For a clip the judge must watch. If it is on screen, not paused, and currentTime does not
   * move for 1.5 s, call play() again; if it is still frozen 1.5 s later, or the browser refuses
   * to start it, show a large play button over it.
   */
  stallWatchdog?: boolean;
  /**
   * The judge starts it. No autoplay, no play on scroll-in, no retry: it plays only from its own
   * controls, and still pauses when it leaves the screen. For the desktop list (StackFeed), where
   * a 37-wave list must not start 37 clips.
   */
  manual?: boolean;
  /**
   * Public pages whose src is the enveloped copy: thumbnail = a surf frame of the original (stored poster image,
   * else the original paused at 0.5 s), shown before play and again when the envelope loops back to its opening card.
   */
  surfPoster?: string | null;
}) {
  const nodeRef = useRef<HTMLVideoElement | null>(null);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(true);
  const [userPlayed, setUserPlayed] = useState(false);
  const [stalled, setStalled] = useState(false);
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
    if (manual) {
      if (!visible) node.pause();
      return;
    }
    if (!playing) {
      node.pause();
      return;
    }
    const pending = node.play();
    if (pending) {
      pending.catch((error: unknown) => {
        if (stallWatchdog && error instanceof DOMException && error.name === "NotAllowedError") setStalled(true);
      });
    }
  }, [playing, src, stallWatchdog, manual, visible]);

  // Stall watchdog (see `stallWatchdog`). Counts only while the clip should be playing and is not paused.
  useEffect(() => {
    if (!stallWatchdog || !playing) {
      setStalled(false);
      return;
    }
    let watch: StallWatch | null = null;
    const timer = window.setInterval(() => {
      const node = nodeRef.current;
      if (!node || node.paused || node.ended) {
        watch = null;
        return;
      }
      const at = Date.now();
      const step = stallStep(watch, { at, currentTime: node.currentTime });
      watch = step.watch;
      if (watch.since === at) setStalled(false); // time moved: the clip is playing again
      if (step.action === "retry") {
        nudge(node);
      } else if (step.action === "reload") {
        reloadAndPlay(node);
        setStalled(true);
      } else if (step.action === "button") {
        setStalled(true);
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [stallWatchdog, playing, src]);

  // Real playback again: the button has done its job.
  const { onTimeUpdate } = props;
  // The tap runs inside the user's gesture and forces the unstick: a plain play() resolves on a
  // frozen WebKit element (paused is already false) and changes nothing. The button stays up until
  // the watchdog sees currentTime move again.
  const resumeFromStall = useCallback(() => {
    const node = nodeRef.current;
    if (node) reloadAndPlay(node);
  }, []);

  // A play() that was refused before the file had data is not retried by the browser.
  // When data arrives and the clip should be playing, start it again.
  const retry = useCallback(() => {
    const node = nodeRef.current;
    if (manual || !node || !playing || !node.paused) return;
    const pending = node.play();
    if (pending) pending.catch(() => undefined);
  }, [playing, manual]);
  const { onCanPlay, onLoadedData, onLoadedMetadata } = props;

  const { frame, video } = frameClass(className);
  const showPlay = !manual && reduced && !userPlayed;

  return (
    <span className={frame}>
      <video
        {...props}
        className={video}
        ref={ref}
        autoPlay={!showPlay && !manual}
        muted
        loop={loop !== false}
        playsInline
        preload={showPlay ? "metadata" : props.preload}
        onTimeUpdate={onTimeUpdate}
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
      {surfPoster ? <SurfPoster frameSrc={surfPoster} /> : null}
      {stalled && !showPlay ? (
        <button
          type="button"
          className="absolute inset-0 z-10 flex min-h-[44px] items-center justify-center bg-black/30 text-white"
          aria-label="Play"
          data-testid="stall-play"
          onClick={resumeFromStall}
        >
          <svg viewBox="0 0 64 64" className="h-16 w-16 drop-shadow" aria-hidden="true" focusable="false">
            <circle cx="32" cy="32" r="30" fill="rgba(0,0,0,0.55)" stroke="currentColor" strokeWidth="2" />
            <path d="M25 19v26l22-13z" fill="currentColor" />
          </svg>
        </button>
      ) : null}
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
