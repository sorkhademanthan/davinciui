import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { getComponent } from "@/registry";
import { absoluteUrl } from "@/lib/site";
import { metaDescription, versionedOgUrl } from "@/lib/seo";
import { DOCS_SLUGS } from "@/lib/docs-slugs.generated";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ComponentDetailShell } from "@/components/component-detail-shell";
import { ExperienceSidebarNav } from "@/components/experience-sidebar-nav";
import { NavDrawer } from "@/components/nav-drawer";
import { isHiddenComponentSlug } from "@/lib/hidden-components";
import { SupportCard } from "@/components/support-card";

const DOCUMENTED_SLUGS = new Set<string>(DOCS_SLUGS);

/**
 * `/experience/components/[slug]` renders the same `DocsPageLayout` content as
 * `/docs/components/[slug]`, so it must never compete with it in the index.
 * Documented components canonicalise to the docs URL; registry-only fallbacks
 * are thin, so they are crawlable but excluded from the index.
 */
export function experienceMetadata(slug: string): Metadata {
    if (isHiddenComponentSlug(slug)) {
        return { title: "Components", robots: { index: false, follow: true } };
    }

    const component = getComponent(slug);
    if (!component) {
        return { title: slug, robots: { index: false, follow: true } };
    }

    const isDocumented = DOCUMENTED_SLUGS.has(slug);
    const docsUrl = absoluteUrl(`/docs/components/${slug}`);
    const ogImage = versionedOgUrl(
        absoluteUrl(`/docs/components/${slug}/opengraph-image`),
    );

    return {
        title: `${component.title} — Experience`,
        description: metaDescription(component.description),
        alternates: {
            canonical: isDocumented
                ? docsUrl
                : absoluteUrl(`/experience/components/${slug}`),
        },
        robots: { index: isDocumented, follow: true },
        openGraph: {
            title: `${component.title} — Live Preview | DavinciUI`,
            description: component.description,
            url: isDocumented
                ? docsUrl
                : absoluteUrl(`/experience/components/${slug}`),
            type: "article",
            siteName: "DavinciUI",
            images: isDocumented
                ? [{ url: ogImage, width: 1200, height: 630, alt: `${component.title} component preview` }]
                : undefined,
        },
        twitter: {
            card: "summary_large_image",
            title: `${component.title} — Live Preview | DavinciUI`,
            description: component.description,
            images: isDocumented ? [ogImage] : undefined,
        },
    };
}

interface ExperienceComponentPageProps {
    slug: string;
    DocsComponent: () => ReactNode | Promise<ReactNode>;
}

export async function ExperienceComponentPage({ slug, DocsComponent }: ExperienceComponentPageProps) {
    if (isHiddenComponentSlug(slug)) {
        redirect("/experience/components");
    }

    const content = await DocsComponent();

    return (
        <ComponentDetailShell
            nav={<ExperienceSidebarNav />}
            drawer={
                <NavDrawer label="Components">
                    <ExperienceSidebarNav />
                </NavDrawer>
            }
            homeHref="/experience/components"
            homeLabel="Components"
            hideMobileRow
        >
            {content}
        </ComponentDetailShell>
    );
}

export function ExperienceFallbackPage({ slug }: { slug: string }) {
    if (isHiddenComponentSlug(slug)) {
        redirect("/experience/components");
    }

    const component = getComponent(slug);
    if (!component) {
        notFound();
    }

    const crumbs = [
        { label: "Home", href: "/" },
        { label: "Components", href: "/experience/components" },
        { label: component.title },
    ];

    return (
        <ComponentDetailShell
            nav={<ExperienceSidebarNav />}
            drawer={
                <NavDrawer label="Components">
                    <ExperienceSidebarNav />
                </NavDrawer>
            }
            homeHref="/experience/components"
            homeLabel="Components"
            hideMobileRow
        >
            <div className="w-full max-w-none min-w-0 px-6 py-6">
                <Breadcrumbs className="mb-4" items={crumbs} />
                <h1 className="text-2xl font-semibold">{component.title}</h1>
                <p className="text-sm text-muted-foreground">{component.description}</p>
            </div>
            <SupportCard />
        </ComponentDetailShell>
    );
}
