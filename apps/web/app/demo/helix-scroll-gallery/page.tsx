import { HelixScrollGallery } from "@workspace/ui/components/helix-scroll-gallery";

const portraits = [
  ["/images/spiral-3d-slider/prism-portrait.webp", "Portrait lit by a prism"],
  ["/images/spiral-3d-slider/crimson-profile.webp", "Profile in crimson light"],
  ["/images/spiral-3d-slider/silver-motion.webp", "Figure in silver motion blur"],
  ["/images/spiral-3d-slider/teal-echo.webp", "Portrait in teal light"],
  ["/images/spiral-3d-slider/red-blue-figure.webp", "Figure in red and blue light"],
  ["/images/spiral-3d-slider/visor-portrait.webp", "Portrait with a reflective visor"],
  ["/images/spiral-3d-slider/blue-motion.webp", "Figure in blue motion blur"],
  ["/images/spiral-3d-slider/green-portrait.webp", "Portrait in green light"],
  ["/images/editorial-studies/saffron-turn.webp", "Portrait in a saffron-orange gown against deep teal"],
  ["/images/editorial-studies/cobalt-stride.webp", "Figure in cobalt-blue pleats striding against an orange wall"],
  ["/images/editorial-studies/jade-fold.webp", "Portrait framed by a sculptural jade collar against yellow"],
  ["/images/editorial-studies/vermilion-veil.webp", "Close-up portrait veiled in translucent vermilion fabric"],
] as const;

export default function HelixGalleryDemo() {
  return (
    <main>
      <HelixScrollGallery
        images={portraits.map(([src, alt]) => ({
          src,
          alt,
        }))}
      />
    </main>
  );
}
