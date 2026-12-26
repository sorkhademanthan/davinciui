import { DocsPageLayout } from "@/components/docs-page-layout";
import {
  LiquidMetalPersonalizePanel,
  LiquidMetalPlayground,
} from "@/components/docs/previews/playgrounds/liquid-metal";
import { readComponentSource } from "@/lib/source-code";

const usage = `import { LiquidMetal } from "@/components/ui/liquid-metal"

export function Hero() {
  return (
    <div className="h-[420px] w-full">
      <LiquidMetal
        variant="prism"
        speed={0.7}
        scale={0.58}
        grain
      />
    </div>
  )
}`;

export async function LiquidMetalDocs() {
  return (
    <DocsPageLayout
      title="Liquid Metal"
      description="Soft reflections flow across your logo in light or dark. Choose from six metal finishes and tune the surface from the customization panel."
      fullWidthPreview
      hideDefaultPreviewVariant
      hideExamples
      preview={<LiquidMetalPlayground />}
      personalizeContent={<LiquidMetalPersonalizePanel />}
      previewCode={usage}
      usageCode={usage}
      installPackageName="liquid-metal"
      installSourceFilename="components/ui/liquid-metal.tsx"
      installSourceCode={(await readComponentSource("liquid-metal")) ?? ""}
      props={[
        {
          name: "imageSrc",
          type: "string",
          default: "Davinci UI logo",
          description:
            "Transparent SVG, PNG or WebP, or a high-contrast shape on a solid background. Remote images must allow CORS.",
        },
        {
          name: "variant",
          type: '"prism" | "chrome" | "mercury" | "gold" | "obsidian" | "ice"',
          default: '"prism"',
          description:
            "Six distinct metallic finishes; each supplies its own lighting and surface parameters.",
        },
        {
          name: "speed",
          type: "number",
          default: "0.7",
          description:
            "Animation playback multiplier. Use 0 to pause the current surface.",
        },
        {
          name: "dispersion",
          type: "number",
          default: "Variant preset",
          description: "RGB separation in reflected light, from 0 to 0.2.",
        },
        {
          name: "edge",
          type: "number",
          default: "Variant preset",
          description: "Bevel sharpness from 0 (round) to 1 (sharp).",
        },
        {
          name: "patternBlur",
          type: "number",
          default: "Variant preset",
          description:
            "Softness of studio light boundaries, from 0.001 to 0.3.",
        },
        {
          name: "liquify",
          type: "number",
          default: "Variant preset",
          description: "Fluid surface curvature, from 0 to 0.55.",
        },
        {
          name: "patternScale",
          type: "number",
          default: "Variant preset",
          description: "Density of reflected light panels, from 0.3 to 4.",
        },
        {
          name: "scale",
          type: "number",
          default: "0.58",
          description:
            "Logo size relative to the shorter stage dimension, from 0.05 to 1.",
        },
        {
          name: "theme",
          type: '"light" | "dark" | "system"',
          default: '"system"',
          description:
            'Follows the surrounding page theme by default or forces "light" or "dark".',
        },
        {
          name: "background",
          type: "string",
          default: '"#050506" dark / "#e8e9ec" light',
          description:
            "CSS background; defaults to the resolved theme and accepts transparent to layer the logo over your own design.",
        },
        {
          name: "grain",
          type: "boolean",
          default: "false",
          description: "Add fine film grain and ambient stage lighting.",
        },
        {
          name: "ariaLabel",
          type: "string",
          default: '"Liquid metal graphic"',
          description:
            "Accessible name; use an empty string for decorative graphics.",
        },
        {
          name: "className / style",
          type: "string / CSSProperties",
          description:
            "Size and style the outer stage. The parent must have a defined height.",
        },
      ]}
    />
  );
}
