import { createHash } from "node:crypto"

export function normalizeDocsOg(title: string, eyebrow: string) {
  const clean = (value: string, max: number) => value.replace(/\s+/g, " ").trim().slice(0, max)
  return { title: clean(title, 80), eyebrow: clean(eyebrow, 40) }
}

export function docsOgKey(title: string, eyebrow: string) {
  return createHash("sha256")
    .update(JSON.stringify(normalizeDocsOg(title, eyebrow)))
    .digest("hex").slice(0, 32)
}

export function docsOgPath(title: string, eyebrow: string) {
  return `/api/docs-og/${docsOgKey(title, eyebrow)}`
}
