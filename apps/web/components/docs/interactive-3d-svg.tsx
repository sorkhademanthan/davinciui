import { DocsPageLayout } from "@/components/docs-page-layout";
import {
  Interactive3DSVGPlayground,
  Interactive3DSVGPersonalizePanel,
} from "@/components/docs/previews/playgrounds/interactive-3d-svg";
import { readComponentSource } from "@/lib/source-code";

const defaultCode = `import { Interactive3DSVG } from "@/components/ui/interactive-3d-svg"

<Interactive3DSVG
  svgUrl="/images/logo/davinci-logo.svg"
  ariaLabel="The Davinci mark as a holographic 3D object"
  className="h-full w-full"
/>`;

const usageCode = `import { Interactive3DSVG } from "@/components/ui/interactive-3d-svg"

export function DavinciMark() {
  return (
    <div className="h-[520px] w-full overflow-hidden rounded-2xl bg-[#000000]">
      <Interactive3DSVG
        svgUrl="/images/logo/davinci-logo.svg"
        className="h-full w-full"
        depth={0.18}
        iridescence={1.1}
        flowIntensity={0.2}
        chromaticAberration={0.4}
      />
    </div>
  )
}`;

export async function Interactive3DSVGDocs() {
  const sourceCode =
    (await readComponentSource("interactive-3d-svg")) ||
    "// Unable to load source code";

  return (
    <DocsPageLayout
      hideExamples
      title="Interactive 3D SVG"
      description="An interactive holographic liquid-glass object built from any SVG. The source is sampled in the browser, triangulated with hole support, extruded into real front, back, chamfer, and sidewall geometry, then rendered with a dependency-free WebGL2 material."
      fullWidthPreview
      preview={<Interactive3DSVGPlayground />}
      personalizeContent={<Interactive3DSVGPersonalizePanel />}
      previewCode={defaultCode}
      usageCode={usageCode}
      installPackageName="interactive-3d-svg"
      installSourceCode={sourceCode}
      installSourceFilename="components/ui/interactive-3d-svg.tsx"
      installationNote="The component is self-contained and has no runtime dependencies. Ship it with an SVG that uses filled geometry; strokes and embedded raster images are ignored."
      props={[
        {
          name: "svg",
          type: "string",
          description:
            "Inline SVG markup. Takes precedence over svgUrl; scripts and unsafe nodes are stripped before parsing.",
        },
        {
          name: "svgUrl",
          type: "string",
          description:
            "URL of an SVG file to fetch. Same-origin assets avoid CORS requirements. The component ships with the DavinciUI mark as its default.",
        },
        {
          name: "className",
          type: "string",
          description:
            "Classes applied to the outer stage. It fills its parent by default, so give the wrapper an explicit height.",
        },
        {
          name: "backgroundColor",
          type: "string",
          default: '"#000000"',
          description:
            "Opaque canvas colour. Hex, rgb, or hsl. Ignored when transparentBackground is true.",
        },
        {
          name: "transparentBackground",
          type: "boolean",
          default: "false",
          description:
            "Leaves the canvas transparent so the page shows through.",
        },
        {
          name: "scale",
          type: "number",
          default: "1",
          description:
            "Framing multiplier. 1 fits the resting silhouette; values above 1 zoom in.",
        },
        {
          name: "depth",
          type: "number",
          default: "0.32",
          description:
            "Extrusion depth in normalized mesh units (the logo's longest side is 1.6).",
        },
        {
          name: "bevelSize",
          type: "number",
          default: "0.006",
          description:
            "Chamfer size in normalized mesh units. 0 disables the chamfer.",
        },
        {
          name: "restingTilt",
          type: "[number, number, number]",
          default: "[-3, 10, 4]",
          description:
            "Resting camera tilt in degrees, applied as [pitch, yaw, roll].",
        },
        {
          name: "baseTint",
          type: "string",
          default: '"#8C8CA5"',
          description: "Neutral dark-glass tint. Hex, rgb, or hsl.",
        },
        {
          name: "opacity",
          type: "number",
          default: "0.72",
          description: "Overall surface opacity, 0–1.",
        },
        {
          name: "surfaceGrain",
          type: "number",
          default: "0.07",
          description: "Fine optical grain, 0–1.",
        },
        {
          name: "iridescence",
          type: "number",
          default: "0.85",
          description: "Iridescent colour strength, 0–2.",
        },
        {
          name: "iridescenceSpeed",
          type: "number",
          default: "0.35",
          description: "Iridescent flow speed multiplier.",
        },
        {
          name: "glowIntensity",
          type: "number",
          default: "0.18",
          description: "Localized bloom strength, 0–1.",
        },
        {
          name: "glowSpread",
          type: "number",
          default: "0.25",
          description: "Bloom radius, 0–1.",
        },
        {
          name: "chromaticAberration",
          type: "number",
          default: "0.3",
          description:
            "Screen-space RGB separation, 0–1 (mapped to roughly 0–5 CSS px).",
        },
        {
          name: "showOutline",
          type: "boolean",
          default: "true",
          description: "Draws a thin optical contour on the SVG silhouette.",
        },
        {
          name: "outlineColor",
          type: "string",
          default: '"#8FE9FF"',
          description: "Outline accent colour.",
        },
        {
          name: "outlineIntensity",
          type: "number",
          default: "0.4",
          description: "Outline strength, 0–1.",
        },
        {
          name: "flowIntensity",
          type: "number",
          default: "0.18",
          description:
            "GPU vertex displacement amplitude in normalized mesh units.",
        },
        {
          name: "flowSpeed",
          type: "number",
          default: "0.4",
          description: "Ambient surface flow speed multiplier.",
        },
        {
          name: "rippleStrength",
          type: "number",
          default: "0.12",
          description: "Pointer ripple displacement strength, 0–1.",
        },
        {
          name: "rippleFrequency",
          type: "number",
          default: "10",
          description:
            "Pointer ripple spatial frequency in radians per normalized unit.",
        },
        {
          name: "autoRotate",
          type: "boolean",
          default: "true",
          description:
            "Gentle autonomous sway around the resting pose (never spins fully away).",
        },
        {
          name: "spinRate",
          type: "number",
          default: "0.35",
          description: "Autonomous sway speed in radians per second.",
        },
        {
          name: "enableHover",
          type: "boolean",
          default: "true",
          description: "Smooth pointer-following tilt.",
        },
        {
          name: "enableDrag",
          type: "boolean",
          default: "true",
          description: "Click-drag, touch-drag 360° rotation with inertia.",
        },
        {
          name: "hoverSensitivity",
          type: "number",
          default: "0.4",
          description: "Hover tilt multiplier, 0–2.",
        },
        {
          name: "dragSensitivity",
          type: "number",
          default: "1",
          description: "Drag rotation multiplier, 0–3.",
        },
        {
          name: "damping",
          type: "number",
          default: "6",
          description:
            "Frame-rate-independent smoothing coefficient in inverse seconds. Lower is smoother and slower.",
        },
        {
          name: "dragFriction",
          type: "number",
          default: "2.4",
          description:
            "Drag inertia decay coefficient in inverse seconds. Lower glides longer.",
        },
        {
          name: "enableParticles",
          type: "boolean",
          default: "true",
          description:
            "Subtle volumetric particles around and inside the mesh.",
        },
        {
          name: "particleCount",
          type: "number",
          default: "300",
          description: "Maximum particle count.",
        },
        {
          name: "particleOpacity",
          type: "number",
          default: "0.15",
          description: "Particle opacity, 0–1.",
        },
        {
          name: "quality",
          type: '"light" | "balanced" | "high"',
          default: '"high"',
          description:
            "Rendering tier. High enables 4× MSAA, denser geometry, and richer noise.",
        },
        {
          name: "maxDpr",
          type: "number",
          default: "2",
          description: "Device-pixel-ratio cap.",
        },
        {
          name: "respectReducedMotion",
          type: "boolean",
          default: "true",
          description:
            "Follows prefers-reduced-motion: stops the continuous loop and renders one deliberate frame.",
        },
        {
          name: "pauseWhenOffscreen",
          type: "boolean",
          default: "true",
          description: "Stops the animation loop while the stage is offscreen.",
        },
        {
          name: "staticMode",
          type: "boolean",
          default: "false",
          description:
            "Renders once and only redraws for deliberate interaction or size changes.",
        },
        {
          name: "ariaLabel",
          type: "string",
          default: '"Interactive 3D logo"',
          description: "Accessible name for the stage.",
        },
        {
          name: "onError",
          type: "(error: Error) => void",
          description:
            "Called with parse, shader, or context errors. The static SVG fallback remains visible.",
        },
      ]}
      customizationNote="Geometry is rebuilt when depth, bevelSize, quality, particleCount, or enableParticles change. Material and motion props update uniforms in place without rebuilding the mesh."
    />
  );
}
