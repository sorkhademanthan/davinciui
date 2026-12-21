import type { Metadata } from "next";
import HomePageClient from "@/components/landing/home-page-client";
import { HomePreviewMediaProvider } from "@/components/landing/video-preview-media";
import { CONTENTFUL_PREVIEW_MEDIA } from "@/lib/contentful-preview-media.generated";
import { absoluteUrl, siteConfig } from "@/lib/site";
import { versionedOgUrl } from "@/lib/seo";

const description =
  "Explore free animated React components, interactive UI effects and beautifully crafted experiences. Copy, customize and build with DavinciUI.";
const title = "DavinciUI – Beautiful Animated React Components";
const ogImageUrl = versionedOgUrl(absoluteUrl("/opengraph-image"));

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
    images: [{ url: ogImageUrl, width: 1200, height: 630, alt: title }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [ogImageUrl],
  },
};

export default function HomePage() {
  return (
    <HomePreviewMediaProvider value={CONTENTFUL_PREVIEW_MEDIA}>
      <HomePageClient />
    </HomePreviewMediaProvider>
  );
}
