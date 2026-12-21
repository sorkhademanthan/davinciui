import type { Metadata } from "next";
import { absoluteUrl } from "@/lib/site";
import { versionedOgUrl } from "@/lib/seo";

const description =
  "Back DavinciUI and keep 140+ free React components independent. Sponsor tiers with logo placement and product visibility.";
const ogImageUrl = versionedOgUrl(absoluteUrl("/sponsors/og-card"));

export const metadata: Metadata = {
  title: "Sponsorship",
  description,
  alternates: {
    canonical: absoluteUrl("/sponsors"),
  },
  openGraph: {
    title: "Sponsorship",
    description:
      "Support free, open-source React components and get your product in front of builders.",
    images: [{ url: ogImageUrl, width: 1200, height: 630, alt: "Sponsor DavinciUI" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Sponsorship",
    description:
      "Support free, open-source React components and get your product in front of builders.",
    images: [ogImageUrl],
  },
};

export default function SponsorsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
