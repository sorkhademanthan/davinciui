#!/usr/bin/env node
/**
 * Read-only build footprint and cache baseline. These are local build bytes,
 * not Vercel storage billing (which includes retained deployments/deduping).
 * Run after a production build: node scripts/report-deployment-footprint.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const web = path.join(root, "apps/web");
const next = path.join(web, ".next");
if (!fs.existsSync(path.join(next, "BUILD_ID"))) {
  console.error("Production build required: pnpm --filter web build");
  process.exit(1);
}

function* files(dir) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const name = path.join(dir, item.name);
    if (item.isDirectory()) yield* files(name);
    else if (item.isFile()) yield name;
  }
}
function size(dir) {
  return [...files(dir)].reduce((sum, file) => sum + fs.statSync(file).size, 0);
}
const mib = (bytes) => Number((bytes / (1024 * 1024)).toFixed(2));
const manifest = JSON.parse(fs.readFileSync(path.join(next, "prerender-manifest.json"), "utf8"));
const routes = Object.entries(manifest.routes);
const timed = routes.filter(([, entry]) => entry.initialRevalidateSeconds !== false);
const traces = [...files(path.join(next, "server"))].filter(file => file.endsWith(".nft.json"));
const traceRows = traces.map(file => {
  const trace = JSON.parse(fs.readFileSync(file, "utf8"));
  const present = new Set();
  let bytes = 0;
  for (const relative of trace.files ?? []) {
    const name = path.resolve(path.dirname(file), relative);
    if (!fs.existsSync(name)) continue;
    const real = fs.realpathSync(name);
    if (present.has(real) || !fs.statSync(real).isFile()) continue;
    present.add(real);
    bytes += fs.statSync(real).size;
  }
  return { trace: path.relative(next, file), MiB: mib(bytes), files: present.size };
}).sort((a,b) => b.MiB - a.MiB);
console.log("Production build footprint (local uncompressed file bytes; not billed storage)");
console.table([
  { area: "Public assets", MiB: mib(size(path.join(web, "public"))) },
  { area: "Static JS/CSS/fonts", MiB: mib(size(path.join(next, "static"))) },
  { area: "Server generated output", MiB: mib(size(path.join(next, "server"))) },
]);
console.log(`Prerendered routes: ${routes.length}; deploy-time static: ${routes.length - timed.length}; timed revalidation: ${timed.length}`);
if (timed.length) console.table(timed.map(([route, value]) => ({ route, interval: value.initialRevalidateSeconds })));
console.log("Largest individual traces (shared files may appear in multiple traces; do not sum)");
console.table(traceRows.slice(0, 10));
