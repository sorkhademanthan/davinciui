import { docsComponentCategories } from "@/config/docs"
import { getAllDocs } from "@/lib/docs-mdx"
import { docsOgKey, normalizeDocsOg } from "@/lib/docs-og-key"

export function categoryOgTitle(category: string) {
  return /Components$/.test(category) ? category : `${category} Components`
}

function buildCatalog() {
  const cards = [
    { title: "DavinciUI Docs", eyebrow: "Documentation" },
    { title: "About DavinciUI", eyebrow: "DavinciUI" },
    { title: "Sitemap", eyebrow: "DavinciUI" },
    ...getAllDocs().map(({ frontmatter }) => ({
      title: frontmatter.title,
      eyebrow: frontmatter.eyebrow ?? "Documentation",
    })),
    ...docsComponentCategories().map((category) => ({
      title: categoryOgTitle(category), eyebrow: "Components",
    })),
  ]
  return new Map(cards.map(({ title, eyebrow }) => [
    docsOgKey(title, eyebrow), normalizeDocsOg(title, eyebrow),
  ]))
}

let catalog: ReturnType<typeof buildCatalog> | undefined
export function docsOgCatalog() {
  return catalog ??= buildCatalog()
}
