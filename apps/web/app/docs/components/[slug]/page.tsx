import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { components, getComponent } from "@/registry";
import { galleryHrefForSlug } from "@/lib/component-groups";
import { isHiddenComponentSlug } from "@/lib/hidden-components";
import { docsMetadata } from "@/components/docs-component-page";
import { DOCS_SLUGS } from "@/lib/docs-slugs.generated";

// Every registry slug that does not have a dedicated generated docs route is
// pre-rendered here (hidden slugs redirect, registry-only slugs redirect to
// the gallery). Unknown slugs then 404 without invoking a function.
const DOCUMENTED_SLUGS = new Set<string>(DOCS_SLUGS);
export const dynamicParams = false;

export function generateStaticParams() {
    return Object.keys(components)
        .filter((slug) => !DOCUMENTED_SLUGS.has(slug))
        .map((slug) => ({ slug }));
}

// Documented components are emitted as static per-slug routes by
// scripts/generate-component-routes.mjs. This dynamic route is only the
// fallback for registry components without a docs page (and hidden slugs).
interface PageProps {
    params: Promise<{
        slug: string;
    }>;
}

export async function generateMetadata(props: PageProps): Promise<Metadata> {
    const { slug } = await props.params;
    return docsMetadata(slug);
}

export default async function ComponentPage(props: PageProps) {
    const { slug } = await props.params;

    if (isHiddenComponentSlug(slug)) {
        redirect("/experience/components");
    }

    const component = getComponent(slug);
    if (!component) {
        return notFound();
    }

    // No dedicated docs page: send users to the live gallery view for this
    // component instead of shipping an empty "coming soon" stub as docs.
    redirect(galleryHrefForSlug(component.slug, component.category));
}
