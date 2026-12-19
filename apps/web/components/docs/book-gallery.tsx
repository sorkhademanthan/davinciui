import { DocsPageLayout } from "@/components/docs-page-layout";
import { DemoFrame } from "@/components/docs/previews/demo-frame";
import { readComponentSource } from "@/lib/source-code";

const usage = `import { BookGallery } from "@/components/ui/book-gallery"

export default function Portfolio() {
  return (
    <div style={{ height: "100svh" }}>
      <BookGallery
        pages={[
          {
            frontImage: "/work/runner.webp",
            backImage: "/work/yellow.webp",
            frontAlt: "Motion-blurred runner in red and orange light",
            backAlt: "Silhouette in a wide-brimmed hat on yellow",
          },
          {
            frontImage: "/work/hat.webp",
            backImage: "/work/visor.webp",
            frontAlt: "Windswept profile in warm amber light",
            backAlt: "Portrait framed by a fur-trimmed hood",
          },
        ]}
      />
    </div>
  )
}`;

export async function BookGalleryDocs() {
  return (
    <DocsPageLayout
      title="Book Gallery"
      description="A 3D book of stacked image pages that flips open and shut with staggered page turns. Click, drag, or let it turn on a timer."
      fullWidthPreview
      hideDefaultPreviewVariant
      hideExamples
      preview={
        <DemoFrame
          src="/demo/book-gallery?v=3"
          title="Book Gallery demo"
          fill
        />
      }
      previewCode={usage}
      usageCode={usage}
      installPackageName="book-gallery"
      installSourceFilename="components/ui/book-gallery.tsx"
      installSourceCode={(await readComponentSource("book-gallery")) ?? ""}
      props={[
        {
          name: "pages",
          type: "readonly BookGalleryPage[]",
          description:
            "Ordered leaves. Each takes a frontImage and backImage, or frontVideo and backVideo, plus optional frontAlt and backAlt text. A video uses the image as its poster.",
        },
        {
          name: "pageWidth / pageHeight / cornerRadius / perspective",
          type: "number",
          description:
            "Leaf size, corner radius and camera distance in pixels. Defaults to 250, 350, 22 and 1000. Pages scale down together to fit the stage.",
        },
        {
          name: "click / drag",
          type: "boolean",
          description:
            "Flip a page by clicking it or pressing Enter or Space while focused, and by dragging it around its spine. Both default to true.",
        },
        {
          name: "autoFlip / interval / pauseOnHover",
          type: "boolean / number / boolean",
          description:
            "Advance the first closed page on a timer. Off by default; interval is in seconds (0.8–30, default 2.5) and pauses while the pointer is over the book.",
        },
        {
          name: "surface / surfaceFrost / surfaceBlur / surfaceMat",
          type: '"solid" | "frosted" / string / number / number',
          description:
            'Face finish. "solid" matches the reference with shaded paper faces; "frosted" renders glass with a backdrop blur and inset media mat.',
        },
        {
          name: "glow / glowColor / glowStrength / glowSpread",
          type: "boolean / string / number / number",
          description:
            "Optional warm halo and contact shadow behind the book. Off by default.",
        },
        {
          name: "background / backgroundImage / backgroundImageOpacity",
          type: "string / string / number",
          description:
            "Stage background, optional cover image and its opacity. The background defaults to #ffffff in light and #000000 in dark.",
        },
        {
          name: "overlayColor / overlayOpacity",
          type: "string / number",
          description:
            "Tint laid over the stage. Defaults to black at 0.3 opacity in dark and white at 0 in light.",
        },
        {
          name: "title / titleColor / titleFontFamily / titleFontSize / titleFontWeight / titleLineHeight / titleLetterSpacing",
          type: "string / string / string / number | string / number / number | string / string",
          description:
            'Display title behind the book, blended with difference. Hidden by default; when set it renders white in Inter Display at 120px (scaled with the stage), weight 400, line height 0.9 and -0.04em tracking.',
        },
        {
          name: "hint / hintColor / hintFontFamily / hintFontSize",
          type: "string | null / string / string / number",
          description:
            'Optional instruction line at the top of the stage in Unbounded at 16px. Hidden by default; pass a string to show it.',
        },
        {
          name: "theme",
          type: "BookGalleryTheme",
          description:
            'Follows the surrounding page theme ("system" by default) or forces "light" or "dark".',
        },
        {
          name: "ariaLabel / className",
          type: "string / string",
          description:
            'Accessible name for the gallery region, default "Book gallery", and an optional class on the root.',
        },
      ]}
    />
  );
}
