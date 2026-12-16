import { DocsPageLayout } from "@/components/docs-page-layout";
import { DemoFrame } from "@/components/docs/previews/demo-frame";
import { readComponentSource } from "@/lib/source-code";
const usage = `import { AtomicGlobe } from "@/components/ui/atomic-globe"

export default function GlobeDemo() {
  return (
    <div style={{ height: 560 }}>
      <AtomicGlobe theme="midnight" />
    </div>
  )
}`;
export async function AtomicGlobeDocs() {
  return (
    <DocsPageLayout
      title="Atomic Globe"
      description="Explore a globe made of luminous particles. Hover over a country to trace its borders, drag and release to spin, or select a city to fly to it."
      fullWidthPreview
      hideDefaultPreviewVariant
      hideExamples
      preview={
        <DemoFrame src="/demo/atomic-globe" title="Atomic Globe demo" fill />
      }
      previewCode={usage}
      usageCode={usage}
      installPackageName="atomic-globe"
      installDependencies="three"
      installSourceFilename="components/ui/atomic-globe.tsx"
      installSourceCode={(await readComponentSource("atomic-globe")) ?? ""}
      props={[
        {
          name: "theme / colors",
          type: "GlobeTheme / Partial<Palette>",
          description:
            "Choose midnight, aurora, daylight, paper, or atlas. Atlas pairs copper particles with latitude and longitude lines. Override background, land, accent, and ink with hex colours.",
        },
        {
          name: "places / routes",
          type: "GlobePlace[] / [string, string][]",
          description:
            "Places take id, name, lat, lng, and optional description, image, href, and actionLabel. Connect places by ID. An empty array hides the corresponding layer.",
        },
        {
          name: "marker / pinIcon",
          type: "string",
          description:
            "Beacon or pin markers. Pin shapes include needle, teardrop, ring, diamond, and flag.",
        },
        {
          name: "routeStyle",
          type: "string",
          description: "Choose solid, dashed, beads, pulse, or comet.",
        },
        {
          name: "formation / cursorEffect",
          type: "string",
          description:
            "Choose sweep, bloom, scatter, drift, or instant. Pointer effects include sonar, halo, and wake.",
        },
        {
          name: "countryTooltips / onCountryHover",
          type: "boolean / callback",
          description:
            "Display country names and highlight their particles. The callback receives {code, name} over a mapped country and null on exit.",
        },
        {
          name: "density / pointSize / maxPixelRatio",
          type: "number",
          description:
            "Control surface sampling, dot diameter, and rendering resolution. Mobile devices use a smaller particle budget.",
        },
        {
          name: "rotationSpeed / scale",
          type: "number",
          description:
            "Rotation in radians per second and globe diameter as a fraction of the shorter stage dimension.",
        },
        {
          name: "verticalTilt / springBack",
          type: "boolean",
          description:
            "Allow north–south dragging and gently return to the resting latitude after release.",
        },
      ]}
    />
  );
}
