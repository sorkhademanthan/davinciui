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
