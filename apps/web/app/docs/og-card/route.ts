import { brandOgImage } from "@/components/seo/og-image";

const CACHE_CONTROL =
  "public, s-maxage=31536000, stale-while-revalidate=86400, immutable";

export const dynamic = "force-static";

export function GET() {
  return brandOgImage("Documentation", "Copy. Paste. Customize.", {
    "Cache-Control": CACHE_CONTROL,
  });
}
