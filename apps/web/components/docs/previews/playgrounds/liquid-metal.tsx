"use client";

import type { ComponentType } from "react";
import {
  LiquidMetal,
  liquidMetalPresets,
  liquidMetalVariants,
  type LiquidMetalVariant,
} from "@workspace/ui/components/liquid-metal";
import { createComponentPlayground } from "@/components/docs/previews/generic-playground";

type Config = Record<string, string | number | boolean>;

const materialNames: Record<LiquidMetalVariant, string> = {
  prism: "Prism",
  chrome: "Chrome",
  mercury: "Mercury",
  gold: "Gold",
  obsidian: "Obsidian",
  ice: "Ice",
};

function configFor(variant: LiquidMetalVariant): Config {
  const preset = liquidMetalPresets[variant];
  return {
    variant,
    speed: 0.7,
    scale: 0.58,
    dispersion: preset.dispersion,
    edge: preset.edge,
    patternBlur: preset.patternBlur,
    liquify: preset.liquify,
    patternScale: preset.patternScale,
    theme: "system",
    grain: true,
    background: "",
    imageSrc: "",
  };
}

const defaults = configFor("prism");

function buildCode(config: Config) {
  const background = String(config.background ?? "");
  const imageSrc = String(config.imageSrc ?? "");
  const props = [
    imageSrc ? `    imageSrc=${JSON.stringify(imageSrc)}` : null,
    `    variant="${config.variant}"`,
    `    speed={${config.speed}}`,
    `    scale={${config.scale}}`,
    `    dispersion={${config.dispersion}}`,
    `    edge={${config.edge}}`,
    `    patternBlur={${config.patternBlur}}`,
    `    liquify={${config.liquify}}`,
    `    patternScale={${config.patternScale}}`,
    `    theme="${config.theme}"`,
    config.grain ? `    grain` : null,
    background ? `    background=${JSON.stringify(background)}` : null,
  ].filter((line): line is string => line !== null);

  return `import { LiquidMetal } from "@/components/ui/liquid-metal"

export default function Page() {
  return (
    <div className="h-[420px] w-full">
      <LiquidMetal
${props.join("\n")}
      />
    </div>
  )
}`;
}

export const {
  Preview: LiquidMetalPlayground,
  PersonalizePanel: LiquidMetalPersonalizePanel,
} = createComponentPlayground({
  slug: "liquid-metal",
  component: LiquidMetal as unknown as ComponentType<Record<string, unknown>>,
  componentName: "LiquidMetal",
  defaults,
  presets: liquidMetalVariants.map((variant) => ({
    name: materialNames[variant],
    config: { variant },
  })),
  mergePresets: true,
  remountOnPreset: false,
  fields: [
    {
      key: "variant",
      label: "Material",
      type: "select",
      options: liquidMetalVariants.map((variant) => ({
        label: materialNames[variant],
        value: variant,
      })),
      section: "Material",
    },
    {
      key: "speed",
      label: "Speed",
      type: "slider",
      min: 0,
      max: 2,
      step: 0.1,
      unit: "×",
      section: "Motion",
    },
    {
      key: "liquify",
      label: "Fluidity",
      type: "slider",
      min: 0,
      max: 0.5,
      step: 0.01,
      section: "Motion",
    },
    {
      key: "dispersion",
      label: "Dispersion",
      type: "slider",
      min: 0,
      max: 0.2,
      step: 0.003,
      section: "Lighting",
    },
    {
      key: "edge",
      label: "Edge",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
      section: "Lighting",
    },
    {
      key: "patternBlur",
      label: "Panel Blur",
      type: "slider",
      min: 0.001,
      max: 0.3,
      step: 0.001,
      section: "Lighting",
    },
    {
      key: "patternScale",
      label: "Pattern Scale",
      type: "slider",
      min: 0.3,
      max: 4,
      step: 0.05,
      section: "Lighting",
    },
    {
      key: "scale",
      label: "Size",
      type: "slider",
      min: 0.2,
      max: 0.86,
      step: 0.02,
      section: "Stage",
    },
    {
      key: "theme",
      label: "Theme",
      type: "select",
      options: [
        { label: "System", value: "system" },
        { label: "Light", value: "light" },
        { label: "Dark", value: "dark" },
      ],
      section: "Stage",
    },
    {
      key: "grain",
      label: "Grain",
      type: "switch",
      section: "Stage",
    },
    {
      key: "background",
      label: "Background",
      type: "text",
      placeholder: "Auto",
      hideInCode: true,
      section: "Stage",
    },
    {
      key: "imageSrc",
      label: "Logo URL",
      type: "text",
      placeholder: "Davinci mark",
      hideInCode: true,
      section: "Stage",
    },
  ],
  renderProps: { className: "absolute inset-0" },
  propsFromConfig: (config) => {
    const { background, imageSrc, ...rest } = config;
    return {
      ...rest,
      ...(background ? { background: String(background) } : {}),
      ...(imageSrc ? { imageSrc: String(imageSrc) } : {}),
    };
  },
  code: buildCode,
  stageClassName: "min-h-[520px] bg-background",
  intro:
    "Six metal finishes, motion, lighting, and stage theme. Personalization updates both the preview and usage snippet.",
});
