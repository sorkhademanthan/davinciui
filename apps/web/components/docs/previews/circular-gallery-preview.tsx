"use client";

import dynamic from "next/dynamic";

import type {
  CircularGalleryProps,
} from "@workspace/ui/components/circular-gallery";

// Three.js is only needed when the preview actually mounts. Keeping it out of
// the route's initial chunk graph also stops linked-route prefetch from
// downloading the WebGL runtime on unrelated component pages.
const CircularGallery = dynamic(
  () =>
    import("@workspace/ui/components/circular-gallery").then(
      (module) => module.CircularGallery,
    ),
  { ssr: false },
);

export function CircularGalleryPreview(props: CircularGalleryProps) {
  return <CircularGallery {...props} />;
}
