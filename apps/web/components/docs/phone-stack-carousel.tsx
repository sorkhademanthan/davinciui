import { DocsPageLayout } from "@/components/docs-page-layout";
import {
  PhoneStackCarouselPlayground,
  PhoneStackCarouselPersonalizePanel,
} from "@/components/docs/previews/playgrounds/phone-stack-carousel";
import { readComponentSource } from "@/lib/source-code";

const defaultCode = `import { PhoneStackCarousel } from "@/components/ui/phone-stack-carousel"

const slides = [
  { id: "prism", type: "image" as const, src: "/images/prism.jpg", alt: "Prism portrait" },
  { id: "motion", type: "video" as const, src: "/images/motion.mp4", poster: "/images/motion.jpg" },
]

<PhoneStackCarousel slides={slides} />`;

const usageCode = `"use client"

import {
  PhoneStackCarousel,
  type PhoneStackSlide,
} from "@/components/ui/phone-stack-carousel"

const slides: PhoneStackSlide[] = [
  {
    id: "prism",
    type: "image",
    src: "/images/prism.jpg",
    alt: "Prism portrait",
    href: "/work/prism",
  },
  {
    id: "motion",
    type: "video",
    src: "/images/motion.mp4",
    poster: "/images/motion.jpg",
    alt: "Spiral motion study",
  },
]

export default function Work() {
  return (
    <main className="h-screen w-full">
      <PhoneStackCarousel
        slides={slides}
        phoneFinish="graphite"
        autoplay
        onSlideChange={(index) => console.log(index)}
      />
    </main>
  )
}`;

