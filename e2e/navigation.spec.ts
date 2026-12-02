import { expect, test } from "@playwright/test";

test.describe("mobile navigation", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("site header opens the mobile navbar", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("button", { name: "Open navigation" }).click();
    const nav = page.getByRole("navigation", { name: "Mobile navigation" });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link", { name: "Components" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "About" })).toHaveCount(0);
  });

  test("docs header opens the documentation drawer", async ({ page }) => {
    await page.goto("/docs");

    await page
      .getByRole("button", { name: "Open documentation navigation" })
      .click();
    const nav = page.getByRole("navigation", { name: "Primary" });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link", { name: "MCP" })).toBeVisible();
  });
});
