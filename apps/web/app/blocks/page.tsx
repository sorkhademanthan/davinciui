import type { Metadata } from "next";
import { BlocksDirectory } from "@/components/blocks/blocks-directory";
import { absoluteUrl } from "@/lib/site";
import { versionedOgUrl } from "@/lib/seo";

const description =
  "Explore React dashboards, product tours, footers and pricing layouts. Try a live preview, install with shadcn or copy the source.";
const ogImageUrl = versionedOgUrl(absoluteUrl("/blocks/opengraph-image"));

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Blocks",
  description,
  alternates: {
    canonical: absoluteUrl("/blocks"),
  },
  openGraph: {
    title: "Blocks",
    description,
    url: absoluteUrl("/blocks"),
    type: "website",
    images: [
      { url: ogImageUrl, width: 1200, height: 630, alt: "DavinciUI Blocks" },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Blocks",
    description,
    images: [ogImageUrl],
  },
};

export default function BlocksPage() {
  return <BlocksDirectory />;
}
