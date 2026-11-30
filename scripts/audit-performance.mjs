#!/usr/bin/env node
/**
 * Repeatable mobile Lighthouse audit for the routes that matter most.
 * Use a clean production server: delete apps/web/.next/server/route-cache
 * and restart `next start` before running, otherwise Next can serve a
 * prerendered HTML snapshot from an older build.
 *
 *   node scripts/audit-performance.mjs [--url http://localhost:3100] [--save-baseline]
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "tmp", "perf");

const args = process.argv.slice(2);
function arg(name, fallback) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : fallback;
}

const baseUrl = arg("--url", "http://localhost:3100").replace(/\/$/, "");
const saveBaseline = args.includes("--save-baseline");
const pages = [
  { name: "home", path: "/" },
  { name: "docs-component", path: "/docs/components/button" },
  { name: "experience-component", path: "/experience/components/spiral-media-gallery" },
];

fs.mkdirSync(outDir, { recursive: true });

function audit(page) {
  const outputPath = path.join(outDir, `${page.name}.json`);
  execFileSync(
    "npx",
    [
      "--yes",
      "lighthouse",
      `${baseUrl}${page.path}`,
      "--quiet",
      "--chrome-flags=--headless=new --no-sandbox --disable-gpu",
      "--form-factor=mobile",
      "--screenEmulation.mobile",
      "--output=json",
      `--output-path=${outputPath}`,
      "--only-categories=performance,accessibility,best-practices,seo",
    ],
    { cwd: root, stdio: "pipe", maxBuffer: 32 * 1024 * 1024 },
  );
  const report = JSON.parse(fs.readFileSync(outputPath, "utf8"));
  const a = report.audits;
  const requests = a["network-requests"]?.details?.items ?? [];
  const bytes = requests.reduce((sum, r) => sum + (r.transferSize ?? 0), 0);
  return {
    page: page.path,
    scores: Object.fromEntries(
      Object.entries(report.categories).map(([key, category]) => [key, category.score]),
    ),
    fcp: a["first-contentful-paint"]?.displayValue,
    lcp: a["largest-contentful-paint"]?.displayValue,
    tbt: a["total-blocking-time"]?.displayValue,
    cls: a["cumulative-layout-shift"]?.displayValue,
    requests: requests.length,
    kb: Math.round(bytes / 1024),
  };
}

const results = pages.map(audit);
const summary = Object.fromEntries(results.map((result) => [result.page, result]));
fs.writeFileSync(path.join(outDir, "latest.json"), JSON.stringify(summary, null, 2) + "\n");
if (saveBaseline) {
  fs.writeFileSync(path.join(outDir, "baseline.json"), JSON.stringify(summary, null, 2) + "\n");
}

const baselinePath = path.join(outDir, "baseline.json");
const baseline = fs.existsSync(baselinePath)
  ? JSON.parse(fs.readFileSync(baselinePath, "utf8"))
  : null;

function pct(value) {
  return value == null ? "-" : String(Math.round(value * 100));
}

console.log("\nMobile Lighthouse (production server)");
console.log("page | perf | a11y | bp | seo | FCP | LCP | TBT | CLS | req | KB");
for (const result of results) {
  const s = result.scores;
  console.log(
    [
      result.page,
      pct(s.performance),
      pct(s.accessibility),
      pct(s["best-practices"]),
      pct(s.seo),
      result.fcp,
      result.lcp,
      result.tbt,
      result.cls,
      result.requests,
      result.kb,
    ].join(" | "),
  );
}

if (baseline) {
  console.log("\nDelta vs baseline (perf, LCP, KB):");
  for (const result of results) {
    const before = baseline[result.page];
    if (!before) continue;
    const scoreDelta = Math.round(
      (result.scores.performance - before.scores.performance) * 100,
    );
    const lcpDelta = parseFloat(result.lcp) - parseFloat(before.lcp);
    console.log(
      `${result.page}: perf ${scoreDelta >= 0 ? "+" : ""}${scoreDelta}, ` +
        `LCP ${lcpDelta >= 0 ? "+" : ""}${lcpDelta.toFixed(1)}s, ` +
        `KB ${result.kb - before.kb >= 0 ? "+" : ""}${result.kb - before.kb}`,
    );
  }
} else {
  console.log("\nNo baseline yet — re-run with --save-baseline to store one.");
}

console.log(`\nReports: ${outDir}`);
