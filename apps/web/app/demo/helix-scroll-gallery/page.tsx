import { HelixScrollGallery } from "@workspace/ui/components/helix-scroll-gallery";

const portraits = [
  ["prism-portrait", "Portrait lit by a prism"],
  ["crimson-profile", "Profile in crimson light"],
  ["silver-motion", "Figure in silver motion blur"],
  ["teal-echo", "Portrait in teal light"],
  ["red-blue-figure", "Figure in red and blue light"],
  ["visor-portrait", "Portrait with a reflective visor"],
  ["blue-motion", "Figure in blue motion blur"],
  ["green-portrait", "Portrait in green light"],
  ["orange-haze", "Figure in orange haze"],
  ["camera-reflection", "Camera reflection"],
] as const;

export default function HelixGalleryDemo() {
  return (
    <main>
      <HelixScrollGallery
        images={portraits.map(([file, alt]) => ({
          src: `/images/spiral-3d-slider/${file}.webp`,
          alt,
        }))}
      />
    </main>
  );
}
