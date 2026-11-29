import type { Metadata } from "next";
import { canonical } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Motion — Foundations",
  description:
    "DavinciUI motion foundations — durations, easing curves, and reduced-motion behavior for animated React components.",
  alternates: canonical("/docs/foundations/motion"),
};

export default function MotionFoundationsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
