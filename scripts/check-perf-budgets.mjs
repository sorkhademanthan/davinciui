#!/usr/bin/env node
/**
 * Guard the shipped bytes for the routes that matter most. Run after a
 * production build: `pnpm check:perf-budgets`.
 *
 * Budgets are gzip sizes of the unique /_next/static assets referenced by the
 * prerendered HTML, which closely matches what Lighthouse reports on mobile.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const nextDir = path.join(root, "apps", "web", ".next");

if (!fs.existsSync(path.join(nextDir, "BUILD_ID"))) {
  console.error("[perf-budgets] No production build found — run `pnpm --filter web build` first.");
  process.exit(1);
}

const routes = [
  { name: "home", html: "server/app/index.html", js: 380, css: 80 },
  {
    name: "docs component",
    html: "server/app/docs/components/button.html",
    js: 400,
    css: 80,
  },
  {
    name: "experience component",
    html: "server/app/experience/components/spiral-media-gallery.html",
    js: 410,
    css: 80,
  },
];

function gzipKb(file) {
  return zlib.gzipSync(fs.readFileSync(file)).length / 1024;
}

let failed = false;
console.log("\nInitial asset budgets (gzip KB)");
console.log("route | JS / budget | CSS / budget");
for (const route of routes) {
  const htmlPath = path.join(nextDir, route.html);
  if (!fs.existsSync(htmlPath)) {
    console.error(`[perf-budgets] Missing prerendered page: ${route.html}`);
    failed = true;
    continue;
  }

  const assets = new Set();
  const html = fs.readFileSync(htmlPath, "utf8");
  for (const match of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css))"/g)) {
    assets.add(match[1]);
  }

  let js = 0;
  let css = 0;
  for (const asset of assets) {
    const file = path.join(nextDir, asset.replace("/_next/", ""));
    if (!fs.existsSync(file)) continue;
    if (asset.endsWith(".js")) js += gzipKb(file);
    else if (asset.endsWith(".css")) css += gzipKb(file);
  }

  const jsKb = Math.round(js);
  const cssKb = Math.round(css);
  const over = jsKb > route.js || cssKb > route.css;
  if (over) failed = true;
  console.log(
    `${route.name} | ${jsKb} / ${route.js} ${jsKb > route.js ? "OVER" : ""} | ` +
      `${cssKb} / ${route.css} ${cssKb > route.css ? "OVER" : ""}`,
  );
}

if (failed) {
  console.error("\n[perf-budgets] Budget exceeded — see the OVER rows above.");
  process.exit(1);
}
console.log("\n[perf-budgets] All routes within budget.");
