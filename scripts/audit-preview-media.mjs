#!/usr/bin/env node
// Read-only audit of the published preview map and locally shipped assets.
// HEAD requests inspect remote file sizes; no video downloads or CMS writes.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "apps/web/public/preview-videos/home");
const source = await fs.readFile(path.join(root, "apps/web/lib/contentful-preview-media.generated.ts"), "utf8");
const map = JSON.parse(source.slice(source.indexOf("= {") + 2).trim().replace(/;$/, "").replace(/,\s*}/g, "}"));
const assets = new Map();
const missing = [];
for (const [slug, themes] of Object.entries(map)) {
  for (const [theme, url] of Object.entries(themes)) {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.hostname !== "videos.ctfassets.net") {
      throw new Error(`Unexpected video host for ${slug}/${theme}`);
    }
    const labels = assets.get(url) ?? [];
    labels.push(`${slug}/${theme}`);
    assets.set(url, labels);
    const posterTheme = slug === "sunlight-effect" ? "light" : theme;
    try {
      await fs.access(path.join(publicDir, slug, `${slug}-${posterTheme}.webp`));
    } catch {
      missing.push(`${slug}/${posterTheme}`);
    }
  }
}

const local = [];
async function walk(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(file);
    else if (/\.(mp4|webm|webp)$/i.test(file)) {
      local.push({ name: path.relative(publicDir, file), extension: path.extname(file), bytes: (await fs.stat(file)).size });
    }
  }
}
await walk(publicDir);
const kb = (bytes) => Math.round(bytes / 1024);
console.log(`Contentful map: ${Object.keys(map).length} components, ${assets.size} unique video URLs.`);
console.log(`Poster coverage: ${missing.length ? `missing ${missing.join(", ")}` : "all mapped theme posters present"}.`);
for (const extension of [".mp4", ".webm", ".webp"]) {
  const files = local.filter((file) => file.extension === extension);
  console.log(`Local ${extension}: ${files.length} files, ${kb(files.reduce((sum, file) => sum + file.bytes, 0))} KiB total, ${kb(Math.max(0, ...files.map((file) => file.bytes)))} KiB largest.`);
}
// The existing general asset budget excludes preview directories. Keep a
// separate generous budget for card previews without affecting full demos.
const oversized = local.filter((file) => file.bytes > (file.extension === ".webp" ? 100 * 1024 : 1024 * 1024));
if (oversized.length) {
  console.error("Local preview asset budget exceeded (100 KiB poster / 1 MiB video):");
  console.table(oversized.map(({ name, bytes }) => ({ name, KiB: kb(bytes) })));
}
if (missing.length || oversized.length) process.exitCode = 1;
if (process.argv.includes("--local-only")) process.exit(process.exitCode ?? 0);

const candidates = [...assets];
async function sizeOf([url, labels]) {
  try {
    const response = await fetch(url, {
      method: "HEAD",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    const rawSize = response.headers.get("content-length");
    if (!response.ok || rawSize === null || !/^\d+$/.test(rawSize) || Number(rawSize) <= 0) {
      return { labels: labels.join(", "), error: `HTTP ${response.status}; size unavailable` };
    }
    return { labels: labels.join(", "), bytes: Number(rawSize) };
  } catch (error) {
    return { labels: labels.join(", "), error: error.cause?.code ?? error.message };
  }
}
if (!candidates.length) process.exit(process.exitCode ?? 0);
const first = await sizeOf(candidates[0]);
if (first.error && /ENOTFOUND|EAI_AGAIN|Timeout|fetch failed|ECONN/i.test(first.error)) {
  console.error(`Remote audit unavailable: ${first.error}. No remote file sizes verified; run again with internet access.`);
  process.exit(2);
}
const results = [first];
let position = 1;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (position < candidates.length) {
    const index = position++;
    results.push(await sizeOf(candidates[index]));
  }
}));
const known = results.filter((entry) => entry.bytes !== undefined).sort((a, b) => b.bytes - a.bytes);
const unknown = results.filter((entry) => entry.error);
console.log(`\nVerified remote sizes: ${known.length}/${assets.size}.\n`);
console.table(known.map(({ labels, bytes }) => ({
  preview: labels,
  KiB: kb(bytes),
  recommendation: bytes > 1024 * 1024 ? "Review compression" : "Within 1 MiB target",
})));
if (unknown.length) {
  console.table(unknown);
  console.warn("Some remote sizes are unknown; recommendations are incomplete.");
  process.exitCode = 2;
}
