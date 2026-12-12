"use client";

import { useRef } from "react";
import { HoverTrail } from "@workspace/ui/components/hover-trail";
import { useAmbientCursorDrive } from "./use-ambient-cursor-drive";

const CARD_IMAGES = [
  "/images/hover-trail/01-prism.webp",
  "/images/hover-trail/02-blue.webp",
  "/images/hover-trail/03-crimson.webp",
  "/images/hover-trail/04-green.webp",
  "/images/hover-trail/05-visor.webp",
  "/images/hover-trail/06-glitch.webp",
  "/images/hover-trail/07-red.webp",
  "/images/hover-trail/08-orange.webp",
];

/**
 * Self-playing card thumbnail: a virtual pointer sweeps the stage so the
 * trail paints without hover or input. Skips itself under reduced motion —
 * the gallery shell falls back to the static label via the preview contract.
 */
export function HoverTrailCardPreview() {
  const previewRef = useRef<HTMLDivElement>(null);

  useAmbientCursorDrive(previewRef, {
    radiusX: 0.38,
    radiusY: 0.32,
    speed: 1.3,
    phase: 0.4,
    pauseOnRealInput: false,
  });

  return (
    <HoverTrail
      ref={previewRef}
      images={CARD_IMAGES}
      rotationMode="pattern"
      imageSize={80}
      spacing={15}
      maxTrailCount={32}
      lifetime={980}
      fadeOutStart={0.55}
      fadeScale={0.5}
      blurAmount={4}
      borderRadius={3}
      className="absolute inset-0 bg-[#f6f5f2] [container-type:inline-size] dark:bg-[#0a0a0b]"
    >
      <span className="select-none whitespace-nowrap font-mono text-[clamp(1.6rem,10cqi,3.4rem)] font-bold leading-none tracking-[-0.045em] text-zinc-950 dark:text-white">
        DAVINCIUI
      </span>
    </HoverTrail>
  );
}
