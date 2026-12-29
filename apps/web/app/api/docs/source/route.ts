import { NextRequest, NextResponse } from "next/server"
import { highlightCode } from "@/lib/shiki"
import { readComponentSource } from "@/lib/source-code"
import type { BundledLanguage } from "shiki"

const LANGUAGE_WHITELIST = new Set<BundledLanguage>(["tsx", "typescript", "bash", "json"])
const MAX_BODY_BYTES = 512 * 1024
const MAX_CODE_LENGTH = 200_000
// Limit simultaneous work within an instance. The shared Shiki cache handles
// duplicate highlights and has a byte budget, including build-time callers.
const MAX_ACTIVE_REQUESTS = 8
let activeRequests = 0

function reply(body: Record<string, unknown>, status = 200, extraHeaders: Record<string, string> = {}) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...extraHeaders },
  })
}

class BodyTooLarge extends Error {}

async function readLimitedBody(request: Request) {
  if (!request.body) return ""
  const reader = request.body.getReader()
  const decoder = new TextDecoder("utf-8", { fatal: true })
  let bytes = 0
  let raw = ""
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > MAX_BODY_BYTES) {
        void reader.cancel().catch(() => {})
        throw new BodyTooLarge()
      }
      raw += decoder.decode(value, { stream: true })
    }
    return raw + decoder.decode()
  } finally {
    reader.releaseLock()
  }
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? "0")
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return reply({ error: "Payload too large" }, 413)
  }
  if (activeRequests >= MAX_ACTIVE_REQUESTS) {
    return reply({ error: "Temporarily busy" }, 503, { "Retry-After": "1" })
  }

  activeRequests++
  try {
    let payload: { component?: string; code?: string; lang?: string }
    try {
      const parsed: unknown = JSON.parse(await readLimitedBody(request))
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return reply({ error: "Invalid request" }, 400)
      }
      payload = parsed as typeof payload
      if (
        (payload.component !== undefined && typeof payload.component !== "string") ||
        (payload.code !== undefined && typeof payload.code !== "string") ||
        (payload.lang !== undefined && typeof payload.lang !== "string")
      ) {
        return reply({ error: "Invalid request" }, 400)
      }
    } catch (error) {
      return error instanceof BodyTooLarge
        ? reply({ error: "Payload too large" }, 413)
        : reply({ error: "Invalid request" }, 400)
    }

    const requestedLang = (payload.lang || "tsx") as BundledLanguage
    const lang = LANGUAGE_WHITELIST.has(requestedLang) ? requestedLang : "tsx"
    if (payload.component !== undefined) {
      const componentName = payload.component.trim()
      if (!/^[a-z0-9-]+$/.test(componentName) || componentName.length > 128) {
        return reply({ error: "Invalid component name" }, 400)
      }

      const source = await readComponentSource(componentName)
      if (!source) return reply({ error: "Source not found" }, 404)
      const html = await highlightCode(source, lang)
      return reply({ code: source, html })
    }

    if (!payload.code?.trim()) return reply({ error: "Missing code" }, 400)
    if (payload.code.length > MAX_CODE_LENGTH) return reply({ error: "Payload too large" }, 413)
    const html = await highlightCode(payload.code, lang)
    return reply({ html })
  } catch {
    return reply({ error: "Unable to process request" }, 500)
  } finally {
    activeRequests--
  }
}
