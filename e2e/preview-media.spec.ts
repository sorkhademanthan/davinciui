import { expect, test, type Page } from "@playwright/test";
import path from "node:path";

const video = "[data-preview-video]";
const mediaPattern = "https://videos.ctfassets.net/**";
const fixture = path.resolve("apps/web/public/preview-videos/home/scroll-reveal-image/scroll-reveal-image-dark.mp4");

async function openGallery(page: Page) {
  await page.mouse.move(0, 0);
  await page.goto("/experience/components");
  await page.getByPlaceholder("Search components…").fill("focus carousel");
  const card = page.locator('a[href="/experience/components/focus-carousel"]').last();
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator("img").first()).toBeVisible();
  return card;
}

test("gallery defers media until sustained intent and tears it down when hidden", async ({ page }) => {
  const requests: string[] = [];
  await page.route(mediaPattern, async (route) => {
    requests.push(route.request().url());
    await route.fulfill({ path: fixture, contentType: "video/mp4" });
  });
  const card = await openGallery(page);
  await expect(page.locator(video)).toHaveCount(0);
  expect(requests).toHaveLength(0);

  // A cursor rapidly crossing the card should never attach a media source.
  await card.evaluate((element) => {
    element.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }));
    element.dispatchEvent(new PointerEvent("pointerout", { bubbles: true, pointerType: "mouse", relatedTarget: document.body }));
  });
  await page.waitForTimeout(250);
  expect(requests).toHaveLength(0);

  await card.hover();
  await expect(card.locator(video)).toHaveCount(1);
  await expect.poll(() => requests.length).toBeGreaterThan(0);
  expect(requests.every((url) => !new URL(url).search)).toBeTruthy();
  await expect(card.locator("img").first()).toBeVisible();

  // Hidden-tab playback must stop, even if the pointer is still on the card.
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.locator(video)).toHaveCount(0);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(card.locator(video)).toHaveCount(1);
  await page.mouse.move(0, 0);
  await expect(page.locator(video)).toHaveCount(0);
});

test("reduced motion and data saver suppress automatic video requests", async ({ page }) => {
  let requests = 0;
  await page.route(mediaPattern, async (route) => {
    requests++;
    await route.fulfill({ path: fixture, contentType: "video/mp4" });
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const card = await openGallery(page);
  await card.hover();
  await page.waitForTimeout(300);
  await expect(page.locator(video)).toHaveCount(0);
  expect(requests).toBe(0);

  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: Object.assign(new EventTarget(), { saveData: true, effectiveType: "4g" }),
    });
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const saverCard = await openGallery(page);
  await saverCard.hover();
  await page.waitForTimeout(300);
  await expect(page.locator(video)).toHaveCount(0);
  expect(requests).toBe(0);
});

test.describe("touch preview", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("a deliberate tap plays a selected preview even with data saver", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", {
        configurable: true,
        value: Object.assign(new EventTarget(), { saveData: true, effectiveType: "4g" }),
      });
    });
    await page.route(mediaPattern, (route) => route.fulfill({ path: fixture, contentType: "video/mp4" }));
    const card = await openGallery(page);
    await expect(page.locator(video)).toHaveCount(0);
    await card.locator("[data-preview-activate]").tap();
    await expect(card.locator(video)).toHaveCount(1);
    await expect(page).toHaveURL(/\/experience\/components$/);
  });
});

// Verify the optimized Contentful links shipped by the actual production build.
// The CDN response is mocked so CI tests URL selection and lifecycle without
// downloading large media or depending on Contentful availability.
for (const [slug, query] of [
  ["silk-aurora", "silk aurora"],
  ["wavy-flow-carousel", "wavy flow carousel"],
] as const) {
  for (const theme of ["light", "dark"] as const) {
    test(`${slug} serves the reviewed ${theme} preview only on intent`, async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
      const requests: string[] = [];
      await page.route(mediaPattern, async (route) => {
        requests.push(route.request().url());
        await route.fulfill({ path: fixture, contentType: "video/mp4" });
      });
      await page.mouse.move(0, 0);
      await page.goto("/experience/components");
      await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${theme}\\b`));
      await page.getByPlaceholder("Search components…").fill(query);
      const card = page.locator(`a[href="/experience/components/${slug}"]`).last();
      await card.scrollIntoViewIfNeeded();
      await expect(card.locator("img").first()).toBeVisible();
      await expect(card.locator(video)).toHaveCount(0);
      expect(requests).toHaveLength(0);

      await card.hover();
      await expect(card.locator(video)).toHaveCount(1);
      await expect.poll(() => requests.length).toBeGreaterThan(0);
      const expected = new RegExp(`/optimized-${slug}-${theme}-[a-f0-9]{12}/[^/]+/${slug}-${theme}\\.mp4$`);
      expect(requests.every(url => expected.test(new URL(url).pathname))).toBe(true);
      await page.mouse.move(0, 0);
      await expect(card.locator(video)).toHaveCount(0);
    });
  }
}
