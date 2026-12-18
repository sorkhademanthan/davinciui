import { DocsPageLayout } from "@/components/docs-page-layout";
import { DemoFrame } from "@/components/docs/previews/demo-frame";
import { readComponentSource } from "@/lib/source-code";

const usage = `import { ArcflowGallery, type ArcflowItem } from "@/components/ui/arcflow-gallery"

export function Portfolio({ projects }: {
  projects: { title: string; medium: string; mediaUrl: string; video: boolean; url: string }[]
}) {
  const items: ArcflowItem[] = projects.map(project => ({
    title: project.title, subtitle: project.medium,
    src: project.mediaUrl, type: project.video ? "video" : "image",
    href: project.url,
  }))
  return <section style={{ height: "80svh" }}>
    <ArcflowGallery items={items} curvature={0.55} />
  </section>
}`;

export async function ArcflowGalleryDocs() {
  return (
    <DocsPageLayout
      title="Arcflow Gallery"
      description="A horizontally drifting ribbon of images and film. Scroll or drag to browse, then open a work for its full frame and project link."
      fullWidthPreview
      hideDefaultPreviewVariant
      hideExamples
      preview={
        <DemoFrame
          src="/demo/arcflow-gallery"
          title="Arcflow Gallery demo"
          fill
        />
      }
      previewCode={usage}
      usageCode={usage}
      installPackageName="arcflow-gallery"
      installDependencies="three"
      installSourceFilename="components/ui/arcflow-gallery.tsx"
      installSourceCode={(await readComponentSource("arcflow-gallery")) ?? ""}
      props={[
        {
          name: "items",
          type: "readonly ArcflowItem[]",
          description:
            "Supply manual records or map CMS fields to src, title, subtitle, alt, type, poster and href. Use type video for moving images.",
        },
        {
          name: "cardWidth / cardHeight / gap / cornerRadius",
          type: "number",
          description:
            "Card and gutter measurements in pixels. Defaults to 290 × 310, an 18px gap and 12px corners.",
        },
        {
          name: "curvature",
          type: "number",
          description:
            "Edge expansion, from −0.7 to 2. Zero gives a straight ribbon.",
        },
        {
          name: "smoothing / drift / intro",
          type: "number / number / boolean",
          description:
            "Easing time in milliseconds, automatic travel in cards per second, and the rotating entrance. Zero drift enables manual browsing.",
        },
        {
          name: "captionStyle",
          type: "CSSProperties",
          description:
            "Control caption typography, color and text alignment inside the expanded viewer.",
        },
        {
          name: "theme",
          type: "ArcflowTheme",
          description:
            'Follows the surrounding page theme ("system" by default) or forces "light" or "dark".',
        },
        {
          name: "background",
          type: "string",
          description:
            "Any CSS background, including transparent. Defaults to the resolved theme background: #f1f3f4 in light, #142025 in dark.",
        },
      ]}
    />
  );
}
