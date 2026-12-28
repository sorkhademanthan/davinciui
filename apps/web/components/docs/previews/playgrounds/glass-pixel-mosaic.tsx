"use client";

import type { ComponentType } from "react";
import { GlassPixelMosaic } from "@workspace/ui/components/glass-pixel-mosaic";
import { createComponentPlayground } from "@/components/docs/previews/generic-playground";

type Config = Record<string, string | number | boolean>;

const defaults: Config = {
  src: "/images/glass-pixel-mosaic/amber-halo.webp",
  mediaType: "image",
  poster: "",
  alt: "A shadowed figure with an amber glass halo and silver light",
  fit: "cover",
  livePreview: true,
  background: "#080c13",
  tileSize: 17,
  grout: 0.85,
  bevel: 0.82,
  refraction: 0.22,
  bloom: 0.7,
  prism: 2.5,
  tinted: false,
  tint: "#77eadd",
  trailLength: 0.65,
  trailAngle: 15,
  grain: 0.18,
  cursorRadius: 96,
  force: 1,
  waveSpeed: 1,
};

function buildCode(config: Config) {
  const src = String(config.src ?? "").trim();
  const poster = String(config.poster ?? "").trim();
  const alt = String(config.alt ?? "").trim();
  const background = String(config.background ?? "");
  const tint = String(config.tint ?? "");
  const props = [
    src ? `    src=${JSON.stringify(src)}` : null,
    config.mediaType !== "image"
      ? `    mediaType="${config.mediaType}"`
      : null,
    poster ? `    poster=${JSON.stringify(poster)}` : null,
    alt ? `    alt=${JSON.stringify(alt)}` : null,
    `    fit="${config.fit}"`,
    config.livePreview ? null : `    livePreview={false}`,
    background ? `    background=${JSON.stringify(background)}` : null,
    `    tileSize={${config.tileSize}}`,
    `    grout={${config.grout}}`,
    `    bevel={${config.bevel}}`,
    `    refraction={${config.refraction}}`,
    `    bloom={${config.bloom}}`,
    `    prism={${config.prism}}`,
    config.tinted && tint ? `    tint=${JSON.stringify(tint)}` : null,
    `    trailLength={${config.trailLength}}`,
    `    trailAngle={${config.trailAngle}}`,
    `    grain={${config.grain}}`,
    `    cursorRadius={${config.cursorRadius}}`,
    `    force={${config.force}}`,
    `    waveSpeed={${config.waveSpeed}}`,
  ].filter((line): line is string => line !== null);

  return `import { GlassPixelMosaic } from "@/components/ui/glass-pixel-mosaic"

export function Showcase() {
  return (
    <div className="h-[520px] w-full">
      <GlassPixelMosaic
${props.join("\n")}
      />
    </div>
  )
}`;
}

export const {
  Preview: GlassPixelMosaicPlayground,
  PersonalizePanel: GlassPixelMosaicPersonalizePanel,
} = createComponentPlayground({
  slug: "glass-pixel-mosaic",
  component: GlassPixelMosaic as unknown as ComponentType<
    Record<string, unknown>
  >,
  componentName: "GlassPixelMosaic",
  defaults,
  fields: [
    {
      key: "src",
      label: "Image URL",
      type: "text",
      placeholder: "Built-in optical study",
      section: "Media",
    },
    {
      key: "mediaType",
      label: "Media type",
      type: "select",
      options: [
        { label: "Image", value: "image" },
        { label: "Video", value: "video" },
      ],
      section: "Media",
    },
    {
      key: "poster",
      label: "Poster URL",
      type: "text",
      placeholder: "Optional video poster",
      section: "Media",
    },
    {
      key: "alt",
      label: "Alt text",
      type: "text",
      placeholder: "Describe the media",
      section: "Media",
    },
    {
      key: "fit",
      label: "Fit",
      type: "select",
      options: [
        { label: "Cover", value: "cover" },
        { label: "Contain", value: "contain" },
      ],
      section: "Frame",
    },
    {
      key: "livePreview",
      label: "Live preview",
      type: "switch",
      section: "Frame",
    },
    {
      key: "background",
      label: "Background",
      type: "color",
      section: "Frame",
    },
    {
      key: "tileSize",
      label: "Tile size",
      type: "slider",
      min: 5,
      max: 56,
      step: 1,
      section: "Tiles",
    },
    {
      key: "grout",
      label: "Grout",
      type: "slider",
      min: 0,
      max: 5,
      step: 0.05,
      section: "Tiles",
    },
    {
      key: "bevel",
      label: "Bevel",
      type: "slider",
      min: 0,
      max: 2,
      step: 0.01,
      section: "Tiles",
    },
    {
      key: "refraction",
      label: "Refraction",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.02,
      section: "Tiles",
    },
    {
      key: "bloom",
      label: "Bloom",
      type: "slider",
      min: 0,
      max: 2,
      step: 0.05,
      section: "Light",
    },
    {
      key: "prism",
      label: "Prism split",
      type: "slider",
      min: 0,
      max: 12,
      step: 0.25,
      section: "Light",
    },
    {
      key: "tinted",
      label: "Tinted glow",
      type: "switch",
      section: "Light",
    },
    {
      key: "tint",
      label: "Glow color",
      type: "color",
      section: "Light",
    },
    {
      key: "trailLength",
      label: "Wake length",
      type: "slider",
      min: 0,
      max: 1.8,
      step: 0.05,
      section: "Wake",
    },
    {
      key: "trailAngle",
      label: "Wake angle",
      type: "slider",
      min: -180,
      max: 180,
      step: 1,
      section: "Wake",
    },
    {
      key: "grain",
      label: "Grain",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.02,
      section: "Wake",
    },
    {
      key: "cursorRadius",
      label: "Radius",
      type: "slider",
      min: 24,
      max: 240,
      step: 1,
      section: "Wake",
    },
    {
      key: "force",
      label: "Force",
      type: "slider",
      min: 0,
      max: 2,
      step: 0.05,
      section: "Wake",
    },
    {
      key: "waveSpeed",
      label: "Wave speed",
      type: "slider",
      min: 0,
      max: 3,
      step: 0.1,
      section: "Wake",
    },
  ],
  renderProps: { className: "absolute inset-0" },
  propsFromConfig: (config) => {
    const { src, poster, alt, tinted, tint, ...rest } = config;
    return {
      ...rest,
      ...(src ? { src: String(src) } : {}),
      ...(poster ? { poster: String(poster) } : {}),
      ...(alt ? { alt: String(alt) } : {}),
      ...(tinted && tint ? { tint: String(tint) } : {}),
    };
  },
  code: buildCode,
  stageClassName: "min-h-[560px] bg-[#080c13]",
  intro:
    "Tune the source, tile grid, refraction, light, and cursor wake. Personalization updates both the preview and usage snippet.",
});
