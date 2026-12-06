"use client";

import dynamic from "next/dynamic";
import type { WaterReflectionCarouselProps } from "@workspace/ui/components/water-reflection-carousel";

const WaterReflectionCarousel = dynamic(
  () =>
    import("@workspace/ui/components/water-reflection-carousel").then(
      (module) => module.WaterReflectionCarousel,
    ),
  { ssr: false },
);

export function WaterReflectionCarouselPreview(
  props: WaterReflectionCarouselProps,
) {
  return <WaterReflectionCarousel {...props} />;
}
