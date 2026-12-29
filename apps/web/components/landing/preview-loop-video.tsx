"use client";

import { useEffect, useRef, useState } from "react";
import type { HomePreviewMedia } from "@/lib/home-preview-media";
import { previewVideoUrl } from "@/lib/home-preview-media";

/** Only mounted after preview intent. The poster sits behind the video until
 * playback starts. Explicit cleanup cancels pending media loads and decoding. */
export function PreviewLoopVideo({
  sources,
  className = "absolute inset-0 size-full object-cover",
}: {
  sources: HomePreviewMedia["sources"];
  className?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const sourceKey = JSON.stringify(sources);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const list: HomePreviewMedia["sources"] = JSON.parse(sourceKey);
    for (const source of list) {
      const element = document.createElement("source");
      element.src = previewVideoUrl(source.src);
      element.type = source.type;
      video.appendChild(element);
    }
    video.load();
    // Muted autoplay usually succeeds. If a browser blocks it, the poster
    // remains visible rather than displaying a blank media surface.
    void video.play().catch(() => {});
    return () => {
      video.pause();
      video.removeAttribute("src");
      video.replaceChildren();
      video.load();
    };
  }, [sourceKey]);

  return (
    <video
      data-preview-video
      ref={videoRef}
      autoPlay
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      tabIndex={-1}
      onPlaying={() => setPlaying(true)}
      onError={() => setPlaying(false)}
      className={`${className} transition-opacity duration-300 ${playing ? "opacity-100" : "opacity-0"}`}
    />
  );
}
