import type { Metadata } from "next";
import HomePageClient from "@/components/landing/home-page-client";
import { HomePreviewMediaProvider } from "@/components/landing/video-preview-media";
import { getHomePreviewMedia } from "@/lib/contentful";
import { absoluteUrl, siteConfig } from "@/lib/site";

// Only this page (and the gallery) needs the live Contentful preview-media
// map, so the fetch lives here instead of the root layout. This keeps the
// daily ISR window scoped to the two pages that actually use it.
export const revalidate = 86400;

const description =
  "Explore free animated React components, interactive UI effects and beautifully crafted experiences. Copy, customize and build with DavinciUI.";
const title = "DavinciUI – Beautiful Animated React Components";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: {
    canonical: absoluteUrl("/"),
  },
  openGraph: {
    title,
    description,
    url: absoluteUrl("/"),
    type: "website",
    locale: "en_US",
    siteName: siteConfig.name,
  },
  twitter: { card: "summary_large_image", title, description },
};

export default async function HomePage() {
  const previewMedia = await getHomePreviewMedia();
  return (
    <HomePreviewMediaProvider value={previewMedia}>
      <HomePageClient />
    </HomePreviewMediaProvider>
  );
}
