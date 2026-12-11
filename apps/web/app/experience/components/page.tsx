import type { Metadata } from "next";
import ComponentsGalleryPage from "./components-gallery-client";
import { HomePreviewMediaProvider } from "@/components/landing/video-preview-media";
import { getHomePreviewMedia } from "@/lib/contentful";
import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-json-ld";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { canonical, metaDescription } from "@/lib/seo";

// Scoped Contentful fetch so the gallery gets fresh CMS preview URLs without
// forcing ISR on every other route.
export const revalidate = 86400;

export const metadata: Metadata = {
  title: "Animated React Components Gallery",
  description: metaDescription(
    "Browse 140+ animated React components — text animations, hero backgrounds, visual effects, preloaders, and premium interactions. Live previews and copy-paste code.",
  ),
  alternates: canonical("/experience/components"),
};

export default async function Page() {
  const previewMedia = await getHomePreviewMedia();
  return (
    <HomePreviewMediaProvider value={previewMedia}>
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
