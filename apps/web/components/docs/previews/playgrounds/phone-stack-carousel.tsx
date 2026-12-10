"use client";

import * as React from "react";
import {
  PhoneStackCarousel,
  PHONE_STACK_DEFAULT_SLIDES,
} from "@workspace/ui/components/phone-stack-carousel";
import { createComponentPlayground } from "@/components/docs/previews/generic-playground";

type StageProps = Record<string, unknown>;

function PhoneStackStage(props: StageProps) {
  return (
    <div className="relative h-full min-h-[640px] w-full overflow-hidden bg-white dark:bg-zinc-950">
      <PhoneStackCarousel slides={PHONE_STACK_DEFAULT_SLIDES} {...props} />
    </div>
  );
}

export const {
  Preview: PhoneStackCarouselPlayground,
  PersonalizePanel: PhoneStackCarouselPersonalizePanel,
} = createComponentPlayground({
  slug: "phone-stack-carousel",
  component: PhoneStackStage as React.ComponentType<StageProps>,
  componentName: "PhoneStackCarousel",
  defaults: {
    phoneFinish: "graphite",
    autoplay: true,
    autoplayInterval: 3500,
    wheelNavigation: true,
    showDotGrid: true,
    showHalo: true,
    visibleSideCards: 3,
    sideCardBrightness: 1,
    cardOverlap: 0.2325,
    cardDepth: 0.08,
    cardScale: 1.2,
    transition: "liquid",
    sideVideoMode: "play",
    springStiffness: 190,
  },
  fields: [
    {
      key: "phoneFinish",
      label: "Phone finish",
      type: "select",
      section: "Phone",
      options: [
        { label: "Obsidian", value: "obsidian" },
        { label: "Graphite", value: "graphite" },
        { label: "Ink", value: "ink" },
        { label: "Silver", value: "silver" },
      ],
    },
    {
      key: "visibleSideCards",
      label: "Visible side cards",
      type: "slider",
      min: 1,
      max: 4,
      step: 1,
      section: "Stack",
    },
    {
      key: "cardScale",
      label: "Card size",
      type: "slider",
      min: 1,
      max: 1.5,
      step: 0.01,
      section: "Stack",
    },
    {
      key: "cardOverlap",
      label: "Card overlap",
      type: "slider",
      min: 0.05,
      max: 0.45,
      step: 0.005,
      section: "Stack",
    },
    {
      key: "cardDepth",
      label: "Depth shrink",
      type: "slider",
      min: 0,
      max: 0.16,
      step: 0.005,
      section: "Stack",
    },
    {
      key: "sideCardBrightness",
      label: "Side brightness",
      type: "slider",
      min: 0.5,
      max: 1.05,
      step: 0.01,
      section: "Stack",
    },
    {
      key: "transition",
      label: "Screen transition",
      type: "select",
      section: "Motion",
      options: [
        { label: "Liquid", value: "liquid" },
        { label: "Fade", value: "fade" },
      ],
    },
    {
      key: "sideVideoMode",
      label: "Side videos",
      type: "select",
      section: "Motion",
      options: [
        { label: "Play", value: "play" },
        { label: "Paused", value: "paused" },
        { label: "Poster", value: "poster" },
      ],
    },
    {
      key: "springStiffness",
      label: "Spring stiffness",
      type: "slider",
      min: 100,
      max: 300,
      step: 5,
      section: "Motion",
    },
    { key: "autoplay", label: "Autoplay", type: "switch", section: "Playback" },
    {
      key: "autoplayInterval",
      label: "Autoplay interval",
      type: "slider",
      min: 1800,
      max: 6000,
      step: 100,
      unit: "ms",
      section: "Playback",
    },
    {
      key: "wheelNavigation",
      label: "Wheel navigation",
      type: "switch",
      section: "Playback",
    },
    {
      key: "showDotGrid",
      label: "Dot grid",
      type: "switch",
      section: "Backdrop",
    },
    {
      key: "showHalo",
      label: "Ambient halo",
      type: "switch",
      section: "Backdrop",
    },
  ],
  stageClassName: "min-h-[640px]",
  intro:
    "Drag, scroll, or use the arrow keys. The phone stays perfectly still while the stack behind it and the screen inside it move as one.",
});
