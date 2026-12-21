#!/usr/bin/env node
/**
 * Regenerate apps/web/lib/contentful-preview-media.generated.ts from the
 * published Contentful `component` entries.
 *
 *   node scripts/generate-contentful-preview-media.mjs
 *   node scripts/generate-contentful-preview-media.mjs --check
 *
 * Only entries whose slug still exists in the registry and that have both
 * `previewLight` and `previewDark` assets published are included. --check
 * exits 1 when the generated file is out of date (CI-friendly).
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const REGISTRY = path.join(ROOT, "apps/web/registry/index.ts");
const OUTPUT = path.join(
  ROOT,
  "apps/web/lib/contentful-preview-media.generated.ts",
);
const CHECK = process.argv.includes("--check");

async function loadEnv() {
  const env = {};
  for (const candidate of [
    path.join(ROOT, ".env"),
    path.join(ROOT, "apps/web/.env.local"),
  ]) {
    try {
      const text = await readFile(candidate, "utf8");
      for (const raw of text.split("\n")) {
        const line = raw.trim();
        if (!line || line.startsWith("#") || !line.includes("=")) continue;
        const eq = line.indexOf("=");
        const key = line.slice(0, eq).trim();
        const value = line
          .slice(eq + 1)
          .trim()
          .replace(/^["']|["']$/g, "");
        if (key && env[key] === undefined) env[key] = value;
      }
    } catch {
      // file absent — fine
    }
  }
  return { ...env, ...process.env };
}

function registrySlugs(text) {
  const slugs = new Set();
  for (const line of text.split("\n")) {
    const match = line.match(/^ {2}(?:"([a-z0-9-]+)"|([a-z0-9-]+)):\s*\{$/);
    if (match) slugs.add(match[1] ?? match[2]);
  }
  return slugs;
}

const env = await loadEnv();
const space = env.CONTENTFUL_SPACE_ID;
const accessToken = env.CONTENTFUL_ACCESS_TOKEN;
const environment = env.CONTENTFUL_ENVIRONMENT || "master";

if (!space || !accessToken) {
  console.error(
    "CONTENTFUL_SPACE_ID and CONTENTFUL_ACCESS_TOKEN are required (apps/web/.env.local).",
  );
  process.exit(1);
}

const params = new URLSearchParams({
  content_type: "component",
  include: "2",
  limit: "500",
});
const url = `https://cdn.contentful.com/spaces/${space}/environments/${environment}/entries?${params}`;
const response = await fetch(url, {
  headers: { Authorization: `Bearer ${accessToken}` },
});
if (!response.ok) {
  console.error(`Contentful API error: ${response.status} ${response.statusText}`);
  process.exit(3);
}

const body = await response.json();
const assetsById = new Map(
  (body?.includes?.Asset ?? []).map((asset) => [asset.sys.id, asset]),
);
const slugs = registrySlugs(await readFile(REGISTRY, "utf8"));

function assetUrl(link) {
  if (
    !link ||
    link.sys?.type !== "Link" ||
    link.sys.linkType !== "Asset"
  ) {
    return null;
  }
  const asset = assetsById.get(link.sys.id);
  const fileUrl = asset?.fields?.file?.url;
  if (typeof fileUrl !== "string") return null;
  return fileUrl.startsWith("//") ? `https:${fileUrl}` : fileUrl;
}

const media = {};
for (const item of body?.items ?? []) {
  const fields = item.fields ?? {};
  const slug = fields.slug;
  if (!slug || !slugs.has(slug)) continue;
  const light = assetUrl(fields.previewLight);
  const dark = assetUrl(fields.previewDark);
  if (light && dark) media[slug] = { light, dark };
}

const ordered = Object.fromEntries(
  Object.keys(media)
    .sort()
    .map((slug) => [slug, media[slug]]),
);

let generated =
  'import type { HomePreviewOverrides } from "@/lib/home-preview-media";\n\n' +
  "export const CONTENTFUL_PREVIEW_MEDIA: HomePreviewOverrides = {\n";
for (const [slug, themes] of Object.entries(ordered)) {
  generated += `  "${slug}": {\n`;
  generated += `    "light": "${themes.light}",\n`;
  generated += `    "dark": "${themes.dark}"\n`;
  generated += "  },\n";
}
generated += "};\n";

const current = await readFile(OUTPUT, "utf8").catch(() => "");
if (CHECK) {
  if (current !== generated) {
    console.error("Contentful preview media map is out of date. Run pnpm contentful:media.");
    process.exit(1);
  }
  console.log(
    `Contentful preview media map is up to date (${Object.keys(ordered).length} entries).`,
  );
  process.exit(0);
}

if (current === generated) {
  console.log(
    `Contentful preview media map already up to date (${Object.keys(ordered).length} entries).`,
  );
} else {
  await writeFile(OUTPUT, generated, "utf8");
  console.log(
    `Wrote Contentful preview media map (${Object.keys(ordered).length} entries).`,
  );
}
