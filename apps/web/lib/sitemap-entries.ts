import { components } from "@/registry";
import { docsComponentCategories, docsConfig } from "@/config/docs";
import { categoryToSlug } from "@/lib/component-categories";
import { DOCS_SLUGS } from "@/lib/docs-slugs.generated";
import { getDocSlugs } from "@/lib/docs-mdx";
import { isHiddenComponentSlug } from "@/lib/hidden-components";
import { absoluteUrl } from "@/lib/site";
import blocksIndex from "@/registry/generated/blocks.json";
import type { BlockIndexItem } from "@/lib/blocks/types";

export type SitemapEntry = {
  url: string;
  changeFrequency: "weekly" | "monthly";
  priority: number;
};

const STATIC_PAGES: SitemapEntry[] = ([
  { url: "/", changeFrequency: "weekly", priority: 1 },
  { url: "/docs", changeFrequency: "weekly", priority: 0.9 },
  { url: "/docs/components", changeFrequency: "weekly", priority: 0.9 },
  { url: "/experience/components", changeFrequency: "weekly", priority: 0.9 },
  { url: "/docs/installation", changeFrequency: "monthly", priority: 0.7 },
  { url: "/docs/mcp", changeFrequency: "monthly", priority: 0.6 },
  { url: "/blocks", changeFrequency: "weekly", priority: 0.7 },
  { url: "/about", changeFrequency: "monthly", priority: 0.6 },
  { url: "/sponsors", changeFrequency: "monthly", priority: 0.5 },
  { url: "/sitemap", changeFrequency: "monthly", priority: 0.4 },
  { url: "/privacy-policy", changeFrequency: "monthly", priority: 0.3 },
  { url: "/terms-of-service", changeFrequency: "monthly", priority: 0.3 },
] satisfies SitemapEntry[]).map(
  (entry): SitemapEntry => ({ ...entry, url: absoluteUrl(entry.url) }),
);

export function getSitemapEntries(): SitemapEntry[] {
  // Only slugs with dedicated docs pages are indexed — the rest redirect
  // to the live gallery, so they must never appear as thin indexed pages.
  const documented = new Set<string>(
    DOCS_SLUGS.filter((slug) => !isHiddenComponentSlug(slug)),
  );

  const componentSitemap: SitemapEntry[] = Object.keys(components)
    .filter((slug) => documented.has(slug))
    .map((slug) => ({
      url: absoluteUrl(`/docs/components/${slug}`),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));

  // Documentation pages come from the same nav config that drives the
  // sidebar, plus every MDX page under content/docs.
  const docPaths = new Set<string>();
  const collect = (items: { href: string; items?: unknown }[]) => {
    for (const item of items) {
      if (item.href.startsWith("/docs") && !item.href.includes("#")) {
        docPaths.add(item.href);
      }
      if (Array.isArray(item.items)) collect(item.items as typeof items);
    }
  };
  for (const group of docsConfig.nav) collect(group.items);
  for (const slug of getDocSlugs()) docPaths.add(`/docs/${slug.join("/")}`);
  // Real page that lives outside the sidebar nav.
  docPaths.add("/docs/foundations/motion");

  const categorySitemap: SitemapEntry[] = docsComponentCategories().map(
    (category) => ({
      url: absoluteUrl(`/docs/categories/${categoryToSlug(category)}`),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    }),
  );

  const docsSitemap: SitemapEntry[] = [...docPaths]
    .filter((path) => !documented.has(path.replace("/docs/components/", "")))
    .map((path) => ({
      url: absoluteUrl(path),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    }));

  // Blocks are real, indexable pages. Their categories are derived from the
  // blocks themselves so empty categories never enter the sitemap.
  const blocks = blocksIndex as BlockIndexItem[];
  const blockCategories = [
    ...new Set(blocks.flatMap((block) => block.categories)),
  ];
  const blocksSitemap: SitemapEntry[] = [
    ...blockCategories.map((category) => ({
      url: absoluteUrl(`/blocks/${category}`),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...blocks.flatMap((block) =>
      block.categories.map((category) => ({
        url: absoluteUrl(`/blocks/${category}/${block.name}`),
        changeFrequency: "monthly" as const,
        priority: 0.6,
      })),
    ),
  ];

  return [
    ...STATIC_PAGES,
    ...categorySitemap,
    ...docsSitemap,
    ...componentSitemap,
    ...blocksSitemap,
  ].filter(
    (entry, index, all) =>
      all.findIndex((candidate) => candidate.url === entry.url) === index,
  );
}
