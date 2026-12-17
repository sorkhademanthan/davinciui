import { DocsPageLayout } from "@/components/docs-page-layout";
import { DemoFrame } from "@/components/docs/previews/demo-frame";
import { readComponentSource } from "@/lib/source-code";

const usage = `import { MorphingOrbLoader } from "@/components/ui/morphing-orb-loader"

export default function ThinkingState() {
  return (
    <div style={{ width: 96, height: 96 }}>
      <MorphingOrbLoader preset="thermal" background="transparent" label="Thinking" />
    </div>
  )
}`;

export async function MorphingOrbLoaderDocs() {
  return (
    <DocsPageLayout
      title="Morphing Orb Loader"
      description="A four-point star melts into a circle and a clover as heat travels across its surface. Inspired by Louis Studios’ Morphing Orb Loader."
      fullWidthPreview
      hideDefaultPreviewVariant
      hideExamples
      preview={
        <DemoFrame
          src="/demo/morphing-orb-loader"
          title="Morphing Orb Loader playground"
          fill
        />
      }
      previewCode={usage}
      usageCode={usage}
      installPackageName="morphing-orb-loader"
      installSourceFilename="components/ui/morphing-orb-loader.tsx"
      installSourceCode={
        (await readComponentSource("morphing-orb-loader")) ?? ""
      }
      props={[
        {
          name: "preset",
          type: "OrbPreset",
          description:
            "Thermal pairs cobalt with orange. Aurora adds violet and mint. Ember uses ruby and amber. Glacier pairs blue with cyan, Orchid pairs violet with pink, and Solar pairs tangerine with gold.",
        },
        {
          name: "shape",
          type: "OrbShape",
          description:
            "Classic cycles through star, circle, and clover. Extended includes triangle, blossom, droplet, squircle, and sunburst. Pass any individual shape name to keep its silhouette while the heat moves.",
        },
        {
          name: "scale",
          type: "number",
          description:
            "Canvas size as a fraction of the shorter parent dimension. Defaults to 0.8. Give the parent a height.",
        },
        {
          name: "speed",
          type: "number",
          description:
            "Playback multiplier. Defaults to 1. Set to 0 to hold the current frame.",
        },
        {
          name: "theme",
          type: "OrbTheme",
          description:
            'Follows the surrounding page theme ("system" by default) or forces "light" or "dark".',
        },
        {
          name: "background",
          type: "string",
          description:
            "Any CSS background, including transparent. Defaults to the resolved theme background: #050505 in dark, #ffffff in light.",
        },
        {
          name: "label",
          type: "string",
          description:
            "Accessible status name. Defaults to Loading. Pass an empty string for a decorative hero.",
        },
        {
          name: "className / style",
          type: "string / CSSProperties",
          description: "Style or size the outer stage.",
        },
      ]}
    />
  );
}
