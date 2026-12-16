import { DocsPageLayout } from "@/components/docs-page-layout";
import { DemoFrame } from "@/components/docs/previews/demo-frame";
import { readComponentSource } from "@/lib/source-code";

const usage = `import { AsciiWake } from "@/components/ui/ascii-wake"

export default function ProjectLink() {
  return (
    <div style={{ height: 420 }}>
      <AsciiWake shape="butterfly" href="/work" label="Explore my work" />
    </div>
  )
}`;
export async function AsciiWakeDocs() {
  return (
    <DocsPageLayout
      title="ASCII Wake"
      description="Move across a dotted butterfly to leave a trail of zeros and ones. Click to send a ripple through its wings. Inspired by Till Janek’s ASCII Wake."
      fullWidthPreview
      hideDefaultPreviewVariant
      hideExamples
      preview={
        <DemoFrame src="/demo/ascii-wake" title="ASCII Wake playground" fill />
      }
      previewCode={usage}
      usageCode={usage}
      installPackageName="ascii-wake"
      installSourceFilename="components/ui/ascii-wake.tsx"
      installSourceCode={(await readComponentSource("ascii-wake")) ?? ""}
      props={[
        {
          name: "shape",
          type: "WakeShape",
          default: "butterfly",
          description:
            "Butterfly, sphere, flower, cube, heart, star, ring, wave, spiral, checkerboard, diamond, or arrow.",
        },
        {
          name: "maskSrc / invert",
          type: "string / boolean",
          description:
            "Supply an image or SVG URL. Transparent artwork uses its silhouette. Opaque artwork uses dark pixels. Invert reverses the selection. Remote images require CORS.",
        },
        {
          name: "characters / fontFamily",
          type: "string",
          description:
            "The default trail mixes 0 and 1. For a custom alphabet, order glyphs from light to dense and supply a loaded CSS font family.",
        },
        {
          name: "color / background",
          type: "string",
          description:
            "CSS ink and background colors, including a transparent background.",
        },
        {
          name: "trailWidth / fadeDuration / tilt",
          type: "number",
          description:
            "Radius in pixels (42), decay in milliseconds (850), and maximum tilt in degrees (28).",
        },
        {
          name: "href / target / label",
          type: "string",
          description:
            "An optional native link, browsing target, and accessible name. Without a link, Enter or Space sends a centered ripple.",
        },
        {
          name: "className / style",
          type: "string / CSSProperties",
          description: "Size the stage directly or give its parent a height.",
        },
      ]}
    />
  );
}
