"use client";

import { GlassPixelMosaic } from "@workspace/ui/components/glass-pixel-mosaic";

export default function GlassPixelDemo() {
  return (
    <main className="relative h-svh w-full overflow-hidden bg-[#080c13]">
      <GlassPixelMosaic
        src="/images/glass-pixel-mosaic/amber-halo.webp"
        fit="cover"
        alt="A shadowed figure with an amber glass halo and silver light"
      />
    </main>
  );
}
