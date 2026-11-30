"use client";

import {createComponentPlayground} from "@/components/docs/previews/generic-playground";

type Config = Record<string, unknown>;

function Noop() {
  return null;
}

function iframeSource(slug: string, config: Config) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(config)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `/demo/${slug}?${query}` : `/demo/${slug}`;
}

// ─── Curved Inline Type ─────────────────────────────────────────────────────

export const {
  Preview: CurvedInlineTypePlayground,
  PersonalizePanel: CurvedInlineTypePersonalizePanel,
} = createComponentPlayground({
  slug: "curved-inline-type",
  component: Noop,
  componentName: "CurvedInlineType",
  defaults: {
    sweepDeg: 260,
    ringHeight: 0.8,
    ringDepth: 1.25,
    perspective: 1200,
    textRotation: 1.15,
    fadeExponent: 1.5,
    minOpacity: 0.06,
    blurAmount: 3,
    mediaHeight: 0.9,
    mediaWidth: 1.035,
    mediaRadius: 10,
    mediaFit: "cover",
    gap: 0.05,
    scrollLength: "400vh",
    direction: "forward",
    mapping: "live",
    sweepFrom: -140,
    sweepTo: 140,
  },
  fields: [
    {
      key: "sweepDeg",
      label: "Sweep",
      type: "slider",
      min: 60,
      max: 480,
      step: 5,
      unit: "°",
      section: "Drum",
    },
    {
      key: "ringHeight",
      label: "Ring Height",
      type: "slider",
      min: 0.2,
      max: 2,
      step: 0.05,
      section: "Drum",
    },
    {
      key: "ringDepth",
      label: "Ring Depth",
      type: "slider",
      min: 0.2,
      max: 3,
      step: 0.05,
      section: "Drum",
    },
    {
      key: "textRotation",
      label: "Text Rotation",
      type: "slider",
      min: 0,
      max: 3,
      step: 0.05,
      section: "Drum",
    },
    {
      key: "minOpacity",
      label: "Min Opacity",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
      section: "Fade",
    },
    {
      key: "blurAmount",
      label: "Blur",
      type: "slider",
      min: 0,
      max: 12,
      step: 0.5,
      unit: "px",
      section: "Fade",
    },
    {
      key: "fadeExponent",
      label: "Fade Exponent",
      type: "slider",
      min: 0.5,
      max: 4,
      step: 0.1,
      section: "Fade",
    },
    {
      key: "mediaHeight",
      label: "Media Height",
      type: "slider",
      min: 0.2,
      max: 2,
      step: 0.05,
      section: "Media",
    },
    {
      key: "mediaWidth",
      label: "Media Width",
      type: "slider",
      min: 0.2,
      max: 2,
      step: 0.05,
      section: "Media",
    },
    {
      key: "mediaRadius",
      label: "Media Radius",
      type: "slider",
      min: 0,
      max: 48,
      step: 1,
      unit: "px",
      section: "Media",
    },
    {
      key: "mediaFit",
      label: "Media Fit",
      type: "select",
      options: [
        { label: "Cover", value: "cover" },
        { label: "Contain", value: "contain" },
      ],
      section: "Media",
    },
    {
      key: "scrollLength",
      label: "Scroll Length",
      type: "text",
      section: "Scroll",
    },
    {
      key: "direction",
      label: "Direction",
      type: "select",
      options: [
        { label: "Forward", value: "forward" },
        { label: "Reverse", value: "reverse" },
      ],
      section: "Scroll",
    },
    {
      key: "mapping",
      label: "Mapping",
      type: "select",
      options: [
        { label: "Live", value: "live" },
        { label: "Spec", value: "spec" },
      ],
      section: "Scroll",
    },
  ],
  stageClassName: "min-h-[620px]",
  iframeSrc: (config) => iframeSource("curved-inline-type", config as Config),
  iframeTitle: "Curved Inline Type demo",
  intro: "Tune the drum geometry, fade falloff, and scroll length.",
});

// ─── Scroll Reveal Image ────────────────────────────────────────────────────

export const {
  Preview: ScrollRevealImagePlayground,
  PersonalizePanel: ScrollRevealImagePersonalizePanel,
} = createComponentPlayground({
  slug: "scroll-reveal-image",
  component: Noop,
  componentName: "ScrollRevealImage",
  defaults: {
    sectionHeight: "300vh",
    imageWidth: "clamp(15rem, 30vw, 38rem)",
    imageHeight: "clamp(22rem, 78vh, 52rem)",
    borderRadius: "0rem",
    backgroundScale: 1.08,
    imageScale: 1.04,
    scrub: 0.18,
  },
  fields: [
    {
      key: "sectionHeight",
      label: "Section Height",
      type: "text",
      section: "Scroll",
    },
    {
      key: "imageWidth",
      label: "Image Width",
      type: "text",
      section: "Layout",
    },
    {
      key: "imageHeight",
      label: "Image Height",
      type: "text",
      section: "Layout",
    },
    {
      key: "borderRadius",
      label: "Border Radius",
      type: "text",
      section: "Layout",
    },
    {
      key: "backgroundScale",
      label: "Background Scale",
      type: "slider",
      min: 1,
      max: 1.5,
      step: 0.01,
      section: "Motion",
    },
    {
      key: "imageScale",
      label: "Image Scale",
      type: "slider",
      min: 1,
      max: 1.4,
      step: 0.01,
      section: "Motion",
    },
    {
      key: "scrub",
      label: "Scrub",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
      section: "Motion",
    },
  ],
  stageClassName: "min-h-[620px]",
  iframeSrc: (config) => iframeSource("scroll-reveal-image", config as Config),
  iframeTitle: "Scroll Reveal Image demo",
  intro: "Adjust the sticky image dimensions, scaling, and scrub smoothing.",
});

