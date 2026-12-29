import { brandOgImage } from "@/components/seo/og-image"
import { docsOgCatalog } from "@/lib/docs-og-catalog"

export const dynamic = "force-static"
export const dynamicParams = false

export function generateStaticParams() {
  return [...docsOgCatalog().keys()].map((key) => ({ key }))
}

export async function GET(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  const card = docsOgCatalog().get((await params).key)
  if (!card) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } })
  return brandOgImage(card.eyebrow, card.title, {
    "Cache-Control": "public, max-age=0, s-maxage=31536000, stale-while-revalidate=86400, immutable",
  })
}
