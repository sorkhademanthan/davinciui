import { expect, test } from "@playwright/test";

test("home renders the final hero and first showcase row on reload", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: /Beautiful Animated UI/,
    }),
  ).toBeVisible();

  await page.reload({ waitUntil: "domcontentloaded" });

  const state = await page.evaluate(() => {
    const h1 = document.querySelector("h1");
    const row = [...document.querySelectorAll("[data-home-showcase] > div")].slice(
      0,
      3,
    );
    return {
      h1Transform: h1 ? getComputedStyle(h1).transform : null,
      firstRowOpacity: row.map((el) => Number(getComputedStyle(el).opacity)),
      overflow:
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    };
  });

  expect(state.h1Transform).toBe("none");
  expect(state.firstRowOpacity).toEqual([1, 1, 1]);
  expect(state.overflow).toBe(0);
});

test("home links to the gallery and About stays out of the navbar", async ({
  page,
}) => {
  await page.goto("/");

  const header = page.locator("header").first();
  await expect(header.getByRole("link", { name: "Components" })).toBeVisible();
  await expect(header.getByRole("link", { name: "About" })).toHaveCount(0);
});

test("theme toggle switches the document theme", async ({ page }) => {
  await page.goto("/");

  const html = page.locator("html");
  const before = await html.getAttribute("class");

  await page.getByRole("button", { name: "Toggle theme" }).first().click();

  await expect
    .poll(() => html.getAttribute("class"))
    .not.toBe(before);
});
