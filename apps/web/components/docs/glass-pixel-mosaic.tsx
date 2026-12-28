import { DocsPageLayout } from "@/components/docs-page-layout";
import { DemoFrame } from "@/components/docs/previews/demo-frame";
import { readComponentSource } from "@/lib/source-code";
const usage = `import { GlassPixelMosaic } from "@/components/ui/glass-pixel-mosaic"

export function Showcase() {
  return <section style={{height:480}}>
    <GlassPixelMosaic src="/work/silk.webp" mode="liquid"
      tileSize={17} bloom={0.7} alt="Saffron silk in studio light" />
  </section>
}`;
export async function GlassPixelMosaicDocs() {
  return (
    <DocsPageLayout
      title="Glass Pixel Mosaic"
      description="Turn a photograph or film into a field of beveled glass tiles. Sweep across the surface to bend the light and leave a fading wake."
      fullWidthPreview
      hideDefaultPreviewVariant
      hideExamples
      preview={
        <DemoFrame
          src="/demo/glass-pixel-mosaic"
          title="Interactive glass mosaic"
          fill
        />
      }
      previewCode={usage}
      usageCode={usage}
      installPackageName="glass-pixel-mosaic"
      installSourceFilename="components/ui/glass-pixel-mosaic.tsx"
      installSourceCode={
        (await readComponentSource("glass-pixel-mosaic")) ?? ""
      }
      props={[
        {
          name: "src / mediaType / poster / alt",
          type: "string",
          description:
            "Image or video URL, media type (image or video), optional video poster, and accessible description. Omit src for the built-in optical study. Remote media needs CORS for shader rendering.",
        },
        {
          name: "fit / livePreview",
          type: "'cover' | 'contain' / boolean",
          description:
            "Crop to fill or fit the full frame. Disable livePreview to show the source directly.",
        },
        {
          name: "mode",
          type: "'liquid' | 'kinetic' | 'pulse' | 'static'",
          description:
            "Sweep for ripples, tilt tile faces, illuminate concentric waves, or hold the glass still.",
        },
        {
          name: "tileSize / grout / bevel / refraction",
          type: "number",
          description:
            "Set tile pitch and seam width in CSS pixels, bevel strength and optical displacement.",
        },
        {
          name: "bloom / trailLength / trailAngle / grain",
          type: "number",
          description:
            "Adjust spill light, wake decay time in seconds, wake rotation in degrees, and grain strength.",
        },
        {
          name: "cursorRadius / force / prism / waveSpeed",
          type: "number",
          description:
            "Interaction radius in CSS pixels, response strength, RGB separation in pixels and wave speed multiplier.",
        },
        {
          name: "tint / background",
          type: "string",
          description:
            "Hex colors for optional luminance tint and grout or letterbox background. Omit tint to preserve source colors.",
        },
      ]}
    />
  );
}
