"use client";

import * as React from "react";
import {
  HoverTrail,
  HOVER_TRAIL_ROTATION_MODES,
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

const MODE_META: Record<HoverTrailRotationMode, string> = {
  none: "Upright. Every image lands square to the canvas.",
  random: "Each image picks its own angle inside the rotation range.",
  pattern: "A fixed sequence of +15° steps wraps every 24 images.",
  velocity: "Angle follows the direction the pointer is travelling.",
  wave: "A sine offset breathes through the emission order.",
  continuous: "Every image spins slowly while it fades.",
};

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className={cn(
        "size-3.5 shrink-0 transition-transform duration-200",
        open && "rotate-180",
      )}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m4 6 4 4 4-4" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-3.5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m3.5 8.5 3 3 6-7" />
    </svg>
  );
}

function RotationSelector({
  value,
  onChange,
}: {
  value: HoverTrailRotationMode;
  onChange: (mode: HoverTrailRotationMode) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const wrapperRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const label = value.charAt(0).toUpperCase() + value.slice(1);

  return (
    <div ref={wrapperRef} className="absolute left-5 top-5 z-30">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          "flex h-9 items-center gap-2.5 rounded-lg border border-white/15 bg-[#111112]/90 px-3 text-white shadow-[0_8px_24px_rgba(0,0,0,0.24)] backdrop-blur-md outline-none transition-colors",
          "hover:border-white/30 hover:bg-[#1b1b1d] focus-visible:ring-2 focus-visible:ring-white/70",
        )}
      >
        <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/45">
          Rotation
        </span>
        <span className="min-w-14 text-left text-sm font-medium leading-none">
          {label}
        </span>
        <ChevronIcon open={open} />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="Rotation mode"
          className="absolute left-0 top-[calc(100%+8px)] w-64 overflow-hidden rounded-xl border border-white/12 bg-[#141416]/95 p-1.5 text-white shadow-[0_18px_60px_rgba(0,0,0,0.55)] backdrop-blur-xl"
        >
          {HOVER_TRAIL_ROTATION_MODES.map((mode) => {
            const selected = mode === value;
            return (
              <button
                key={mode}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => {
                  onChange(mode);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left outline-none transition-colors",
                  "hover:bg-white/8 focus-visible:bg-white/8 focus-visible:ring-1 focus-visible:ring-white/40",
                  selected && "bg-white/10",
                )}
              >
                <span className="mt-0.5 flex size-3.5 shrink-0 items-center justify-center">
                  {selected ? (
                    <CheckIcon />
                  ) : (
                    <span className="size-1 rounded-full bg-white/30" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium leading-5">
                    {mode.charAt(0).toUpperCase() + mode.slice(1)}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-4 text-white/50">
                    {MODE_META[mode]}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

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
  respectReducedMotion = true,
  className,
}: HoverTrailDemoProps) {
  const [rotationMode, setRotationMode] =
    React.useState<HoverTrailRotationMode>("pattern");

  return (
    <div
      className={cn(
        "relative isolate h-full min-h-[600px] w-full overflow-hidden bg-[#f7f6f3] dark:bg-[#0a0a0b]",
        className,
      )}
    >
      <RotationSelector value={rotationMode} onChange={setRotationMode} />
      <HoverTrail
        images={HOVER_TRAIL_DEMO_IMAGES}
        rotationMode={rotationMode}
        rotationRange={30}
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
        <span className="select-none font-mono text-[clamp(2.25rem,7vw,4.5rem)] font-bold leading-none tracking-[-0.045em] text-zinc-950 dark:text-white">
          Hover Me
        </span>
      </HoverTrail>
    </div>
  );
}
