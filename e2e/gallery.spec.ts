import { expect, test } from "@playwright/test";

const cards = 'a[class*="rounded-2xl"][class*="flex-col"]';

test("gallery search filters the grid and Basic subsections appear", async ({
  page,
}) => {
  await page.goto("/experience/components");
  await expect(
    page.getByRole("heading", { level: 1, name: "Components" }),
  ).toBeVisible();

  const gridLinks = page.locator(cards);
  await expect
    .poll(async () => gridLinks.count(), { timeout: 15_000 })
    .toBeGreaterThan(10);
  const initialCount = await gridLinks.count();

  const search = page.getByPlaceholder("Search components…");
  await search.fill("focus");

  await expect
    .poll(async () => gridLinks.count())
    .toBeLessThan(initialCount);

  const hrefs = await gridLinks.evaluateAll((els) =>
    els.map((el) => el.getAttribute("href")),
  );
  expect(hrefs).toContain("/experience/components/focus-carousel");

  await search.fill("");
  await page
    .getByRole("main")
    .getByRole("button", { name: "Basic", exact: true })
    .click();
  await expect(
    page.getByRole("main").getByRole("button", { name: "Actions", exact: true }),
  ).toBeVisible();
});

test("gallery header keeps search beside the intro and pills below", async ({
  page,
}) => {
  await page.goto("/experience/components");

  const h1 = await page.getByRole("heading", { level: 1 }).boundingBox();
  const search = await page
    .getByPlaceholder("Search components…")
    .boundingBox();
  const intro = await page.locator("h1 + p").boundingBox();
  const pill = await page
    .getByRole("button", { name: "All", exact: true })
    .boundingBox();

  expect(h1).not.toBeNull();
  expect(search).not.toBeNull();
  expect(intro).not.toBeNull();
  expect(pill).not.toBeNull();

  expect(Math.abs(search!.y - h1!.y)).toBeLessThan(8);
  expect(search!.x).toBeGreaterThan(h1!.x + h1!.width);
  expect(pill!.y).toBeGreaterThan(intro!.y + intro!.height);
  expect(pill!.y - (intro!.y + intro!.height)).toBeLessThan(32);
});

test("mobile gallery stacks text, search, then pills", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/experience/components");

  const h1 = await page.getByRole("heading", { level: 1 }).boundingBox();
  const search = await page
    .getByPlaceholder("Search components…")
    .boundingBox();
  const pill = await page
    .getByRole("button", { name: "All", exact: true })
    .boundingBox();

  expect(h1).not.toBeNull();
  expect(search).not.toBeNull();
  expect(pill).not.toBeNull();
  expect(search!.y).toBeGreaterThan(h1!.y + h1!.height);
  expect(pill!.y).toBeGreaterThan(search!.y + search!.height);
});
