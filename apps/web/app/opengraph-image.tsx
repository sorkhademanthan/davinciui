import { brandOgImage } from "@/components/seo/og-image";

export const dynamic = "force-static";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function Image() {
  return brandOgImage("Free React UI Library", "Beautiful Animated UI Components");
}
