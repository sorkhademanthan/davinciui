#!/usr/bin/env node

const site = (process.env.SITE_URL ?? "https://www.davinciui.com").replace(/\/$/, "");
const key = process.env.INDEXNOW_KEY ?? "f8c6d6eec751b3f5b94e3391502bb6ea";
const keyLocation = `${site}/${key}.txt`;
const dryRun = process.argv.includes("--dry-run");

const sitemapResponse = await fetch(`${site}/sitemap.xml`);
if (!sitemapResponse.ok) {
  throw new Error(`Sitemap request failed: ${sitemapResponse.status}`);
}

const sitemap = await sitemapResponse.text();
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
  (match) => match[1],
);

if (urlList.length === 0) {
  throw new Error("Sitemap contains no URLs.");
}

console.log(`IndexNow: ${urlList.length} URLs from ${site}/sitemap.xml`);
console.log(`Key location: ${keyLocation}`);

if (dryRun) {
  console.log("Dry run: no request sent.");
  process.exit(0);
}

const response = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    host: new URL(site).host,
    key,
    keyLocation,
    urlList,
  }),
});

const body = await response.text();
console.log(`IndexNow response: ${response.status} ${body}`.trim());

if (!response.ok) {
  process.exit(1);
}
