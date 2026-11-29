import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";

// Orphaned duplicate of the gallery's Scroll tab; keep it reachable but out
// of the index.
export const metadata: Metadata = {
  title: "Scroll Animation Components",
  description:
    "Scroll-driven React components with live previews — media expand, reveal image, and stacked galleries.",
  robots: NOINDEX,
};

export default function ScrollAnimationsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
