"use client";

import type * as React from "react";
import { HoverTrailDemo } from "@/components/docs/previews/hover-trail-demo";
import { createComponentPlayground } from "@/components/docs/previews/generic-playground";
import { HOVER_TRAIL_ROTATION_MODES } from "@workspace/ui/components/hover-trail";

type StageProps = Record<string, unknown>;
type Config = Record<string, string | number | boolean>;

const DEFAULT_CONFIG: Config = {
  imageSize: 150,
  spacing: 40,
  maxTrailCount: 40,
  lifetime: 900,
  fadeOutStart: 0.6,
  fadeScale: 0.5,
  blurAmount: 5,
  waveAmplitude: 24,
  borderRadius: 4,
  magneticStrength: 0,
  jitter: 0,
  respectReducedMotion: true,
  rotationMode: "pattern",
  rotationRange: 30,
  rotationSpeed: 45,
};

function withPreset(overrides: Partial<Config>): Config {
  const next: Config = { ...DEFAULT_CONFIG };
  for (const [key, value] of Object.entries(overrides)) {
    if (value !== undefined) next[key] = value;
  }
  return next;
}

function buildCode(config: Config) {
  return `"use client"

import { HoverTrail } from "@/components/ui/hover-trail"

const images = [
  "/images/editorial-01.jpg",
  "/images/editorial-02.jpg",
  "/images/editorial-03.jpg",
  "/images/editorial-04.jpg",
  "/images/editorial-05.jpg",
  "/images/editorial-06.jpg",
]

export default function HoverTrailDemo() {
  return (
    <div className="relative h-[600px] w-full overflow-hidden bg-[#f7f6f3]">
      <HoverTrail
        images={images}
        rotationMode="${config.rotationMode}"
        rotationRange={${config.rotationRange}}
        rotationSpeed={${config.rotationSpeed}}
        imageSize={${config.imageSize}}
        spacing={${config.spacing}}
        maxTrailCount={${config.maxTrailCount}}
        lifetime={${config.lifetime}}
        fadeOutStart={${config.fadeOutStart}}
        fadeScale={${config.fadeScale}}
        blurAmount={${config.blurAmount}}
        waveAmplitude={${config.waveAmplitude}}
        borderRadius={${config.borderRadius}}
        magneticStrength={${config.magneticStrength}}
        jitter={${config.jitter}}
        className="absolute inset-0"
      >
        <span className="select-none font-mono text-5xl font-bold tracking-[-0.045em] text-zinc-950">
          DAVINCIUI
        </span>
      </HoverTrail>
    </div>
  )
}`;
}

export const {
  Preview: HoverTrailPlayground,
  PersonalizePanel: HoverTrailPersonalizePanel,
} = createComponentPlayground({
  slug: "hover-trail",
  component: HoverTrailDemo as React.ComponentType<StageProps>,
  componentName: "HoverTrail",
  defaults: DEFAULT_CONFIG,
  presets: [
    { name: "Pattern", config: DEFAULT_CONFIG },
    {
      name: "Rotation",
      config: withPreset({ rotationMode: "continuous", rotationSpeed: 60 }),
    },
    {
      name: "Random",
      config: withPreset({ rotationMode: "random", rotationRange: 45 }),
    },
    { name: "Velocity", config: withPreset({ rotationMode: "velocity" }) },
    {
      name: "Wave",
      config: withPreset({ rotationMode: "wave", waveAmplitude: 32 }),
    },
    { name: "None", config: withPreset({ rotationMode: "none" }) },
  ],
  fields: [
    {
      key: "rotationMode",
      label: "Rotation mode",
      type: "select",
      options: HOVER_TRAIL_ROTATION_MODES.map((mode) => ({
        label: mode.charAt(0).toUpperCase() + mode.slice(1),
        value: mode,
      })),
      section: "Rotation",
    },
    {
      key: "rotationRange",
      label: "Random range",
      type: "slider",
      min: 0,
      max: 90,
      step: 1,
      unit: "°",
      section: "Rotation",
    },
    {
      key: "rotationSpeed",
      label: "Spin speed",
      type: "slider",
      min: 0,
      max: 180,
      step: 1,
      unit: "°/s",
      section: "Rotation",
    },
    {
      key: "imageSize",
      label: "Image size",
      type: "slider",
      min: 80,
      max: 240,
      step: 2,
      unit: "px",
      section: "Trail",
    },
    {
      key: "spacing",
      label: "Spacing",
      type: "slider",
      min: 16,
      max: 96,
      step: 1,
      unit: "px",
      section: "Trail",
    },
    {
      key: "maxTrailCount",
      label: "Max images",
      type: "slider",
      min: 8,
      max: 72,
      step: 1,
      section: "Trail",
    },
    {
      key: "lifetime",
      label: "Lifetime",
      type: "slider",
      min: 400,
      max: 2400,
      step: 50,
      unit: "ms",
      section: "Lifecycle",
    },
    {
      key: "fadeOutStart",
      label: "Fade start",
      type: "slider",
      min: 0.2,
      max: 0.9,
      step: 0.01,
      section: "Lifecycle",
    },
    {
      key: "fadeScale",
      label: "Exit scale",
      type: "slider",
      min: 0.1,
      max: 1,
      step: 0.01,
      section: "Lifecycle",
    },
    {
      key: "blurAmount",
      label: "Exit blur",
      type: "slider",
      min: 0,
      max: 12,
      step: 0.5,
      unit: "px",
      section: "Lifecycle",
    },
    {
      key: "waveAmplitude",
      label: "Wave amplitude",
      type: "slider",
      min: 0,
      max: 60,
      step: 1,
      unit: "°",
      section: "Rotation",
    },
    {
      key: "borderRadius",
      label: "Corner radius",
      type: "slider",
      min: 0,
      max: 16,
      step: 1,
      unit: "px",
      section: "Appearance",
    },
    {
      key: "magneticStrength",
      label: "Magnetic pull",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
      section: "Feel",
    },
    {
      key: "jitter",
      label: "Position jitter",
      type: "slider",
      min: 0,
      max: 20,
      step: 1,
      unit: "px",
      section: "Feel",
    },
    {
      key: "respectReducedMotion",
      label: "Respect reduced motion",
      type: "switch",
      section: "Accessibility",
    },
  ],
  code: buildCode,
  stageClassName: "min-h-[600px]",
  intro:
    "Move your pointer across the stage to lay down stills. Pick a preset in Customize to switch how each new image is rotated — Pattern is the reference behaviour.",
});
