"use client";

import { FluidParticleText } from "@workspace/ui/components/fluid-particle-text";
import { createComponentPlayground } from "@/components/docs/previews/generic-playground";
import { usePreviewFullscreen } from "@/components/docs-preview-wrapper";

const {
  Preview: FluidParticleTextBasePlayground,
  PersonalizePanel: FluidParticleTextPersonalizePanel,
} = createComponentPlayground({
  slug: "fluid-particle-text",
  component: FluidParticleText as unknown as React.ComponentType<
    Record<string, unknown>
  >,
  componentName: "FluidParticleText",
  defaults: {
    text: "INK",
    preset: "showcase",
    color: "#000000",
    background: "#ffffff",
    outline: false,
    strokeWidth: 0,
    fillOpacity: 1,
    particleSize: 1.35,
    particleShape: "square",
    interactionRadius: 110,
    advectionStrength: 2.5,
    pressureStrength: 0.3,
    shearStrength: 0.3,
    homeStrength: 9.5,
    damping: 4.6,
  },
  fields: [
    {
      key: "text",
      label: "Text",
      type: "text",
      maxLength: 24,
      section: "Content",
    },
    {
      key: "preset",
      label: "Physics Preset",
      type: "select",
      options: [
        { label: "Default", value: "default" },
        { label: "Showcase", value: "showcase" },
        { label: "Reference 404", value: "reference404" },
      ],
      section: "Content",
    },
    { key: "color", label: "Particle Color", type: "color", section: "Ink" },
    { key: "background", label: "Background", type: "color", section: "Ink" },
    { key: "outline", label: "Outline", type: "switch", section: "Ink" },
    {
      key: "strokeWidth",
      label: "Stroke Width",
      type: "slider",
      min: 0,
      max: 8,
      step: 0.25,
      section: "Ink",
    },
    {
      key: "fillOpacity",
      label: "Fill Opacity",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
      section: "Ink",
    },
    {
      key: "particleSize",
      label: "Particle Size",
      type: "slider",
      min: 0.5,
      max: 6,
      step: 0.05,
      section: "Particles",
    },
    {
      key: "particleShape",
      label: "Particle Shape",
      type: "select",
      options: [
        { label: "Square", value: "square" },
        { label: "Circle", value: "circle" },
      ],
      section: "Particles",
    },
    {
      key: "interactionRadius",
      label: "Interaction Radius",
      type: "slider",
      min: 20,
      max: 300,
      step: 5,
      section: "Physics",
    },
    {
      key: "advectionStrength",
      label: "Advection",
      type: "slider",
      min: 0,
      max: 6,
      step: 0.1,
      section: "Physics",
    },
    {
      key: "pressureStrength",
      label: "Pressure",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
      section: "Physics",
    },
    {
      key: "shearStrength",
      label: "Shear",
      type: "slider",
      min: 0,
      max: 1,
      step: 0.01,
      section: "Physics",
    },
    {
      key: "homeStrength",
      label: "Home Spring",
      type: "slider",
      min: 0,
      max: 20,
      step: 0.5,
      section: "Physics",
    },
    {
      key: "damping",
      label: "Damping",
      type: "slider",
      min: 0.5,
      max: 12,
      step: 0.1,
      section: "Physics",
    },
  ],
  fixedProps: { padding: 0.08 },
  elementClassName: "h-full w-full",
  stageClassName: "bg-white",
  codeExtras: "  padding={0.16}",
  intro:
    "Personalize the particle type, ink, and physics. Move across the preview to displace the field.",
});

/**
 * In fullscreen the fit-to-stage scaling would stretch the word edge to edge,
 * so the word is inset further while the preview is expanded.
 */
export { FluidParticleTextPersonalizePanel };

export function FluidParticleTextPlayground(props: {
  extraProps?: Record<string, unknown>;
  className?: string;
}) {
  const isFullscreen = usePreviewFullscreen();
  return (
    <FluidParticleTextBasePlayground
      className={props.className}
      extraProps={{
        ...props.extraProps,
        padding: isFullscreen ? 0.2 : 0.11,
      }}
    />
  );
}
