import { expect, test } from "@playwright/test";

test("component docs render content and toggle fullscreen preview", async ({
  page,
}) => {
  await page.goto("/docs/components/button");

  await expect(
    page.getByRole("heading", { level: 1, name: "Button" }),
  ).toBeVisible();
  await expect(page.getByText("Copy as Markdown")).toBeVisible();
  await expect(page.getByRole("button", { name: /Copy code/ }).first()).toBeVisible();

  await page.getByRole("button", { name: "Expand preview pane" }).click();
  await expect(
    page.locator('[data-preview-shell][data-preview-expanded="true"]'),
  ).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(
    page.locator('[data-preview-shell][data-preview-expanded="true"]'),
  ).toHaveCount(0);
});

test("fluid particle text preview stays inside the stage", async ({ page }) => {
  await page.goto("/experience/components/fluid-particle-text");
  await expect(
    page.getByRole("heading", { level: 1, name: "Fluid Particle Text" }),
  ).toBeVisible();

  const host = page.locator("[data-glyph-width-ratio]").first();
  await expect(host).toBeVisible();

  const ratio = Number(
    await host.evaluate((el) => (el as HTMLElement).dataset.glyphWidthRatio),
  );
  expect(ratio).toBeGreaterThan(0.5);
  expect(ratio).toBeLessThan(0.9);
});

test("docs pages have no horizontal overflow", async ({ page }) => {
  for (const path of ["/docs", "/docs/components", "/docs/components/button"]) {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow, path).toBe(0);
  }
});
