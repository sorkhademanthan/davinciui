import { expect, test } from "@playwright/test";

test("docs sidebar separates navigation and disclosure, and supports ranked keyboard search", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/preview/docs-sidebar?theme=light");

  const nav = page.getByRole("navigation", { name: "Documentation" });
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText("Introduction");
  await nav.getByRole("button", { name: "Expand Browse components" }).click();
  await expect(heading).toHaveText("Introduction");
  await nav
    .getByRole("button", { name: "Text Animations", exact: true })
    .click();
  await expect(heading).toHaveText("Text Animations");
  await expect(
    nav.getByRole("button", { name: "Text Animations", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    nav.getByRole("button", { name: "Collapse Browse components" }),
  ).toHaveAttribute("aria-expanded", "true");
  await nav.getByRole("button", { name: "Collapse Browse components" }).click();
  await expect(
    nav.getByRole("button", { name: "Text Animations", exact: true }),
  ).toHaveCount(0);

  const trigger = page.getByRole("button", {
    name: "Search documentation",
    exact: true,
  });
  await trigger.click();
  const search = page.getByRole("combobox", { name: "Search documentation" });
  await expect(search).toBeFocused();
  await search.fill("installation");
  await expect(page.getByRole("option").first()).toContainText("Installation");
  await search.press("Enter");
  await expect(heading).toHaveText("Installation");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await search.fill("not-a-real-page");
  await expect(
    page.getByText("No results for", { exact: false }),
  ).toBeVisible();
  await search.press("Escape");
  await expect(trigger).toBeFocused();

  await page.getByRole("button", { name: "Hide sidebar" }).click();
  await expect(nav).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Search documentation", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Show sidebar" }).click();
  await expect(nav).toBeVisible();
});

test("docs sidebar mobile drawer opens, selects a nested page and fits the viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/preview/docs-sidebar?theme=dark");
  await page.getByRole("button", { name: "Open navigation" }).click();
  const nav = page.getByRole("navigation", { name: "Documentation" });
  await expect(nav).toBeVisible();
  await nav.getByRole("button", { name: "Expand Browse components" }).click();
  await nav
    .getByRole("button", { name: "Premium Components", exact: true })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Premium Components",
  );
  await expect(nav).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Open navigation" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("documentation reading pane supports command snippets and page navigation", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/preview/docs-sidebar?theme=light");
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveText("Introduction");
  const npm = page.getByRole("button", { name: "npm", exact: true });
  await npm.click();
  await expect(npm).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("code")).toContainText("npx shadcn@latest add");
  await page.getByRole("button", { name: "Copy command" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Command copied to clipboard",
  );
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "npx shadcn@latest add https://www.davinciui.com/r/text-morph.json",
  );
  const toc = page.getByRole("navigation", { name: "On this page" });
  const install = toc.getByRole("button", { name: "Install a component" });
  await install.click();
  await expect(install).toHaveAttribute("aria-current", "location");
  await toc.getByRole("button", { name: "Related pages" }).click();
  await expect(
    toc.getByRole("button", { name: "Related pages" }),
  ).toHaveAttribute("aria-current", "location");
  const pager = page.getByRole("navigation", { name: "Page navigation" });
  await pager.getByRole("button", { name: "Next Overview" }).click();
  await expect(title).toHaveText("Overview");
  await pager.getByRole("button", { name: "Previous Introduction" }).click();
  await expect(title).toHaveText("Introduction");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('summary[aria-label="On this page"]').click();
  await page
    .getByRole("navigation", { name: "Page section menu" })
    .getByRole("button", { name: "Related pages" })
    .click();
  await expect(
    page.getByRole("navigation", { name: "Page section menu" }),
  ).toBeHidden();
  await expect(
    page.getByRole("button", { name: /Installation Add the registry/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("compact docs keeps navigation readable beside the article", async ({
  page,
}) => {
  await page.setViewportSize({ width: 638, height: 670 });
  await page.goto("/preview/docs-sidebar?theme=dark");
  const nav = page.getByRole("navigation", { name: "Documentation" });
  const label = nav.getByText("Browse components", { exact: true });
  await expect(label).toBeVisible();
  expect(
    await label.evaluate(
      (el) => el.scrollWidth <= el.clientWidth && el.clientHeight < 34,
    ),
  ).toBe(true);
  const article = page.getByRole("region", { name: "Documentation article" });
  await expect(article).toBeVisible();
  expect(await article.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
});
