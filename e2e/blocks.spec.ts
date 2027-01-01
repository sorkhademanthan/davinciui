import { expect, test } from "@playwright/test";

const blocks = [
  ["dashboards", "focus-deck", "Focus Deck"],
  ["footer", "alpine-footer", "Alpine Footer"],
  ["product-tours", "product-tour-01", "Product Tour"],
  ["pricing", "pricing-01", "Pricing 01"],
  ["pricing", "pricing-02", "Pricing 02"],
  ["pricing", "pricing-03", "Feature Comparison"],
] as const;

for (const [category, slug, title] of blocks) {
  test(`${title} card opens a complete guide`, async ({ page }) => {
    await page.goto("/blocks");
    const card = page
      .locator(`a[href="/blocks/${category}/${slug}"]`)
      .filter({ has: page.locator("[data-block-cover]") });
    await expect(card.locator("[data-block-cover]")).toBeVisible();
    await card.click();
    const preview = page.getByRole("region", { name: title + " preview" });
    await expect(preview).toBeVisible();
    await expect(preview.locator("iframe")).toHaveCount(0);
    for (const name of [
      "Features",
      "Installation",
      "Usage",
      "Customization",
      "Props and defaults",
      "Accessibility",
      "Light and dark mode",
    ]) {
      await expect(
        page.getByRole("heading", { name, exact: true }),
      ).toBeVisible();
    }
    await expect(page.locator("#installation")).toContainText(
      `/r/${slug}.json`,
    );
    await expect(page.locator("#usage")).toContainText(`@/components/${slug}`);
    await expect(page.locator("#customization")).toContainText(
      `@/components/${slug}`,
    );
    await page.getByRole("button", { name: "Code", exact: true }).click();
    await expect(page.getByRole("figure")).toContainText(slug + ".tsx");
  });
}

test("mobile guide allows direct jumps between sections and blocks", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/blocks/pricing/pricing-02");
  await page.getByRole("tab", { name: /Yearly/ }).click();
  await expect(page.getByRole("article").nth(1)).toContainText("$307");
  const section = page.getByRole("combobox", { name: "Jump to section" });
  await section.selectOption("features");
  await expect(
    page.getByRole("heading", { name: "Features", exact: true }),
  ).toBeInViewport();
  await page
    .getByRole("combobox", { name: "Switch block" })
    .selectOption({ label: "Focus Deck" });
  await expect(
    page.getByRole("heading", { name: "Focus Deck", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Code", exact: true }).click();
  await expect(page.getByRole("figure")).toContainText("focus-deck.tsx");
  await section.selectOption("preview");
  await expect(
    page.getByRole("region", { name: "Focus Deck preview" }),
  ).toBeInViewport();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});

test("Alpine footer grows, pauses and switches sky without changing the page theme", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/preview/alpine-footer?theme=light");
  const footer = page.locator("footer");
  await expect(footer.getByRole("link", { name: "Sitemap" })).toHaveCount(0);
  for (const name of ["Privacy", "Terms"])
    await expect(footer.getByRole("link", { name })).toBeVisible();
  await expect(footer.locator("canvas")).not.toHaveAttribute("width", "300");
  await page.getByRole("button", { name: "Grow forest" }).click();
  await page.getByRole("button", { name: "Clear forest" }).click();
  await page.getByRole("button", { name: "Pause animation" }).click();
  await page.getByRole("button", { name: "Switch to night" }).click();
  await expect(footer).toHaveAttribute("data-alpine-night", "true");
  await expect(page.locator("html")).toHaveClass(/light/);
  await page.getByRole("button", { name: "Play animation" }).click();
  await page.getByRole("button", { name: "Switch to day" }).click();
  await expect(footer).toHaveAttribute("data-alpine-night", "false");
});

test("Alpine footer works on a narrow screen with reduced motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/preview/alpine-footer?theme=dark");
  await expect(page.locator("footer")).toHaveAttribute(
    "data-alpine-night",
    "true",
  );
  await expect(
    page.getByRole("button", { name: "Pause animation" }),
  ).toBeHidden();
  await page.getByRole("button", { name: "Grow forest" }).click();
  await expect(
    page.getByRole("button", { name: "Clear forest" }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});

test("Focus Deck tracks a completed session and keeps breathing separate", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/preview/focus-deck?theme=dark");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page
    .getByRole("combobox", { name: "Focus duration" })
    .selectOption("5");
  await button("Add five minutes").click();
  await expect(page.getByRole("timer")).toHaveText("10:00");
  await button("Start focus").click();
  await page.clock.fastForward(610000);
  await expect(page.getByRole("status")).toHaveText("Session complete");
  await page.reload();
  await expect(page.getByText("Session 02", { exact: true })).toBeVisible();
  await button("Breathe").click();
  await button("Start breathing").click();
  await page.clock.fastForward(5000);
  await expect(page.getByRole("timer")).toHaveText("Hold");
  await button("Pause breathing").click();
  await button("Focus").click();
  await expect(page.getByRole("timer")).toHaveText("25:00");
  await button("Next sound").click();
  await expect(page.getByText("Forest brook")).toBeVisible();
  await button("Next sound").click();
  await expect(page.getByText("Night garden")).toBeVisible();
  await button("Next sound").click();
  await expect(page.getByText("Fireside")).toBeVisible();
  await page.getByRole("slider").press("ArrowUp");
  await expect(page.getByRole("slider")).toHaveValue("65");
  await button("Quiet mode").click();
  await expect(button("Quiet mode")).toHaveAttribute("aria-pressed", "true");
});

