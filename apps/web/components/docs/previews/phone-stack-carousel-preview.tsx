"use client";

import {
  PhoneStackCarousel,
  PHONE_STACK_DEFAULT_SLIDES,
  type PhoneStackCarouselProps,
  type PhoneStackSlide,
} from "@workspace/ui/components/phone-stack-carousel";

export type PhoneStackCarouselPreviewProps =
  Omit<PhoneStackCarouselProps, "slides"> & {
    slides?: PhoneStackSlide[];
  };

export function PhoneStackCarouselPreview({
  slides,
  ...rest
}: PhoneStackCarouselPreviewProps) {
  return (
    <PhoneStackCarousel
      slides={slides ?? PHONE_STACK_DEFAULT_SLIDES}
      {...rest}
    />
  );
}
