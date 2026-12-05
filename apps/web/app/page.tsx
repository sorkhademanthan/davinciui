import type { Metadata } from "next";
import HomePageClient from "@/components/landing/home-page-client";
import { absoluteUrl, siteConfig } from "@/lib/site";

// Home content is static markup; the only server data is the Contentful
// preview-media map fetched in the root layout (revalidated daily). Let this
// route inherit that interval instead of forcing its own 5-minute ISR writes.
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

export default function HomePage() {
  return <HomePageClient />;
}
