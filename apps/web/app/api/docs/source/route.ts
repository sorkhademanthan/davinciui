import { NextRequest, NextResponse } from "next/server"
import { highlightCode } from "@/lib/shiki"
import { readComponentSource } from "@/lib/source-code"
import type { BundledLanguage } from "shiki"

const LANGUAGE_WHITELIST = new Set<BundledLanguage>(["tsx", "typescript", "bash", "json"])

// Keep the highlighting endpoint cheap: reject oversized bodies before
// parsing/highlighting so a single request cannot pin CPU or memory.
const MAX_BODY_BYTES = 512 * 1024
const MAX_CODE_LENGTH = 200_000

// Small in-instance LRU so repeated requests (static snippets, or the same
// personalized snippet opened by many visitors) do not re-run Shiki and burn
// Active CPU — the binding compute limit on the Hobby plan.
const MAX_HTML_CACHE_ENTRIES = 256
const htmlCache = new Map<string, string>()

function readCachedHtml(key: string): string | undefined {
  const cached = htmlCache.get(key)
  if (cached === undefined) return undefined
  htmlCache.delete(key)
  htmlCache.set(key, cached)
  return cached
}

function writeCachedHtml(key: string, html: string) {
  if (!htmlCache.has(key) && htmlCache.size >= MAX_HTML_CACHE_ENTRIES) {
    const oldest = htmlCache.keys().next().value
    if (oldest !== undefined) htmlCache.delete(oldest)
  }
  htmlCache.set(key, html)
}

function cachedHighlight(code: string, lang: BundledLanguage) {
  const key = `${lang}\u0000${code}`
  const cached = readCachedHtml(key)
  if (cached !== undefined) return Promise.resolve(cached)
  return highlightCode(code, lang).then((html) => {
    writeCachedHtml(key, html)
    return html
  })
}

function payloadTooLarge() {
  return NextResponse.json({ error: "Payload too large" }, { status: 413 })
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? "0")
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return payloadTooLarge()
  }

  let payload: { component?: string; code?: string; lang?: string }
  try {
    const raw = await request.text()
    if (raw.length > MAX_BODY_BYTES) return payloadTooLarge()
    payload = JSON.parse(raw) as typeof payload
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 })
  }

  try {
    const requestedLang = (payload.lang || "tsx") as BundledLanguage
    const lang = LANGUAGE_WHITELIST.has(requestedLang) ? requestedLang : "tsx"

    if (payload.component) {
      const componentName = payload.component.trim()
      if (!/^[a-z0-9-]+$/i.test(componentName)) {
        return NextResponse.json({ error: "Invalid component name" }, { status: 400 })
      }

      const source = await readComponentSource(componentName)
      if (!source) {
        return NextResponse.json({ error: "Source not found" }, { status: 404 })
      }

      const html = await cachedHighlight(source.trim(), lang)
      return NextResponse.json({ code: source, html })
    }

    if (!payload.code || typeof payload.code !== "string") {
      return NextResponse.json({ error: "Missing code" }, { status: 400 })
    }

    if (payload.code.length > MAX_CODE_LENGTH) {
      return payloadTooLarge()
    }

    const html = await cachedHighlight(payload.code.trim(), lang)
    return NextResponse.json({ html })
  } catch {
    return NextResponse.json({ error: "Unable to process request" }, { status: 500 })
  }
}
