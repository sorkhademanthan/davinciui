import type React from "react"
import type { Metadata } from "next"
import { DocsChrome } from "@/components/docs-chrome/docs-chrome"
import { HomePreviewMediaProvider } from "@/components/landing/video-preview-media"
import { CONTENTFUL_PREVIEW_MEDIA } from "@/lib/contentful-preview-media.generated"
import { metaDescription, versionedOgUrl } from "@/lib/seo"
import { absoluteUrl } from "@/lib/site"

import "./docs.css"

const ogImageUrl = versionedOgUrl(absoluteUrl("/docs/og-card"))

export const metadata: Metadata = {
  title: {
    default: "Components Documentation",
    template: "%s | DavinciUI",
  },
  description: metaDescription(
    "Browse the complete collection of DavinciUI components. Free, open-source React components with copy-paste code, Tailwind CSS styling, and Framer Motion animations by Manthan Sorkhade.",
  ),
  openGraph: {
    title: "UI Components Documentation | DavinciUI by Manthan Sorkhade",
    description:
      "Browse all React UI components. Copy-paste ready code with Tailwind CSS and Framer Motion.",
    images: [{ url: ogImageUrl, width: 1200, height: 630, alt: "DavinciUI Documentation" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "UI Components Documentation | DavinciUI by Manthan Sorkhade",
    description:
      "Browse all React UI components. Copy-paste ready code with Tailwind CSS and Framer Motion.",
    images: [ogImageUrl],
  },
}

export default function DocsLayout({
  children,
}: {
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <HomePreviewMediaProvider value={CONTENTFUL_PREVIEW_MEDIA}>
      <DocsChrome>{children}</DocsChrome>
    </HomePreviewMediaProvider>
  )
}
