import { DocsPageLayout } from "@/components/docs-page-layout";
import { DemoFrame } from "@/components/docs/previews/demo-frame";
import { readComponentSource } from "@/lib/source-code";

const usage = `import { SpiralReveal } from "@/components/ui/spiral-reveal"

const photos = [
  "/photos/portrait-01.webp",
  "/photos/portrait-02.webp",
  "/photos/portrait-03.webp",
  "/photos/portrait-04.webp",
  "/photos/portrait-05.webp",
  "/photos/portrait-06.webp",
]

export function Hero() {
  return (
    <SpiralReveal
      images={photos}
      headlineLeft="Davinci"
      headlineRight="UI"
      headlineFont={{ fontFamily: '"Inter Display", sans-serif', fontSize: 96, fontWeight: 500 }}

    />
  )
}`;

export async function SpiralRevealDocs() {
  return (
    <DocsPageLayout
      title="Spiral Reveal"
      description="A scroll-driven hero where a ring of framed photographs spirals inward into a stacked pile, revealing a Davinci UI headline. Scroll progress drives every card's position, rotation, and scale directly on the DOM. Follows the surrounding light or dark theme."
      fullWidthPreview
      hideDefaultPreviewVariant
      hideExamples
      preview={
        <DemoFrame src="/demo/spiral-reveal" title="Spiral Reveal demo" fill />
      }
      previewCode={usage}
      usageCode={usage}
      installPackageName="spiral-reveal"
      installSourceFilename="components/ui/spiral-reveal.tsx"
      installSourceCode={(await readComponentSource("spiral-reveal")) ?? ""}
      props={[
        {
          name: "images",
          type: "readonly string[]",
          description:
            "Image URLs cycled across the cards. Empty entries render a neutral gradient card.",
        },
        {
          name: "theme",
          type: '"light" | "dark" | "system"',
          description:
            'Follows the surrounding page theme or forces a color scheme. Defaults to "system".',
        },
        {
          name: "cardCount / cardWidth",
          type: "number",
          description:
            "Number of cards in the spiral and their width in pixels. Defaults to 16 and 150.",
        },
        {
          name: "ringRadius / spiralTurn",
          type: "number",
          description:
            "Starting ring radius as a fraction of the viewport's smaller side, and degrees the ring turns while collapsing. Defaults to 0.42 and 160.",
        },
        {
          name: "stackSpread / stackRotation / stagger / seed",
          type: "number",
          description:
            "Final stack scatter in pixels, rotation spread in degrees, per-card staggering fraction, and deterministic random seed. Defaults to 14, 22, 0.45 and 7.",
        },
        {
          name: "frame / frameColor",
          type: "boolean / string",
          description:
            "Draws a Polaroid-style frame around each card. Defaults to true; frame color is theme-aware (white in light mode, cream #F5F2EA in dark mode).",
        },
        {
          name: "headlineLeft / headlineRight / headlineGap",
          type: "string / string / number",
          description:
            'Words on either side of the final stack and their gap in pixels. Defaults to "Davinci", "UI" and 320. Gap clamps responsively to keep the headline legible.',
        },
        {
          name: "headlineFont / headlineFontR / headlineColor",
          type: "CSSProperties / CSSProperties / string",
          description:
            "Base typography for both words, overrides for the second word (italic by default), and text color. Text color defaults to theme-aware ink (#0E0D0B) in light mode and cream (#F2EFE9) in dark mode.",
        },
        {
          name: "subLabel / subColor",
          type: "string / string",
          description:
            "Optional uppercase caption pinned to the bottom of the viewport. Hidden when empty; color defaults to a theme-aware muted ink or cream.",
        },
        {
          name: "background",
          type: "string",
          description:
            "Any CSS background color. Defaults to a theme-aware ivory (#F2EFE9) in light mode and black (#000000) in dark mode.",
        },
        {
          name: "trackHeight / holdEnd / previewProgress",
          type: "number",
          description:
            "Scroll track length in viewport heights, portion of the track holding the final state, and progress shown under reduced motion. Defaults to 340, 0.25 and 1.",
        },
        {
          name: "ariaLabel / className",
          type: "string / string",
          description:
            'Accessible name for the section (defaults to "Spiral Reveal") and optional class name for the outer track.',
        },
      ]}
    />
  );
}
