import { DocsPageLayout } from "@/components/docs-page-layout";
import {
  ParticleMorphPlayground,
  ParticleMorphPersonalizePanel,
} from "@/components/docs/previews/playgrounds/particle-morph";
import { readComponentSource } from "@/lib/source-code";

const defaultCode = `import { ParticleMorph } from "@/components/ui/particle-morph"

<div className="h-[600px] w-full">
  <ParticleMorph initialShape="sphere" colorPreset="gold" />
</div>`;

const usageCode = `"use client"

import { useRef } from "react"
import {
  ParticleMorph,
  type ParticleMorphHandle,
} from "@/components/ui/particle-morph"

export default function Hero() {
  const morph = useRef<ParticleMorphHandle>(null)

  return (
    <main className="relative h-screen w-full">
      <ParticleMorph
        ref={morph}
        initialShape="sphere"
        colorPreset="gold"
        morphDuration={3000}
        onShapeChange={(shape) => console.log(shape)}
      />
      <button
        type="button"
        onClick={() => morph.current?.nextShape()}
        className="absolute bottom-6 left-1/2 -translate-x-1/2"
      >
        Morph
      </button>
    </main>
  )
}`;

export async function ParticleMorphDocs() {
  const sourceCode =
    (await readComponentSource("particle-morph")) ||
    "// Unable to load source code";

  return (
    <DocsPageLayout
      hideExamples
      fullWidthPreview
      unstyledPreview
      title="Particle Morph"
      description="A dense cloud of glowing particles that flows between a sphere, cube, pyramid, torus, galaxy, and wave. Every transition follows a curved arc with swirl, dispersion, and a bright bloom, and the whole scene responds to click, keyboard, and wheel."
      preview={<ParticleMorphPlayground />}
      personalizeContent={<ParticleMorphPersonalizePanel />}
      previewCode={defaultCode}
      installPackageName="particle-morph"
      installDependencies="three"
      installSourceCode={sourceCode}
      installSourceFilename="components/ui/particle-morph.tsx"
      usageCode={usageCode}
      usageNote={
        <p className="text-sm leading-6 text-muted-foreground">
          The stage fills its nearest sized parent, so give it a height. Click,
          tap, <kbd>Enter</kbd>, <kbd>Space</kbd>, or <kbd>ArrowRight</kbd>{" "}
          advances to the next formation; <kbd>ArrowLeft</kbd> goes back and the
          wheel zooms. Prefer the{" "}
          <code className="font-mono text-[13px]">shape</code> prop or the
          imperative handle when you want to drive it from your own controls.
          Set <code className="font-mono text-[13px]">theme</code> to{" "}
          <code className="font-mono text-[13px]">"light"</code>,{" "}
          <code className="font-mono text-[13px]">"dark"</code>, or{" "}
          <code className="font-mono text-[13px]">"system"</code> to follow the
          surrounding page theme.
        </p>
      }
      props={[
        {
          name: "initialShape",
          type: '"sphere" | "cube" | "pyramid" | "torus" | "galaxy" | "wave"',
          default: '"sphere"',
          description: "Formation shown on first paint.",
        },
        {
          name: "theme",
          type: '"light" | "dark" | "system"',
          default: '"system"',
          description:
            "Follow the surrounding page theme, or force a colour scheme.",
        },
        {
          name: "shapes",
          type: "ParticleShape[]",
          default: '["sphere", "cube", "pyramid", "torus", "galaxy", "wave"]',
          description: "Cycle order used by click, keyboard, and autoplay.",
        },
        {
          name: "shape",
          type: "ParticleShape",
          description:
            "Controlled formation. When set, changing it morphs the scene.",
        },
        {
          name: "particleCount",
          type: "number",
          default: "32000",
          description: "Number of particles. Higher is denser and costlier.",
        },
        {
          name: "particleSize",
          type: "number",
          default: "0.011",
          description: "Global point-size multiplier.",
        },
        {
          name: "particleSizeVariation",
          type: "number",
          default: "1",
          description: "How strongly individual particle sizes vary, 0 to 1.5.",
        },
        {
          name: "morphDuration",
          type: "number",
          default: "3000",
          description: "Transition length in milliseconds.",
        },
        {
          name: "morphDispersion",
          type: "number",
          default: "1.4",
          description: "How far particles spread during the middle of a morph.",
        },
        {
          name: "swirlStrength",
          type: "number",
          default: "1.65",
          description: "Rotational strength applied along the morph arc.",
        },
        {
          name: "idleNoiseStrength",
          type: "number",
          default: "0.004",
          description: "Idle particle drift amplitude.",
        },
        {
          name: "morphNoiseStrength",
          type: "number",
          default: "0.34",
          description: "Mid-morph organic drift amplitude.",
        },
        {
          name: "noiseFrequency",
          type: "number",
          default: "1.3",
          description: "Noise spatial frequency.",
        },
        {
          name: "noiseSpeed",
          type: "number",
          default: "0.25",
          description: "Noise temporal speed.",
        },
        {
          name: "colorPreset",
          type: '"gold" | "ice" | "purple" | "emerald" | "white" | "custom"',
          default: '"gold"',
          description: "Built-in colour palette.",
        },
        {
          name: "primaryColor",
          type: "string",
          description: "Override for the main particle colour.",
        },
        {
          name: "secondaryColor",
          type: "string",
          description: "Override for the outer/warm particle colour.",
        },
        {
          name: "highlightColor",
          type: "string",
          description: "Override for the brightest particle colour.",
        },
        {
          name: "backgroundColor",
          type: "string",
          description:
            "Canvas background colour. Defaults to the resolved theme background.",
        },
        {
          name: "glowIntensity",
          type: "number",
          default: "0.8",
          description: "Bloom strength.",
        },
        {
          name: "bloomRadius",
          type: "number",
          default: "0.25",
          description: "Bloom spread.",
        },
        {
          name: "bloomThreshold",
          type: "number",
          default: "0.55",
          description: "Luminance threshold that starts blooming.",
        },
        {
          name: "autoRotate",
          type: "boolean",
          default: "true",
          description: "Orbit the camera slowly while idle.",
        },
        {
          name: "rotationSpeed",
          type: "number",
          default: "0.12",
          description: "Camera orbit speed in radians per second.",
        },
        {
          name: "cameraDistance",
          type: "number",
          default: "8.5",
          description: "Initial camera distance from the formation.",
        },
        {
          name: "cameraFov",
          type: "number",
          default: "45",
          description: "Camera field of view in degrees.",
        },
        {
          name: "enableZoom",
          type: "boolean",
          default: "true",
          description: "Allow wheel/trackpad zoom inside the stage.",
        },
        {
          name: "zoomSensitivity",
          type: "number",
          default: "0.0012",
          description: "Wheel zoom sensitivity.",
        },
        {
          name: "minCameraDistance",
          type: "number",
          default: "1.4",
          description: "Closest camera distance.",
        },
        {
          name: "maxCameraDistance",
          type: "number",
          default: "18",
          description: "Farthest camera distance.",
        },
        {
          name: "enableClickMorph",
          type: "boolean",
          default: "true",
          description: "Click/tap morphs to the next formation.",
        },
        {
          name: "enablePointerInteraction",
          type: "boolean",
          default: "false",
          description:
            "Enable a subtle pointer repulsion inside the formation.",
        },
        {
          name: "pointerStrength",
          type: "number",
          default: "0.35",
          description: "Pointer repulsion strength.",
        },
        {
          name: "showStarfield",
          type: "boolean",
          default: "true",
          description: "Render the background starfield.",
        },
        {
          name: "starCount",
          type: "number",
          default: "1000",
          description: "Number of background stars.",
        },
        {
          name: "starOpacity",
          type: "number",
          description:
            "Background star opacity. Defaults to 0.32 in dark and 0.12 in light.",
        },
        {
          name: "autoplay",
          type: "boolean",
          default: "false",
          description: "Advance formations automatically.",
        },
        {
          name: "autoplayInterval",
          type: "number",
          default: "5200",
          description: "Milliseconds between autoplay morphs.",
        },
        {
          name: "showStatus",
          type: "boolean",
          default: "true",
          description: "Show the formation status in the caption bar below the stage.",
        },
        {
          name: "showInstructions",
          type: "boolean",
          default: "true",
          description:
            "Show the zoom instruction in the caption bar below the stage.",
        },
        {
          name: "maxDpr",
          type: "number",
          default: "1.75",
          description: "Upper bound for device pixel ratio.",
        },
        {
          name: "respectReducedMotion",
          type: "boolean",
          default: "true",
          description:
            "Honour prefers-reduced-motion by shortening and calming morphs.",
        },
        {
          name: "onShapeChange",
          type: "(shape: ParticleShape) => void",
          description: "Fired whenever the active formation changes.",
        },
        {
          name: "onMorphStart",
          type: "(from: ParticleShape, to: ParticleShape) => void",
          description: "Fired when a morph begins.",
        },
        {
          name: "onMorphComplete",
          type: "(shape: ParticleShape) => void",
          description: "Fired when a morph settles.",
        },
      ]}
    />
  );
}
