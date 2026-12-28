import { expect, test } from "@playwright/test";

const preview = "/preview/product-tour-01";
const detail = "/blocks/product-tours/product-tour-01";

test("catalog links to the preview, source and installable files", async ({
  page,
  request,
}) => {
  await page.goto("/blocks");
  await page.getByRole("searchbox", { name: "Search blocks" }).fill("hotspots");
  await page.locator(`a[href="${detail}"]`).click();
  await expect(page).toHaveURL(detail);
  const frame = page.getByRole("region", { name: "Product Tour preview" });
  await expect(
    frame.getByRole("region", { name: "Product tour" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Code", exact: true }).click();
  await page.getByRole("button", { name: "orbit-dashboard.tsx" }).click();
  await expect(page.getByRole("figure")).toContainText(
    "function OrbitDashboard",
  );
  const registry = await request.get("/r/product-tour-01.json");
  expect(registry.ok()).toBeTruthy();
  const { files, type } = await registry.json();
  expect(type).toBe("registry:block");
  expect(files[0].content).toContain("export function ProductTour(");
  expect(files[1].target).toBe(
    "components/product-tour-01/orbit-dashboard.tsx",
  );
});

for (const theme of ["dark", "light"]) {
  test(`manual exploration and focus return in ${theme} mode`, async ({
    page,
  }) => {
    await page.setViewportSize({
      width: theme === "dark" ? 375 : 1280,
      height: 812,
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${preview}?theme=${theme}`);
    await expect(page.locator("html")).toHaveClass(new RegExp(theme));
    const marker = page.getByRole("button", {
      name: "Follow listener growth",
      exact: true,
    });
    await marker.click();
    await expect(page.getByRole("button", { name: "Play tour" })).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(
      page.getByRole("heading", { name: "Find your strongest channel" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(marker).toBeFocused();
    await page.getByRole("button", { name: /Start tour/ }).click();
    await expect(page.getByRole("button", { name: "Play tour" })).toBeVisible();
    await page.getByRole("button", { name: /Step 6/ }).click();
    await page.getByRole("button", { name: "Done" }).click();
    await expect(
      page.getByRole("button", { name: /Replay tour/ }),
    ).toBeFocused();
  });
}

test("guided playback advances and pauses", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(preview);
  await page.getByRole("button", { name: /Start tour/ }).click();
  await expect(
    page.getByRole("heading", { name: "Follow listener growth" }),
  ).toBeVisible({ timeout: 12000 });
  await page.getByRole("button", { name: "Pause tour" }).click();
  await expect(page.getByRole("button", { name: "Play tour" })).toBeVisible();
});
