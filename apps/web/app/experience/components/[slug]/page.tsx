import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { components, getComponent } from "@/registry";
import { isHiddenComponentSlug } from "@/lib/hidden-components";
import { ExperienceFallbackPage, experienceMetadata } from "@/components/experience-component-page";
import { DOCS_SLUGS } from "@/lib/docs-slugs.generated";

// Documented components are emitted as static per-slug routes by
// scripts/generate-component-routes.mjs. This dynamic route is only the
// fallback for registry components without a docs page (and hidden slugs).
const SLUG_ALIASES: Record<string, string> = {
    dropdown: "dropdown-menu",
};

// Dedicated routes are generated for documented components. Pre-render the
// fallback slugs (hidden redirects, registry-only pages, aliases) so unknown
// URLs 404 statically instead of invoking a server function.
const DOCUMENTED_SLUGS = new Set<string>(DOCS_SLUGS);
export const dynamicParams = false;

export function generateStaticParams() {
    const slugs = new Set(
        Object.keys(components).filter((slug) => !DOCUMENTED_SLUGS.has(slug)),
    );
    for (const alias of Object.keys(SLUG_ALIASES)) slugs.add(alias);
    return [...slugs].map((slug) => ({ slug }));
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug: raw } = await params;
    const slug = SLUG_ALIASES[raw] ?? raw;

    if (isHiddenComponentSlug(slug)) {
        return { title: "Components" };
    }
    if (!getComponent(slug)) {
        return {};
    }

    return experienceMetadata(slug);
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;

    const alias = SLUG_ALIASES[slug];
    if (alias) {
        redirect(`/experience/components/${alias}`);
    }

    if (isHiddenComponentSlug(slug)) {
        redirect("/experience/components");
    }

    const component = getComponent(slug);
    if (!component) {
        return notFound();
    }

    return <ExperienceFallbackPage slug={slug} />;
}
