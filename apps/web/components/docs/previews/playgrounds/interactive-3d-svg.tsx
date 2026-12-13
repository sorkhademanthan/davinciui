"use client";

import dynamic from "next/dynamic";
import {
  createComponentPlayground,
  type PlaygroundPreset,
} from "@/components/docs/previews/generic-playground";

const Interactive3DSVG = dynamic(
  () =>
    import("@workspace/ui/components/interactive-3d-svg").then(
      (module) => module.Interactive3DSVG,
    ),
  {
    ssr: false,
    loading: () => <div className="h-full w-full bg-black" />,
  },
);

type Interactive3DSVGConfig = {
  svgUrl: string;
  backgroundColor: string;
  transparentBackground: boolean;
  depth: number;
  bevelSize: number;
  scale: number;
  baseTint: string;
  opacity: number;
  surfaceGrain: number;
  iridescence: number;
  glowIntensity: number;
  chromaticAberration: number;
  outlineColor: string;
  outlineIntensity: number;
  flowIntensity: number;
  spinRate: number;
  autoRotate: boolean;
  staticMode: boolean;
  enableParticles: boolean;
  particleOpacity: number;
  particleCount: number;
  quality: string;
};

const DEFAULT_CONFIG: Interactive3DSVGConfig = {
  svgUrl: "/images/logo/davinci-logo.svg",
  backgroundColor: "#000000",
  transparentBackground: false,
  depth: 0.18,
  bevelSize: 0.006,
  scale: 1,
  baseTint: "#8C8CA5",
  opacity: 0.72,
  surfaceGrain: 0.07,
  iridescence: 1.1,
  glowIntensity: 0.18,
  chromaticAberration: 0.4,
  outlineColor: "#8FE9FF",
  outlineIntensity: 0.4,
  flowIntensity: 0.2,
  spinRate: 0.35,
  autoRotate: true,
  staticMode: false,
  enableParticles: true,
  particleOpacity: 0.15,
  particleCount: 300,
  quality: "high",
};

function withPreset(patch: Partial<Interactive3DSVGConfig>) {
  return { ...DEFAULT_CONFIG, ...patch };
}


const SLUG = "interactive-3d-svg";

const PRESETS: PlaygroundPreset<Interactive3DSVGConfig>[] = [
  { name: "Davinci Mark", config: DEFAULT_CONFIG },
  {
    name: "Static Poster",
    config: withPreset({
      staticMode: true,
      autoRotate: false,
      depth: 0.34,
      scale: 0.92,
      opacity: 0.92,
      glowIntensity: 0.35,
      iridescence: 0.5,
      surfaceGrain: 0.02,
      chromaticAberration: 0.05,
      enableParticles: false,
      baseTint: "#9AA3B8",
      outlineColor: "#8FE9FF",
      outlineIntensity: 0.55,
      backgroundColor: "#050810",
      flowIntensity: 0.05,
    }),
  },
  {
    name: "Warm Glass",
    config: withPreset({
      baseTint: "#E8A06A",
      outlineColor: "#FF9E57",
      outlineIntensity: 1,
      iridescence: 0.35,
      glowIntensity: 0.5,
      chromaticAberration: 0.2,
      flowIntensity: 0.45,
      spinRate: 0.2,
      surfaceGrain: 0.18,
      opacity: 0.9,
      backgroundColor: "#170B06",
      depth: 0.24,
      particleCount: 150,
    }),
  },
  {
    name: "Transparent",
    config: withPreset({
      transparentBackground: true,
      enableParticles: false,
      outlineColor: "#E879F9",
      outlineIntensity: 0.5,
      iridescence: 1.6,
      opacity: 0.5,
      depth: 0.08,
      baseTint: "#B8A6D9",
      chromaticAberration: 0.3,
      scale: 1.12,
    }),
  },
  {
    name: "Chrome",
    config: withPreset({
      baseTint: "#E8EAF2",
      outlineColor: "#FFFFFF",
      outlineIntensity: 0.8,
      iridescence: 0,
      surfaceGrain: 0,
      glowIntensity: 0.45,
      opacity: 1,
      chromaticAberration: 0,
      depth: 0.5,
      bevelSize: 0.012,
      flowIntensity: 0.04,
      enableParticles: false,
      backgroundColor: "#0B0B0D",
    }),
  },
  {
    name: "Neon Pulse",
    config: withPreset({
      baseTint: "#0E7C6F",
      outlineColor: "#00FFC8",
      outlineIntensity: 1,
      iridescence: 2,
      chromaticAberration: 1,
      glowIntensity: 0.8,
      particleOpacity: 0.4,
      particleCount: 700,
      flowIntensity: 0.7,
      spinRate: 0.7,
      surfaceGrain: 0.3,
      backgroundColor: "#03161B",
      depth: 0.28,
      scale: 1.28,
      opacity: 0.95,
    }),
  },
];

