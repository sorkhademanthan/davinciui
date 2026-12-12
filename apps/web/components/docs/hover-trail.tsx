import { DocsPageLayout } from "@/components/docs-page-layout";
import {
  HoverTrailPlayground,
  HoverTrailPersonalizePanel,
} from "@/components/docs/previews/playgrounds/hover-trail";
import { readComponentSource } from "@/lib/source-code";

const defaultCode = `import { HoverTrail } from "@/components/ui/hover-trail"

const images = [
  "/images/editorial-01.jpg",
  "/images/editorial-02.jpg",
  "/images/editorial-03.jpg",
  "/images/editorial-04.jpg",
]

<HoverTrail images={images} rotationMode="pattern">
  <span className="font-mono text-5xl font-bold">DAVINCIUI</span>
</HoverTrail>`;

const usageCode = `"use client"

import { HoverTrail } from "@/components/ui/hover-trail"

const images = [
  "/images/editorial-01.jpg",
  "/images/editorial-02.jpg",
  "/images/editorial-03.jpg",
  "/images/editorial-04.jpg",
  "/images/editorial-05.jpg",
  "/images/editorial-06.jpg",
]

export default function Hero() {
  return (
    <section className="relative h-[600px] w-full overflow-hidden bg-[#f7f6f3]">
      <HoverTrail
        images={images}
        rotationMode="pattern"
        imageSize={150}
        spacing={40}
        maxTrailCount={40}
        lifetime={900}
        fadeOutStart={0.6}
        className="absolute inset-0"
      >
        <h1 className="select-none font-mono text-6xl font-bold tracking-[-0.045em] text-zinc-950">
          DAVINCIUI
        </h1>
      </HoverTrail>
    </section>
  )
}`;

export async function HoverTrailDocs() {
  const sourceCode =
    (await readComponentSource("hover-trail")) ||
    "// Unable to load source code";

  return (
    <DocsPageLayout
      hideExamples
      fullWidthPreview
      unstyledPreview
      title="Hover Trail"
      description="Pointer movement leaves a ribbon of photographed stills, each one rotated, faded, and stacked just above the last. It reads like a contact sheet dragged through the air — fast flicks stay connected, slow passes drop images on a measured beat."
      preview={<HoverTrailPlayground />}
      personalizeContent={<HoverTrailPersonalizePanel />}
      previewCode={defaultCode}
      usageCode={usageCode}
      installPackageName="hover-trail"
      installSourceCode={sourceCode}
      installSourceFilename="components/ui/hover-trail.tsx"
      usageNote={
        <p className="text-sm leading-6 text-muted-foreground">
          Images emit every{" "}
          <code className="font-mono text-[13px]">spacing</code> pixels of real
          pointer travel, interpolated between samples, so fast movement never
          leaves gaps. The reference Pattern sequence rotates each image by an
          extra{" "}
          <code className="font-mono text-[13px]">15°</code> and wraps every 24,
          while{" "}
          <code className="font-mono text-[13px]">rotationMode</code> switches
          to random, velocity, wave, continuous, or upright. The image layer is
          marked{" "}
          <code className="font-mono text-[13px]">aria-hidden</code> and never
          intercepts clicks; motion is suppressed when{" "}
          <code className="font-mono text-[13px]">prefers-reduced-motion</code>{" "}
          is set unless you opt out.
        </p>
      }
      props={[
        { name: "images", type: "string[]", description: "Image sources cycled in shuffled order so repeats never sit next to each other. Required." },
        { name: "children", type: "ReactNode", description: "Content centred above the trail. It remains interactive." },
        { name: "className", type: "string", description: "Classes applied to the root canvas." },
        { name: "imageClassName", type: "string", description: "Classes applied to every trail image element." },
        { name: "imageSize", type: "number", default: "150", description: "Base square size in px. Scales down with the container on narrow screens." },
        { name: "aspectRatio", type: "number | string", default: "1", description: "Width / height ratio as a number or a CSS-style string such as \"4 / 5\"." },
        { name: "spacing", type: "number", default: "40", description: "Pointer travel in px between emitted images. Fractional steps are interpolated." },
        { name: "maxTrailCount", type: "number", default: "40", description: "Hard cap on live images; the oldest is recycled first." },
        { name: "lifetime", type: "number", default: "900", description: "Total lifetime of an image in ms." },
        { name: "fadeInDuration", type: "number", default: "80", description: "Opacity fade-in duration in ms." },
        { name: "fadeOutStart", type: "number", default: "0.6", description: "Fraction of the lifetime that stays opaque before fading, 0 to 1." },
        { name: "rotationMode", type: '"none" | "random" | "pattern" | "velocity" | "wave" | "continuous"', default: '"pattern"', description: "How each image is rotated. Pattern is the reference behaviour." },
        { name: "rotationRange", type: "number", default: "30", description: "Maximum absolute angle for random mode, in degrees." },
        { name: "rotationPattern", type: "number[]", default: "0, 15, … 345", description: "Deterministic angle sequence for pattern mode. Defaults to 24 steps of 15 degrees." },
        { name: "rotationSpeed", type: "number", default: "45", description: "Spin speed for continuous mode, in degrees per second." },
        { name: "waveAmplitude", type: "number", default: "24", description: "Sinusoidal amplitude for wave mode, in degrees." },
        { name: "waveFrequency", type: "number", default: "0.55", description: "Sinusoidal frequency for wave mode, in radians per emission." },
        { name: "scaleMin", type: "number", default: "1", description: "Minimum base scale assigned at emission." },
        { name: "scaleMax", type: "number", default: "1", description: "Maximum base scale assigned at emission." },
        { name: "fadeScale", type: "number", default: "0.5", description: "Final scale multiplier at the end of the fade, 0 to 1." },
        { name: "blurAmount", type: "number", default: "5", description: "Maximum exit blur in px." },
        { name: "magneticStrength", type: "number", default: "0", description: "Subtle pull of the trail toward the live cursor, 0 to 1." },
        { name: "jitter", type: "number", default: "0", description: "Random position jitter at emission, in px." },
        { name: "offsetX", type: "number", default: "0", description: "Horizontal emission offset in px." },
        { name: "offsetY", type: "number", default: "0", description: "Vertical emission offset in px." },
        { name: "tintColor", type: "string", description: "Optional colour overlay drawn on every image." },
        { name: "tintOpacity", type: "number", default: "0", description: "Overlay opacity, 0 to 1." },
        { name: "borderRadius", type: "number", default: "4", description: "Image corner radius in px." },
        { name: "enabled", type: "boolean", default: "true", description: "Turn emission on or off. Existing images still fade out." },
        { name: "respectReducedMotion", type: "boolean", default: "true", description: "Suppress the trail when prefers-reduced-motion is set." },
        { name: "backgroundColor", type: "string", description: "Canvas background. Transparent by default." },
        { name: "entranceScale", type: "number", default: "0.8", description: "Scale at emission, animating to 1." },
        { name: "entranceDuration", type: "number", default: "360", description: "Entrance duration in ms, eased out." },
      ]}
    />
  );
}
