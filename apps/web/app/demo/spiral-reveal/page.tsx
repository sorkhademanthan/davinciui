import type { CSSProperties } from "react";
import { SpiralReveal } from "@workspace/ui/components/spiral-reveal";

const images = [
  "/images/editorial-studies/cobalt-stride.webp",
  "/images/editorial-studies/jade-fold.webp",
  "/images/editorial-studies/saffron-turn.webp",
  "/images/editorial-studies/vermilion-veil.webp",
  "/images/spiral-3d-slider/blue-profile.webp",
  "/images/spiral-3d-slider/blue-motion.webp",
  "/images/spiral-3d-slider/crimson-profile.webp",
  "/images/spiral-3d-slider/orange-haze.webp",
  "/images/spiral-3d-slider/teal-echo.webp",
  "/images/spiral-3d-slider/silver-motion.webp",
  "/images/spiral-3d-slider/white-motion.webp",
  "/images/spiral-3d-slider/dark-glitch.webp",
  "/images/book-gallery/page-1-front.webp",
  "/images/book-gallery/page-2-front.webp",
  "/images/book-gallery/page-3-front.webp",
  "/images/book-gallery/page-4-front.webp",
] as const;

const headlineFont: CSSProperties = {
  fontFamily: '"Inter Display", "Inter", "Inter Placeholder", sans-serif',
  fontWeight: 500,
  lineHeight: 1,
  letterSpacing: "-0.04em",
};

const demoStyles = `
  html, body { margin: 0; }
  body { background: #F2EFE9; color: #0E0D0B; }
  html.dark body, html[data-theme="dark"] body { background: #000000; color: #F2EFE9; }
  @media (prefers-color-scheme: dark) {
    html:not(.light):not([data-theme="light"]) body { background: #000000; color: #F2EFE9; }
  }
  @media (max-width: 809.98px) {
    [data-spiral-headline] { display: none !important; }
  }
`;

export default function SpiralRevealDemo() {
  return (
    <main>
      <style dangerouslySetInnerHTML={{ __html: demoStyles }} />
      <SpiralReveal
        images={images}
        headlineLeft="Davinci"
        headlineRight="UI"
        headlineFont={headlineFont}
      />
    </main>
  );
}