export const {
  Preview: Interactive3DSVGPlayground,
  PersonalizePanel: Interactive3DSVGPersonalizePanel,
} = createComponentPlayground<Interactive3DSVGConfig>({
  slug: SLUG,
  component: Interactive3DSVG as unknown as React.ComponentType<
    Record<string, unknown>
  >,
  componentName: "Interactive3DSVG",
  defaults: DEFAULT_CONFIG,
  presets: PRESETS,
  fields: [
    {
      key: "transparentBackground",
      label: "Transparent stage",
      type: "switch",
      section: "Scene",
    },
    {
      key: "backgroundColor",
      label: "Stage colour",
      type: "color",
      section: "Scene",
    },
    {
      key: "depth",
      label: "Depth",
      type: "slider",
      min: 0.01,
      max: 0.6,
      step: 0.01,
      section: "Geometry",
    },
    {
      key: "bevelSize",
      label: "Bevel size",
      type: "slider",
      min: 0,
      max: 0.04,
      step: 0.001,
      section: "Geometry",
    },
    {
      key: "scale",
      label: "Scale",
      type: "slider",
      min: 0.6,
      max: 1.8,
      step: 0.05,
      section: "Geometry",
    },
    {
      key: "baseTint",
      label: "Glass tint",
      type: "color",
      section: "Material",
    },
    {
      key: "opacity",
      label: "Opacity",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
      section: "Material",
    },
    {
      key: "surfaceGrain",
      label: "Surface grain",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
      section: "Material",
    },
    {
      key: "iridescence",
      label: "Iridescence",
      type: "slider",
      min: 0,
      max: 2,
      step: 0.05,
      section: "Colour",
    },
    {
      key: "glowIntensity",
      label: "Glow",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
      section: "Colour",
    },
    {
      key: "chromaticAberration",
      label: "RGB fringing",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
      section: "Colour",
    },
    {
      key: "outlineColor",
      label: "Outline colour",
      type: "color",
      section: "Colour",
    },
    {
      key: "outlineIntensity",
      label: "Outline strength",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
      section: "Colour",
    },
    {
      key: "flowIntensity",
      label: "Flow",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
      section: "Motion",
    },
    {
      key: "spinRate",
      label: "Sway speed",
      type: "slider",
      min: 0,
      max: 1.2,
      step: 0.02,
      section: "Motion",
    },
    {
      key: "autoRotate",
      label: "Auto rotate",
      type: "switch",
      section: "Motion",
    },
    {
      key: "staticMode",
      label: "Static mode",
      type: "switch",
      section: "Motion",
    },
    {
      key: "enableParticles",
      label: "Particles",
      type: "switch",
      section: "Scene",
    },
    {
      key: "particleOpacity",
      label: "Particle opacity",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
      section: "Scene",
    },
    {
      key: "particleCount",
      label: "Particle count",
      type: "slider",
      min: 0,
      max: 800,
      step: 50,
      section: "Rendering",
    },
    {
      key: "quality",
      label: "Quality",
      type: "select",
      section: "Rendering",
      options: [
        { label: "Light", value: "light" },
        { label: "Balanced", value: "balanced" },
        { label: "High", value: "high" },
      ],
    },
  ],
  elementClassName: "h-full w-full",
  codeExtras: '  svgUrl="/images/logo/davinci-logo.svg"',
  stageClassName: "bg-black",
});