export async function PhoneStackCarouselDocs() {
  const sourceCode =
    (await readComponentSource("phone-stack-carousel")) ||
    "// Unable to load source code";

  return (
    <DocsPageLayout
      hideExamples
      fullWidthPreview
      unstyledPreview
      title="Phone Stack Carousel"
      description="A metallic smartphone centred over an infinitely looping stack of overlapping media cards. Drag, scroll, swipe, or use the arrow keys while the screen inside the phone reveals each slide with a liquid transition."
      preview={<PhoneStackCarouselPlayground />}
      personalizeContent={<PhoneStackCarouselPersonalizePanel />}
      previewCode={defaultCode}
      installPackageName="phone-stack-carousel"
      installDependencies="framer-motion"
      installSourceCode={sourceCode}
      installSourceFilename="components/ui/phone-stack-carousel.tsx"
      usageCode={usageCode}
      usageNote={
        <p className="text-sm leading-6 text-muted-foreground">
          One continuous position drives the whole stack: cards grow as they
          approach the phone, pass behind it, and shrink again as they leave,
          while the phone frame itself never moves. Wheel down steps back,
          wheel up and drag left step forward; clicking a side card brings
          that media into the phone, and clicking the phone opens the active
          slide link when one is set. Set{" "}
          <code className="font-mono text-[13px]">wheelNavigation={false}</code>{" "}
          before embedding in a scrolling page so the stage never traps
          scroll.
        </p>
      }
      props={[
        { name: "slides", type: "PhoneStackSlide[]", description: "Media in stack order. Each slide has an id, a type (image or video), and a src; poster, alt, href, openInNewTab, objectFit, and objectPosition are optional." },
        { name: "initialIndex", type: "number", default: "0", description: "Slide that starts inside the phone. Clamped into range." },
        { name: "phoneFinish", type: '"obsidian" | "graphite" | "ink" | "silver"', default: '"graphite"', description: "Metallic frame finish. Graphite matches the reference frame." },
        { name: "phoneWidth", type: "number", description: "Explicit phone width in px. Overrides the container-fitted size." },
        { name: "phoneHeight", type: "number", description: "Explicit phone height in px. Overrides the container-fitted size." },
        { name: "cardWidth", type: "number", default: "32.0128u", description: "Side card width in px at the fitted scale." },
        { name: "cardHeight", type: "number", default: "65.6u", description: "Side card height in px at the fitted scale." },
        { name: "cardScale", type: "number", default: "1", description: "Multiplier applied to the side card size (width and height). 1 matches the reference composition." },
        { name: "cardOverlap", type: "number", default: "0.2325", description: "Fraction of each card overlapped by its nearer neighbour, 0 to 0.9. The outer step is cardWidth * (1 - cardOverlap)." },
        { name: "cardDepth", type: "number", default: "0.08", description: "Scale lost per depth level (1, 0.92, 0.84, ...)." },
        { name: "cardRadius", type: "number", default: "22", description: "Card corner radius in px at the reference scale." },
        { name: "visibleSideCards", type: "number", default: "3", description: "Fully visible cards per side before the edge fade begins." },
        { name: "sideCardBrightness", type: "number", default: "1", description: "Side card brightness relative to the phone media." },
        { name: "autoplay", type: "boolean", default: "true", description: "Advance automatically on the same spring engine as manual navigation, with a pause/play button. Reduced motion turns it off." },
        { name: "autoplayInterval", type: "number", default: "3500", description: "Milliseconds between automatic steps." },
        { name: "pauseOnHover", type: "boolean", default: "true", description: "Pause autoplay while the pointer is over the stage." },
        { name: "draggable", type: "boolean", default: "true", description: "Allow mouse dragging." },
        { name: "swipeable", type: "boolean", default: "true", description: "Allow touch and pen swiping. Vertical page scrolling is preserved." },
        { name: "wheelNavigation", type: "boolean", default: "true", description: "Consume wheel and trackpad deltas over the stage; the position follows the deltas and snaps on idle." },
        { name: "keyboardNavigation", type: "boolean", default: "true", description: "ArrowLeft and ArrowRight step one slide; Home and End jump; Enter opens the active slide link. Active only while the stage has focus." },
        { name: "loop", type: "boolean", default: "true", description: "Wrap around at both ends. When false, the ends resist and clamp." },
        { name: "transition", type: '"liquid" | "fade"', default: '"liquid"', description: "Phone screen reveal: a liquid clip expanding from the entry edge, or a plain crossfade." },
        { name: "transitionDuration", type: "number", description: "When set, navigation tweens over this many milliseconds instead of using the spring." },
        { name: "springStiffness", type: "number", default: "190", description: "Spring stiffness for settled navigation." },
        { name: "springDamping", type: "number", default: "28", description: "Spring damping." },
        { name: "springMass", type: "number", default: "1", description: "Spring mass." },
        { name: "sideVideoMode", type: '"play" | "paused" | "poster"', default: '"play"', description: "How side videos render. The phone video always plays." },
        { name: "backgroundColor", type: "string", description: "Stage background. Defaults to transparent." },
        { name: "showDotGrid", type: "boolean", default: "true", description: "Show the subtle dot pattern behind the stack." },
        { name: "dotGridSize", type: "number", default: "2", description: "Dot diameter in px." },
        { name: "dotGridSpacing", type: "number", default: "22", description: "Dot spacing in px." },
        { name: "dotGridOpacity", type: "number", default: "0.07", description: "Dot opacity, 0 to 1." },
        { name: "showHalo", type: "boolean", default: "true", description: "Show the soft halo behind the phone." },
        { name: "haloColor", type: "string", default: '"#aab4d2"', description: "Halo colour; its peak follows haloIntensity." },
        { name: "haloIntensity", type: "number", default: "0.14", description: "Halo peak opacity, 0 to 1." },
        { name: "edgeFade", type: "boolean", default: "true", description: "Fade the stack into the stage edges with a horizontal mask." },
        { name: "edgeFadeWidth", type: "number", default: "11", description: "Edge fade width as a percentage of the stage width." },
        { name: "shadowIntensity", type: "number", default: "1", description: "Global shadow strength multiplier, 0 to 2." },
        { name: "introAnimation", type: "boolean", default: "true", description: "Fade and rise the stack in on mount." },
        { name: "respectReducedMotion", type: "boolean", default: "true", description: "Honor prefers-reduced-motion: no autoplay, no liquid reveal, no momentum." },
        { name: "onSlideChange", type: "(index: number) => void", description: "Called with the settled slide index when it changes." },
        { name: "ariaLabel", type: "string", default: '"Media carousel"', description: "Accessible name for the carousel region." },
        { name: "className", type: "string", description: "Extra classes for the root element, which fills its parent." },
      ]}
    />
  );
}
