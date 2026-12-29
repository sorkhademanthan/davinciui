import { docsOgCatalog } from "@/lib/docs-og-catalog"
import { docsOgKey, docsOgPath } from "@/lib/docs-og-key"
import { OG_IMAGE_VERSION } from "@/lib/seo"

// Legacy sharing URLs are retained, but can only redirect to a published card.
// Arbitrary query strings never invoke the image renderer.
export function GET(request: Request) {
  const url = new URL(request.url)
  const title = url.searchParams.get("title") ?? "DavinciUI Docs"
  const eyebrow = url.searchParams.get("eyebrow") ?? "Documentation"
  if (title.length > 512 || eyebrow.length > 256 ||
      !docsOgCatalog().has(docsOgKey(title, eyebrow))) {
    return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } })
  }
  return new Response(null, {
    status: 307,
    headers: {
      Location: `${docsOgPath(title, eyebrow)}?v=${OG_IMAGE_VERSION}`,
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  })
}
