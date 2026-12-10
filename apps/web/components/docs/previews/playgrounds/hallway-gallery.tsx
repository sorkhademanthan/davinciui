"use client";

import dynamic from "next/dynamic";
import * as React from "react";
import type { HallwayGalleryItem } from "@workspace/ui/components/hallway-gallery";
import { createComponentPlayground } from "@/components/docs/previews/generic-playground";

const HallwayGallery = dynamic(
  () =>
    import("@workspace/ui/components/hallway-gallery").then(
      (module) => module.HallwayGallery,
    ),
  { ssr: false, loading: () => <div className="h-full w-full bg-background" /> },
);

const items: HallwayGalleryItem[] = [
  {
    src: "/images/water-reflection-carousel/cobalt-pool.webp",
    alt: "Cobalt Pool",
  },
  {
    src: "/images/water-reflection-carousel/amber-dunes.webp",
    alt: "Amber Dunes",
  },
  {
    src: "/images/water-reflection-carousel/ivory-arches.webp",
    alt: "Ivory Arches",
  },
  {
    src: "/images/water-reflection-carousel/emerald-blossoms.webp",
    alt: "Emerald Blossoms",
  },
  {
    src: "/images/water-reflection-carousel/vermilion-lacquer.webp",
    alt: "Vermilion Lacquer",
  },
  {
    src: "/images/water-reflection-carousel/prismatic-moss.webp",
    alt: "Prismatic Moss",
  },
  { src: "/images/water-reflection-carousel/orange-haze.webp", alt: "Orange Haze" },
  {
    src: "/images/water-reflection-carousel/silver-frame.webp",
    alt: "Silver Frame",
  },
];

const mixedItems: HallwayGalleryItem[] = [
  {
    type: "video",
    src: "/preview-videos/component-animations/spiral3dslider.mp4",
    poster: "/images/spiral-3d-slider/catalog-preview.webp",
    alt: "Spiral slider demo",
  },
  ...items.slice(1),
];

type HallwayConfig = {
  reflection: number;
  spacing: number;
  dust: number;
  staticPreview: boolean;
  videoSample: boolean;
};

const Stage: React.ComponentType<Record<string, unknown>> = () => null;

export const {
  Preview: HallwayGalleryPlayground,
  PersonalizePanel: HallwayGalleryPersonalizePanel,
} = createComponentPlayground<HallwayConfig>({
  slug: "hallway-gallery",
  component: Stage,
  componentName: "HallwayGallery",
  defaults: {
    reflection: 0.18,
    spacing: 6.6,
    dust: 160,
    staticPreview: false,
    videoSample: false,
  },
  fields: [
    {
      key: "reflection",
      label: "Reflection",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
    },
    {
      key: "spacing",
      label: "Panel spacing",
      type: "slider",
      min: 2,
      max: 12,
      step: 0.1,
    },
    {
      key: "dust",
      label: "Dust density",
      type: "slider",
      min: 0,
      max: 600,
      step: 10,
    },
    { key: "staticPreview", label: "Static preview", type: "switch" },
    { key: "videoSample", label: "Video sample", type: "switch" },
  ],
  render: (config) => (
    <HallwayGallery
      items={config.videoSample ? mixedItems : items}
      reflectionOpacity={config.reflection}
      spacing={config.spacing}
      dustCount={config.dust}
      staticPreview={config.staticPreview}
      className="h-full w-full min-h-0"
    />
  ),
  code: (config) => {
    const itemLines = config.videoSample
      ? `  { src: "/work/cobalt-pool.webp", alt: "Cobalt Pool" },
  {
    type: "video" as const,
    src: "/work/studio-reel.mp4",
    poster: "/work/studio-reel.webp",
    alt: "Studio reel",
  },
  { src: "/work/amber-dunes.webp", alt: "Amber Dunes" },`
      : `  { src: "/work/cobalt-pool.webp", alt: "Cobalt Pool" },
  { src: "/work/amber-dunes.webp", alt: "Amber Dunes" },
  { src: "/work/ivory-arches.webp", alt: "Ivory Arches" },`;
    return `import { HallwayGallery } from "@/components/ui/hallway-gallery"

const items = [
${itemLines}
]

<HallwayGallery
  items={items}
  reflectionOpacity={${config.reflection}}
  spacing={${config.spacing}}
  dustCount={${config.dust}}${config.staticPreview ? "\n  staticPreview" : ""}
/>`;
  },
  intro:
    "Tune the mirror floor, corridor spacing, and dust. Personalization updates both the preview and usage snippet.",
});
