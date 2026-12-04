"use client";

import { useCallback, type Ref, type VideoHTMLAttributes } from "react";

function claimRef(ref: Ref<HTMLVideoElement> | undefined, node: HTMLVideoElement | null) {
  if (!ref) return;
  if (typeof ref === "function") {
    ref(node);
    return;
  }
  ref.current = node;
}

/** Sets the muted property. The attribute alone does not let autoplay start, and it does not lock the controls. */
export function WaveClip({
  videoRef,
  ...props
}: VideoHTMLAttributes<HTMLVideoElement> & { videoRef?: Ref<HTMLVideoElement> }) {
  const ref = useCallback(
    (node: HTMLVideoElement | null) => {
      if (node) node.muted = true;
      claimRef(videoRef, node);
    },
    [videoRef],
  );
  return <video {...props} ref={ref} autoPlay muted loop playsInline />;
}
