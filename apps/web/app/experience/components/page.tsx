import type { Metadata } from "next";
import ComponentsGalleryPage from "./components-gallery-client";
import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-json-ld";
import { canonical, metaDescription } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Animated React Components Gallery",
  description: metaDescription(
    "Browse 140+ animated React components — text animations, hero backgrounds, visual effects, preloaders, and premium interactions. Live previews and copy-paste code.",
  ),
  alternates: canonical("/experience/components"),
};

export default function Page() {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", path: "/" },
          { name: "Components", path: "/experience/components" },
        ]}
      />
      <ComponentsGalleryPage />
    </>
  );
}
