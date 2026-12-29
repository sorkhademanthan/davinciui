import { expect, test } from "@playwright/test";

test("registry index and a component item are served correctly", async ({
  request,
}) => {
  const index = await request.get("/r/registry.json");
  expect(index.status()).toBe(200);
  const json = await index.json();
  expect(Array.isArray(json.items)).toBe(true);
  expect(json.items.length).toBeGreaterThan(100);

  const button = await request.get("/r/button.json");
  expect(button.status()).toBe(200);
  const item = await button.json();
  expect(item.name).toBe("button");
  expect(Array.isArray(item.files)).toBe(true);
  expect(item.files.length).toBeGreaterThan(0);
  expect(item.files[0].content?.length ?? 0).toBeGreaterThan(0);
});

test("sitemap and llms endpoints are valid", async ({ request }) => {
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect(xml).toContain("<urlset");
  expect(xml.match(/<loc>/g)?.length ?? 0).toBeGreaterThan(100);

  const llms = await request.get("/llms.txt");
  expect(llms.status()).toBe(200);
  expect(await llms.text()).toContain("DavinciUI");
});

test("important routes return 200", async ({ request }) => {
  for (const path of [
    "/",
    "/about",
    "/docs",
    "/docs/components",
    "/docs/components/button",
    "/experience/components",
    "/experience/components/spiral-media-gallery",
    "/sitemap",
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
  }
});

test("highlighting accepts published sources and rejects invalid requests", async ({ request }) => {
  const source = await request.post("/api/docs/source", { data: { component: "button" } });
  expect(source.status()).toBe(200);
  const registry = await (await request.get("/r/button.json")).json();
  const output = await source.json();
  expect(output.code).toBe(registry.files[0].content);
  expect(output.html).toContain("shiki");
  expect(source.headers()["cache-control"]).toContain("no-store");

  const code = await request.post("/api/docs/source", { data: { code: "const n = 1", lang: "typescript" } });
  expect(code.status()).toBe(200);
  expect((await code.json()).html).toContain("shiki");

  for (const [data, status] of [
    [{ component: "nonexistent-component-for-test" }, 404],
    [{ component: "../button" }, 400],
    [{ component: 123 }, 400],
    [{ code: "a".repeat(200_001) }, 413],
    [{ code: "é".repeat(300_000) }, 413],
  ] as const) {
    expect((await request.post("/api/docs/source", { data })).status()).toBe(status);
  }
});

test("published social cards remain available and arbitrary cards are rejected", async ({ request }) => {
  const legacy = await request.get("/api/docs-og?title=About+DavinciUI&eyebrow=DavinciUI&v=2", { maxRedirects: 0 });
  expect(legacy.status()).toBe(307);
  const location = legacy.headers().location;
  expect(location).toMatch(/^\/api\/docs-og\/[a-f0-9]{32}\?v=/);
  const card = await request.get(location);
  expect(card.status()).toBe(200);
  expect(card.headers()["content-type"]).toContain("image/png");
  expect((await request.get("/api/docs-og?title=Unknown+Card")).status()).toBe(404);
  expect((await request.get("/api/docs-og/invalid")).status()).toBe(404);
});
