import { DocsPageLayout } from "@/components/docs-page-layout";
import { DemoFrame } from "@/components/docs/previews/demo-frame";
import { readComponentSource } from "@/lib/source-code";

const usage = `import { LiquidMetal } from "@/components/ui/liquid-metal"

export function Hero() {
  return (
    <div className="h-[420px] w-full bg-black">
      <LiquidMetal
        imageSrc="/logo.svg"
        speed={0.3}
        dispersion={0.015}
        edge={0.4}
        patternBlur={0.005}
        liquify={0.07}
        patternScale={2}
        background="#000000"
      />
    </div>
  )
}`;

export async function LiquidMetalDocs() {
  return (
    <DocsPageLayout
      title="Liquid Metal"
      description="A WebGL shader that turns a logo or shape into animated liquid chrome. Best with transparent or white-background SVGs and bold shapes."
      fullWidthPreview
      hideDefaultPreviewVariant
      hideExamples
      preview={<DemoFrame src="/demo/liquid-metal" title="Liquid Metal demo" fill />}
      previewCode={usage}
      usageCode={usage}
      installPackageName="liquid-metal"
      installSourceFilename="components/ui/liquid-metal.tsx"
      installSourceCode={(await readComponentSource("liquid-metal")) ?? ""}
      props={[
        { name: "imageSrc", type: "string", description: "Source image/logo URL. Transparent or white-background shapes work best." },
        { name: "speed", type: "number", default: "0.3", description: "Animation speed." },
        { name: "dispersion", type: "number", default: "0.015", description: "Chromatic dispersion amount." },
        { name: "edge", type: "number", default: "0.4", description: "Edge sharpness." },
        { name: "patternBlur", type: "number", default: "0.005", description: "Stripe blur amount." },
        { name: "liquify", type: "number", default: "0.07", description: "Liquid distortion amount." },
        { name: "patternScale", type: "number", default: "2", description: "Stripe pattern scale." },
        { name: "background", type: "string", default: '"#000000"', description: "Canvas background color." },
        { name: "ariaLabel", type: "string", default: '"Liquid metal graphic"', description: "Accessible label for the canvas image." },
      ]}
    />
  );
}
