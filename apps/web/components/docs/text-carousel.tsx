import { DocsPageLayout } from "@/components/docs-page-layout";
import {
  TextCarouselPersonalizePanel,
  TextCarouselPlayground,
} from "@/components/docs/previews/playgrounds/text-carousel";
import { readComponentSource } from "@/lib/source-code";

const usage = `import { TextCarousel } from "@/components/ui/text-carousel"

export default function Hero() {
  return (
    <div className="h-[560px] w-full">
      <TextCarousel
        rows={5}
        perRow={6}
        speed={38}
        hoverMode="slow"
      />
    </div>
  )
}`;

export async function TextCarouselDocs() {
  return (
    <DocsPageLayout
      title="Text Carousel"
      description="An editorial marquee of color-blocked word pills and circular portraits. Rows weave past each other at staggered speeds, alternate direction, and ease down or pause on hover."
      fullWidthPreview
      hideDefaultPreviewVariant
      hideExamples
      preview={<TextCarouselPlayground />}
      personalizeContent={<TextCarouselPersonalizePanel />}
      previewCode={usage}
      usageCode={usage}
      installPackageName="text-carousel"
      installSourceFilename="components/ui/text-carousel.tsx"
      installSourceCode={(await readComponentSource("text-carousel")) ?? ""}
      props={[
        {
          name: "chips",
          type: "TextCarouselChip[]",
          default: "Built-in 18-chip sequence",
          description:
            "Repeating word pills and circular portraits. Empty or omitted falls back to the built-in sequence; portrait sources, borders, and fallback colors come from the props below.",
        },
        {
          name: "rows",
          type: "number",
          default: "5",
          description: "Number of horizontal marquee rows.",
        },
        {
          name: "perRow",
          type: "number",
          default: "6",
          description: "Chips included in each repeated copy of a row.",
        },
        {
          name: "rowShift",
          type: "number",
          default: "5",
          description:
            "How far each successive row starts along the chip list, creating diagonal repetition.",
        },
        {
          name: "stagger",
          type: "number",
          default: "90",
          description: "Initial horizontal offset added per row, in pixels.",
        },
        {
          name: "speed",
          type: "number",
          default: "38",
          description:
            "Base marquee speed in pixels per second. Use 0 to stop the rows.",
        },
        {
          name: "speedSpread",
          type: "number",
          default: "25",
          description:
            "Row-to-row speed variety as a percentage, centered on speed.",
        },
        {
          name: "direction",
          type: '"left" | "right"',
          default: '"left"',
          description: "Base travel direction shared by the rows.",
        },
        {
          name: "alternate",
          type: "boolean",
          default: "true",
          description: "Sends odd rows in the opposite direction.",
        },
        {
          name: "hoverMode",
          type: '"slow" | "pause" | "none"',
          default: '"slow"',
          description:
            "Marquee response while the stage is hovered: ease down to slowTo, stop, or ignore hover.",
        },
        {
          name: "slowTo",
          type: "number",
          default: "25",
          description:
            "Percentage of base speed retained while hovering in slow mode.",
        },
        {
          name: "easeRate",
          type: "number",
          default: "5",
          description: "Exponential easing rate for reaching the hover speed target.",
        },
        {
          name: "hoverScale",
          type: "number",
          default: "106",
          description: "Chip scale percentage while an individual chip is hovered.",
        },
        {
          name: "hoverTilt",
          type: "number",
          default: "0",
          description: "Chip rotation in degrees while hovered.",
        },
        {
          name: "hoverDuration",
          type: "number",
          default: "0.45",
          description: "Hover transform transition duration in seconds.",
        },
        {
          name: "chipHeight",
          type: "number",
          default: "89",
          description:
            "Height of every word pill and the diameter of every portrait circle, in pixels.",
        },
        {
          name: "chipGap",
          type: "number",
          default: "14",
          description: "Gap between chips inside each row, in pixels.",
        },
        {
          name: "rowGap",
          type: "number",
          default: "28",
          description: "Vertical gap between rows, in pixels.",
        },
        {
          name: "chipPadX",
          type: "number",
          default: "30",
          description: "Left and right padding inside each word pill, in pixels.",
        },
        {
          name: "chipRadius",
          type: "number",
          default: "999",
          description: "Corner radius of word pills in pixels; 999 gives a full pill.",
        },
        {
          name: "fontFamily",
          type: "string",
          default: '"Geist Mono", "JetBrains Mono", ui-monospace, Menlo, monospace',
          description:
            "Word font stack. Self-hosted Geist Mono 500 is included with the UI stylesheet.",
        },
        {
          name: "fontSize",
          type: "number | string",
          default: "50",
          description: "Word font size. Numbers become pixels; strings pass through.",
        },
        {
          name: "fontWeight",
          type: "number | string",
          default: "500",
          description: "Word font weight.",
        },
        {
          name: "fontStyle",
          type: "CSSProperties['fontStyle']",
          default: '"normal"',
          description: "Word font style.",
        },
        {
          name: "letterSpacing",
          type: "number | string",
          default: '"0em"',
          description: "Word tracking. Numbers become pixels; strings pass through.",
        },
        {
          name: "lineHeight",
          type: "number | string",
          default: '"1em"',
          description: "Word line height. Numbers stay unitless; strings pass through.",
        },
        {
          name: "portraitBorder",
          type: "number",
          default: "0",
          description: "Border width around portrait chips in pixels.",
        },
        {
          name: "portraitBorderColor",
          type: "string",
          default: '"#FFFFFF"',
          description: "Color of the optional portrait border.",
        },
        {
          name: "portraitFallback",
          type: "string",
          default: '"#D6D2CB"',
          description:
            "Circle fill shown while a portrait loads or when no image URL is set.",
        },
        {
          name: "background",
          type: "string",
          default: '"var(--background, #FFFFFF)"',
          description:
            "Stage background. Defaults to the theme background token for light and dark support.",
        },
        {
          name: "frameRadius",
          type: "number",
          default: "0",
          description: "Outer stage corner radius in pixels.",
        },
        {
          name: "edgeFade",
          type: "boolean",
          default: "false",
          description: "Fades both horizontal edges with a CSS mask.",
        },
        {
          name: "fadeSize",
          type: "number",
          default: "16",
          description: "Width of each faded edge as a percentage of the stage.",
        },
        {
          name: "newTab",
          type: "boolean",
          default: "true",
          description:
            "Opens linked chips in a new tab with rel=noopener noreferrer.",
        },
        {
          name: "ariaLabel",
          type: "string",
          default: '"Text carousel"',
          description:
            'Accessible name for the carousel region. Pass "" to render a decorative instance.',
        },
        {
          name: "className / style",
          type: "string / CSSProperties",
          description:
            "Additional classes and inline styles for the outer stage.",
        },
      ]}
    />
  );
}
