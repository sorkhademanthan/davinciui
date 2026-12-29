import { docsOgPath } from "@/lib/docs-og-key"
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";

import { DocByline } from "@/components/doc-byline";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-json-ld";
import { docsComponentCategories } from "@/config/docs";
import {
  categoryToSlug,
  getCategoryComponents,
  getCategoryFromSlug,
  getCategoryHubPath,
  getCategoryMeta,
  getCategoryUpdatedAt,
} from "@/lib/component-categories";
import { metaDescription, versionedOgUrl } from "@/lib/seo";
import { absoluteUrl, siteConfig } from "@/lib/site";

type Params = { category: string };

// The category catalog changes only on deployment. Unknown slugs must not render on demand.
export const dynamicParams = false;

function titlesFor(category: string) {
  const endsWithComponents = /Components$/.test(category);
  return {
    heading: endsWithComponents ? category : `${category} Components`,
    metaTitle: endsWithComponents ? category : `${category} React Components`,
  };
}

export function generateStaticParams(): Params[] {
  return docsComponentCategories().map((category) => ({
    category: categoryToSlug(category),
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { category: slug } = await params;
  const category = getCategoryFromSlug(slug);
  if (!category) return {};

  const meta = getCategoryMeta(category);
  const path = getCategoryHubPath(category);
  const description = metaDescription(`${meta.tagline}. ${meta.intro}`);
  const { heading, metaTitle } = titlesFor(category);
  const ogUrl = versionedOgUrl(
    absoluteUrl(
      docsOgPath(heading, "Components"),
    ),
  );

  return {
    title: metaTitle,
    description,
    alternates: { canonical: absoluteUrl(path) },
    openGraph: {
      title: `${metaTitle} | DavinciUI`,
      description,
      url: absoluteUrl(path),
      type: "website",
      siteName: siteConfig.name,
      images: [{ url: ogUrl, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${metaTitle} | DavinciUI`,
      description,
      images: [ogUrl],
    },
    robots: { index: true, follow: true },
  };
}

export default async function CategoryHubPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { category: slug } = await params;
  const category = getCategoryFromSlug(slug);
  if (!category) notFound();

  const meta = getCategoryMeta(category);
  const items = getCategoryComponents(category);
  const path = getCategoryHubPath(category);
  const updatedAt = getCategoryUpdatedAt(category);
  const description = metaDescription(`${meta.tagline}. ${meta.intro}`);
  const { heading, metaTitle } = titlesFor(category);

  const related = meta.related
    .map((name) => getCategoryFromSlug(categoryToSlug(name)))
    .filter((name): name is string => Boolean(name) && name !== category)
    .slice(0, 4);

  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: metaTitle,
    description,
    url: absoluteUrl(path),
    dateModified: updatedAt,
    isPartOf: {
      "@type": "WebPage",
      "@id": absoluteUrl("/experience/components"),
      name: "DavinciUI Components",
    },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map((component, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: component.title,
        url: absoluteUrl(`/docs/components/${component.slug}`),
      })),
    },
  };

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", path: "/" },
          { name: "Docs", path: "/docs" },
          { name: "Components", path: "/experience/components" },
          { name: category, path },
        ]}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionSchema) }}
      />

      <div className="w-full max-w-5xl py-6 md:py-8 lg:px-8 lg:py-10">
        <Breadcrumbs
          className="mb-5"
          items={[
            { label: "Home", href: "/" },
            { label: "Docs", href: "/docs" },
            { label: "Components", href: "/experience/components" },
            { label: category },
          ]}
        />
        <header className="max-w-3xl">
          <p className="docs-eyebrow">Components</p>
          <h1 className="mt-3 text-[36px] font-medium leading-[1.15] tracking-tight">
            {heading}
          </h1>
          <p className="mt-4 max-w-2xl text-[15px] leading-7 text-muted-foreground">
            {meta.intro}
          </p>
          <DocByline date={updatedAt} className="mt-3" />
          <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
            <span className="rounded-full border px-2.5 py-1 font-mono text-xs text-muted-foreground">
              {items.length} {items.length === 1 ? "component" : "components"}
            </span>
            <Link prefetch={false}
              href="/experience/components"
              className="font-medium underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
            >
              Browse all components
            </Link>
            <Link prefetch={false}
              href="/docs/installation"
              className="font-medium underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
            >
              Installation
            </Link>
          </div>
        </header>

        <section aria-labelledby="category-components" className="mt-10">
          <h2
            id="category-components"
            className="text-sm font-semibold uppercase tracking-widest text-muted-foreground"
          >
            {category} components
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((component) => (
              <Link prefetch={false}
                key={component.slug}
                href={`/docs/components/${component.slug}`}
                className="group flex flex-col rounded-lg border bg-card p-4 transition-colors hover:bg-accent"
              >
                <h3 className="text-sm font-medium underline-offset-4 group-hover:underline">
                  {component.title}
                </h3>
                <p className="mt-1 line-clamp-3 text-sm leading-6 text-muted-foreground">
                  {component.description}
                </p>
                <p className="mt-auto pt-3 font-mono text-xs text-muted-foreground">
                  {component.slug}
                </p>
              </Link>
            ))}
          </div>
        </section>

        <div className="mt-12 grid gap-8 border-t pt-8 lg:grid-cols-2">
          <section aria-labelledby="good-for">
            <h2
              id="good-for"
              className="text-sm font-semibold uppercase tracking-widest text-muted-foreground"
            >
              Good for
            </h2>
            <ul className="mt-4 space-y-2 text-sm leading-6 text-muted-foreground">
              {meta.useCases.map((useCase) => (
                <li key={useCase} className="flex gap-2">
                  <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-foreground" />
                  <span>{useCase}</span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="related-categories">
            <h2
              id="related-categories"
              className="text-sm font-semibold uppercase tracking-widest text-muted-foreground"
            >
              Related categories
            </h2>
            <ul className="mt-4 grid gap-2">
              {related.map((name) => (
                <li key={name}>
                  <Link prefetch={false}
                    href={getCategoryHubPath(name)}
                    className="group flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm transition-colors hover:bg-muted/50"
                  >
                    <span className="font-medium">{name}</span>
                    <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="mt-12 rounded-xl border bg-muted/30 p-5">
          <h2 className="text-sm font-semibold">Add a component</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Components are copied into your project with the shadcn CLI. Replace
            the slug with any component above.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg border bg-background px-4 py-3 font-mono text-[13px]">
            <code>pnpm dlx shadcn@latest add @davinciui/&lt;component&gt;</code>
          </pre>
        </section>

        <p className="mt-8 text-sm text-muted-foreground">
          Looking for a different kind of component?{" "}
          <Link prefetch={false}
            href="/experience/components"
            className="font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
          >
            See every category
          </Link>
          .
        </p>
      </div>
    </>
  );
}
