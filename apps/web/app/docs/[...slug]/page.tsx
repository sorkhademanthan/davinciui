import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { MDXRemote } from "next-mdx-remote/rsc"
import rehypeAutolinkHeadings from "rehype-autolink-headings"
import rehypePrettyCode from "rehype-pretty-code"
import rehypeSlug from "rehype-slug"

import { mdxComponents } from "@/components/mdx/mdx-components"
import { DocByline } from "@/components/doc-byline"
import { PageContextMenu } from "@/components/page-context-menu"
import {
  BreadcrumbJsonLd,
  TechArticleJsonLd,
} from "@/components/seo/breadcrumb-json-ld"
import { dvDark, dvLight } from "@/lib/code-themes"
import { getRouteUpdatedAt } from "@/lib/content-dates"
import { getDoc, getDocSlugs } from "@/lib/docs-mdx"
import { metaDescription, versionedOgUrl } from "@/lib/seo"
import { absoluteUrl } from "@/lib/site"

type Params = { slug: string[] }

const prettyCodeOptions = {
  theme: { light: dvLight, dark: dvDark },
  keepBackground: false,
  defaultLang: "plaintext",
}

const autolinkOptions = {
  behavior: "append" as const,
  properties: {
    className: ["docs-anchor"],
    ariaLabel: "Link to section",
  },
  content: {
    type: "element" as const,
    tagName: "span",
    properties: { className: ["docs-anchor-icon"] },
    children: [{ type: "text" as const, value: "#" }],
  },
}

export function generateStaticParams(): Params[] {
  return getDocSlugs().map((slug) => ({ slug }))
}

// Every docs page is generated at build time. Unknown paths return 404
// instead of spinning up a function to compile MDX on demand.
export const dynamicParams = false

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>
}): Promise<Metadata> {
  const { slug } = await params
  const doc = getDoc(slug)
  if (!doc) return {}

  const url = absoluteUrl(`/docs/${slug.join("/")}`)
  const ogUrl = versionedOgUrl(
    absoluteUrl(
      `/api/docs-og?${new URLSearchParams({
        title: doc.frontmatter.title,
        eyebrow: doc.frontmatter.eyebrow ?? "Documentation",
      }).toString()}`,
    ),
  )
  const description = doc.frontmatter.description
    ? metaDescription(doc.frontmatter.description)
    : undefined
  return {
    title: doc.frontmatter.title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: doc.frontmatter.title,
      description,
      url,
      type: "article",
      images: [{ url: ogUrl, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title: doc.frontmatter.title,
      description,
      images: [ogUrl],
    },
    robots: { index: true, follow: true },
  }
}

export default async function DocsMdxPage({
  params,
}: {
  params: Promise<Params>
}) {
  const { slug } = await params
  const doc = getDoc(slug)
  if (!doc) notFound()

  const pageMarkdown = [
    `# ${doc.frontmatter.title}`,
    "",
    doc.frontmatter.description ?? "",
    "",
    doc.content,
  ].join("\n")
  const path = `/docs/${slug.join("/")}`
  const updatedAt =
    doc.frontmatter.lastUpdated ?? getRouteUpdatedAt(path)

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", path: "/" },
          { name: "Docs", path: "/docs" },
          { name: doc.frontmatter.title, path },
        ]}
      />
      <TechArticleJsonLd
        title={doc.frontmatter.title}
        description={doc.frontmatter.description ?? ""}
        path={path}
        dateModified={updatedAt}
      />
      <div className="w-full pb-6 md:pb-8 lg:pb-10">
        <div className="relative">
          <div className="mb-3 flex md:mb-0 md:block">
            <PageContextMenu
              content={pageMarkdown}
              className="ml-auto md:ml-0 md:absolute md:right-0 md:top-0 md:z-10"
            />
          </div>
          <div className="space-y-4">
            <p className="docs-eyebrow">{doc.frontmatter.eyebrow ?? "Docs"}</p>
            <h1 className="text-[36px] font-medium leading-[1.15] tracking-tight">
              {doc.frontmatter.title}
            </h1>
            {doc.frontmatter.description ? (
              <p className="max-w-2xl text-[15px] leading-7 text-muted-foreground">
                {doc.frontmatter.description}
              </p>
            ) : null}
            <DocByline path={path} date={updatedAt} />
          </div>
        </div>
        <div className="docs-prose mt-10">
          <MDXRemote
            source={doc.content}
            components={mdxComponents}
            options={{
              mdxOptions: {
                rehypePlugins: [
                  rehypeSlug,
                  [rehypePrettyCode, prettyCodeOptions],
                  [rehypeAutolinkHeadings, autolinkOptions],
                ],
              },
            }}
          />
        </div>
      </div>
    </>
  )
}
