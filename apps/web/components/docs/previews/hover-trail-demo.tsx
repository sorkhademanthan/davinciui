"use client";

import {
  HoverTrail,
  type HoverTrailRotationMode,
} from "@workspace/ui/components/hover-trail";
import { cn } from "@/lib/utils";

export const HOVER_TRAIL_DEMO_IMAGES = [
  "/images/hover-trail/01-prism.webp",
  "/images/hover-trail/02-blue.webp",
  "/images/hover-trail/03-crimson.webp",
  "/images/hover-trail/04-green.webp",
  "/images/hover-trail/05-visor.webp",
  "/images/hover-trail/06-glitch.webp",
  "/images/hover-trail/07-red.webp",
  "/images/hover-trail/08-orange.webp",
  "/images/hover-trail/09-figure.webp",
  "/images/hover-trail/10-ghost.webp",
  "/images/hover-trail/11-emerald.webp",
  "/images/hover-trail/12-vermilion.webp",
];

export interface HoverTrailDemoProps {
  imageSize?: number;
  spacing?: number;
  maxTrailCount?: number;
  lifetime?: number;
  fadeOutStart?: number;
  blurAmount?: number;
  fadeScale?: number;
  borderRadius?: number;
  magneticStrength?: number;
  jitter?: number;
  waveAmplitude?: number;
  rotationMode?: HoverTrailRotationMode;
  rotationRange?: number;
  rotationSpeed?: number;
  respectReducedMotion?: boolean;
  className?: string;
}

export function HoverTrailDemo({
  imageSize = 150,
  spacing = 40,
  maxTrailCount = 40,
  lifetime = 900,
  fadeOutStart = 0.6,
  blurAmount = 5,
  fadeScale = 0.5,
  borderRadius = 4,
  magneticStrength = 0,
  jitter = 0,
  waveAmplitude = 24,
  rotationMode = "pattern",
  rotationRange = 30,
  rotationSpeed = 45,
  respectReducedMotion = true,
  className,
}: HoverTrailDemoProps) {
  return (
    <div
      className={cn(
        "relative isolate h-full min-h-[600px] w-full overflow-hidden bg-[#f7f6f3] dark:bg-[#0a0a0b]",
        className,
      )}
    >
      <HoverTrail
        images={HOVER_TRAIL_DEMO_IMAGES}
        rotationMode={rotationMode}
        rotationRange={rotationRange}
        rotationSpeed={rotationSpeed}
        waveAmplitude={waveAmplitude}
        imageSize={imageSize}
        spacing={spacing}
        maxTrailCount={maxTrailCount}
        lifetime={lifetime}
        fadeOutStart={fadeOutStart}
        blurAmount={blurAmount}
        fadeScale={fadeScale}
        borderRadius={borderRadius}
        magneticStrength={magneticStrength}
        jitter={jitter}
        respectReducedMotion={respectReducedMotion}
        className="absolute inset-0"
      >
        <span className="select-none whitespace-nowrap font-mono text-[clamp(2.25rem,7vw,4.5rem)] font-bold leading-none tracking-[-0.045em] text-zinc-950 dark:text-white">
          DAVINCIUI
        </span>
      </HoverTrail>
    </div>
  );
}