test("fullscreen preview controls theme, device width and block", async ({
  page,
}) => {
  await page.goto("/preview/dataflow-table?theme=light");
  const nav = page.getByRole("navigation", { name: "Preview controls" });
  await expect(nav).toBeVisible();
  await expect(page.locator("html")).toHaveClass(/light/);
  await expect
    .poll(() =>
      page.evaluate(() =>
        getComputedStyle(document.querySelector(".dataflow-root")!).getPropertyValue("--df-page").trim(),
      ),
    )
    .toBe("#F3F3F4");

  await nav.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect.poll(() => page.url()).not.toContain("theme=");
  await expect
    .poll(() =>
      page.evaluate(() =>
        getComputedStyle(document.querySelector(".dataflow-root")!).getPropertyValue("--df-page").trim(),
      ),
    )
    .toBe("#0F0F11");

  await page.locator('.dataflow-root button[aria-label="Switch to light mode"]').click();
  await expect(page.locator("html")).toHaveClass(/light/);
  await expect(
    nav.getByRole("button", { name: "Switch to dark mode" }),
  ).toBeVisible();

  const frameWidth = () =>
    page.evaluate(() =>
      Math.round(document.querySelector("main")!.parentElement!.getBoundingClientRect().width),
    );
  await nav.getByRole("button", { name: "Mobile preview" }).click();
  await expect.poll(frameWidth).toBeLessThanOrEqual(390);
  expect(page.url()).toContain("device=mobile");
  await nav.getByRole("button", { name: "Tablet preview" }).click();
  await expect.poll(frameWidth).toBeLessThanOrEqual(768);
  await nav.getByRole("button", { name: "Desktop preview" }).click();
  await expect
    .poll(frameWidth)
    .toBe(await page.evaluate(() => document.documentElement.clientWidth));
  expect(page.url()).not.toContain("device=");

  const switcher = nav.getByRole("combobox", { name: "Switch block" });
  await expect(switcher).toHaveValue("dataflow-table");
  await switcher.selectOption({ label: "Feature Comparison" });
  await expect(page).toHaveURL(/\/preview\/pricing-03$/);
  await expect(
    nav.getByRole("link", { name: /Back to Feature Comparison/ }),
  ).toHaveAttribute("href", "/blocks/pricing/pricing-03");
});

test("fullscreen preview toolbar fits on a phone screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto("/preview/dataflow-table");
  const nav = page.getByRole("navigation", { name: "Preview controls" });
  for (const name of ["Mobile preview", "Tablet preview", "Desktop preview"])
    await expect(nav.getByRole("button", { name })).toBeVisible();
  await expect(
    nav.getByRole("button", { name: /Switch to (light|dark) mode/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => ({
      nav: document.querySelector('nav[aria-label="Preview controls"]')!.scrollWidth - document.querySelector('nav[aria-label="Preview controls"]')!.clientWidth,
      doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    })),
  ).toEqual({ nav: 0, doc: 0 });
});

test("block code is loaded only when requested and reused across tab switches", async ({ page, request }) => {
  const url = "/api/blocks-code/product-tour-01";
  const registry = await (await request.get("/r/product-tour-01.json")).json();
  const source = await request.get(url);
  expect(source.ok()).toBeTruthy();
  const { files } = await source.json();
  expect(files.map(({ target, content }: { target: string; content: string }) => ({ target, content })))
    .toEqual(registry.files.map(({ target, content }: { target: string; content: string }) => ({ target, content })));
  expect(files.every((file: { highlightedContent: string }) => file.highlightedContent.includes("shiki"))).toBeTruthy();
  expect((await request.get("/api/blocks-code/unknown-block")).status()).toBe(404);

  let loads = 0;
  await page.route("**/api/blocks-code/product-tour-01", async (route) => {
    loads++;
    if (loads === 1) {
      await route.fulfill({ status: 503 });
    } else {
      await route.continue();
    }
  });
  await page.goto("/blocks/product-tours/product-tour-01");
  await expect(page.getByRole("region", { name: "Product Tour preview" })).toBeVisible();
  expect(loads).toBe(0);
  await page.getByRole("button", { name: "Code", exact: true }).click();
  const errorAlert = page.getByRole("alert").filter({ hasText: "Could not load source code" });
  await expect(errorAlert).toBeVisible();
  await errorAlert.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.locator("[data-block-code-panel]")).toBeVisible();
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await page.getByRole("button", { name: "Code", exact: true }).click();
  await expect(page.locator("[data-block-code-panel]")).toBeVisible();
  expect(loads).toBe(2);
});