// ─── Scroll Timeline ────────────────────────────────────────────────────────

export const {
  Preview: ScrollTimelinePlayground,
  PersonalizePanel: ScrollTimelinePersonalizePanel,
} = createComponentPlayground({
  slug: "scroll-timeline",
  component: Noop,
  componentName: "ScrollTimeline",
  defaults: {
    scrollPerItem: 100,
    rotationAmount: 82,
    yearSize: "clamp(9rem, 19vw, 20rem)",
    descriptionWidth: "min(28rem, 30vw)",
    easing: "smooth",
    viewportHeight: "100vh",
    smoothing: 0,
    disableAnimation: false,
    pauseWhenOffscreen: true,
  },
  fields: [
    {
      key: "scrollPerItem",
      label: "Scroll Per Item",
      type: "slider",
      min: 25,
      max: 300,
      step: 5,
      unit: "vh",
      section: "Scroll",
    },
    {
      key: "smoothing",
      label: "Smoothing",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
      section: "Scroll",
    },
    {
      key: "rotationAmount",
      label: "Year Rotation",
      type: "slider",
      min: 0,
      max: 180,
      step: 1,
      unit: "°",
      section: "Layout",
    },
    {
      key: "yearSize",
      label: "Year Size",
      type: "text",
      section: "Typography",
    },
    {
      key: "descriptionWidth",
      label: "Description Width",
      type: "text",
      section: "Typography",
    },
    {
      key: "easing",
      label: "Easing",
      type: "select",
      options: [
        { label: "Smooth", value: "smooth" },
        { label: "Linear", value: "linear" },
      ],
      section: "Motion",
    },
    {
      key: "viewportHeight",
      label: "Viewport Height",
      type: "text",
      section: "Layout",
    },
    {
      key: "disableAnimation",
      label: "Disable Animation",
      type: "switch",
      section: "Motion",
    },
    {
      key: "pauseWhenOffscreen",
      label: "Pause Offscreen",
      type: "switch",
      section: "Performance",
    },
  ],
  stageClassName: "min-h-[620px]",
  iframeSrc: (config) => iframeSource("scroll-timeline", config as Config),
  iframeTitle: "Scroll Timeline demo",
  intro: "Tune the pinned scroll distance, year rotation, and easing.",
});

// ─── Stacked Scroll Gallery ─────────────────────────────────────────────────

export const {
  Preview: StackedScrollGalleryPlayground,
  PersonalizePanel: StackedScrollGalleryPersonalizePanel,
} = createComponentPlayground({
  slug: "stacked-scroll-gallery",
  component: Noop,
  componentName: "StackedScrollGallery",
  defaults: {
    viewportHeight: "100vh",
    scrollDistancePerItem: 100,
    previewHeight: 44,
    radius: 20,
    fit: "cover",
    position: "50% 50%",
    smoothing: 0.14,
    easing: "linear",
    dimming: true,
    dimStrength: 0.3,
    enabled: true,
    pauseOffscreenVideos: true,
    gutter: 22,
  },
  fields: [
    {
      key: "scrollDistancePerItem",
      label: "Scroll Per Item",
      type: "slider",
      min: 25,
      max: 300,
      step: 5,
      unit: "vh",
      section: "Scroll",
    },
    {
      key: "smoothing",
      label: "Smoothing",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
      section: "Scroll",
    },
    {
      key: "viewportHeight",
      label: "Viewport Height",
      type: "text",
      section: "Layout",
    },
    {
      key: "previewHeight",
      label: "Preview Height",
      type: "slider",
      min: 0,
      max: 160,
      step: 2,
      unit: "px",
      section: "Layout",
    },
    {
      key: "radius",
      label: "Corner Radius",
      type: "slider",
      min: 0,
      max: 48,
      step: 1,
      unit: "px",
      section: "Layout",
    },
    {
      key: "gutter",
      label: "Gutter",
      type: "slider",
      min: 0,
      max: 80,
      step: 2,
      unit: "px",
      section: "Layout",
    },
    {
      key: "fit",
      label: "Media Fit",
      type: "select",
      options: [
        { label: "Cover", value: "cover" },
        { label: "Contain", value: "contain" },
        { label: "Fill", value: "fill" },
      ],
      section: "Media",
    },
    {
      key: "position",
      label: "Focal Point",
      type: "text",
      section: "Media",
    },
    {
      key: "easing",
      label: "Easing",
      type: "select",
      options: [
        { label: "Linear", value: "linear" },
        { label: "Ease In Out", value: "easeInOut" },
      ],
      section: "Motion",
    },
    {
      key: "dimming",
      label: "Dimming",
      type: "switch",
      section: "Motion",
    },
    {
      key: "dimStrength",
      label: "Dim Strength",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
      section: "Motion",
    },
    {
      key: "enabled",
      label: "Enabled",
      type: "switch",
      section: "Motion",
    },
    {
      key: "pauseOffscreenVideos",
      label: "Pause Offscreen Videos",
      type: "switch",
      section: "Performance",
    },
  ],
  stageClassName: "min-h-[620px]",
  iframeSrc: (config) => iframeSource("stacked-scroll-gallery", config as Config),
  iframeTitle: "Stacked Scroll Gallery demo",
  intro: "Adjust the stack depth, preview strip, and dim behavior.",
});
