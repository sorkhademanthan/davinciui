import type { Metadata } from "next";
import ComponentsGalleryPage from "./components-gallery-client";
import { HomePreviewMediaProvider } from "@/components/landing/video-preview-media";
import { CONTENTFUL_PREVIEW_MEDIA } from "@/lib/contentful-preview-media.generated";
import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-json-ld";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { canonical, metaDescription, versionedOgUrl } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";

const description = metaDescription(
  "Browse 140+ animated React components — text animations, hero backgrounds, visual effects, preloaders, and premium interactions. Live previews and copy-paste code.",
);
const ogImageUrl = versionedOgUrl(absoluteUrl("/experience/components/opengraph-image"));

export const metadata: Metadata = {
  title: "Animated React Components Gallery",
  description,
  alternates: canonical("/experience/components"),
  openGraph: {
    title: "Animated React Components Gallery",
    description,
    url: absoluteUrl("/experience/components"),
    type: "website",
    images: [{ url: ogImageUrl, width: 1200, height: 630, alt: "DavinciUI Components Gallery" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Animated React Components Gallery",
    description,
    images: [ogImageUrl],
  },
};

export default function Page() {
  return (
    <HomePreviewMediaProvider value={CONTENTFUL_PREVIEW_MEDIA}>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", path: "/" },
          { name: "Components", path: "/experience/components" },
        ]}
      />
      <div className="mx-auto w-full max-w-[1280px] px-6 py-6 lg:px-8">
        <Breadcrumbs className="mb-4" />
        <ComponentsGalleryPage
          header={
            <>
              <h1 className="text-4xl font-semibold tracking-tight">
                Components
              </h1>
              <p className="mt-2 max-w-2xl text-base text-muted-foreground">
                Production-ready components — click a card to open docs with
                live preview on the right.
              </p>
            </>
          }
        />
      </div>
    </HomePreviewMediaProvider>
  );
}
