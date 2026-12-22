import { DocsPageLayout } from "@/components/docs-page-layout";
import { DemoFrame } from "@/components/docs/previews/demo-frame";
import { readComponentSource } from "@/lib/source-code";

const usage = `import { HelixScrollGallery } from "@/components/ui/helix-scroll-gallery"

export default function Portfolio() {
  return <HelixScrollGallery images={[
    { src: "/work/portrait.webp", alt: "Studio portrait" },
    { src: "/work/landscape.webp", alt: "Coastal landscape" },
    { src: "/work/still-life.webp", alt: "Ceramic still life" },
  ]} turns={0.5} />
}`;

export async function HelixScrollGalleryDocs() {
  return (
    <DocsPageLayout
      title="Helix Scroll Gallery"
      description="Scroll through a ribbon of photographs that winds around a vertical axis. Each photograph rotates to the front as the page advances."
      fullWidthPreview
      hideDefaultPreviewVariant
      hideExamples
      preview={
        <DemoFrame
          src="/demo/helix-scroll-gallery"
          title="Helix Scroll Gallery demo"
          fill
        />
      }
      previewCode={usage}
      usageCode={usage}
      installPackageName="helix-scroll-gallery"
      installSourceFilename="components/ui/helix-scroll-gallery.tsx"
      installSourceCode={
        (await readComponentSource("helix-scroll-gallery")) ?? ""
      }
      props={[
        {
          name: "images",
          type: "HelixImage[]",
          description:
            "Ordered images with a source URL and descriptive alt text.",
        },
        {
          name: "cardWidth / cardHeight / cornerRadius",
          type: "number",
          description:
            "Card dimensions and corner radius in pixels. Defaults to 174, 210 and 8.",
        },
        {
          name: "spacing / radius / turns",
          type: "number",
          description:
            "Vertical rise per card, orbit radius in pixels, and full turns per image set. Defaults to 62, 218 and 1.25.",
        },
        {
          name: "rotationSpeed / smoothing",
          type: "number",
          description:
            "Scroll speed multiplier and easing time in milliseconds. Defaults to 1 and 95. Set smoothing to 0 for direct tracking.",
        },
        {
          name: "perspective",
          type: "number",
          description: "Camera distance in pixels. Defaults to 1400.",
        },
        {
          name: "theme",
          type: "HelixTheme",
          description:
            'Follows the surrounding page theme ("system" by default) or forces "light" or "dark".',
        },
        {
          name: "background",
          type: "string",
          description:
            "Any CSS background, including transparent. Defaults to the resolved theme background: #eeeae2 in light, #141312 in dark.",
        },
      ]}
    />
  );
}
