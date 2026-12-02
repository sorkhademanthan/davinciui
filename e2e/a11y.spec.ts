import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const pages = [
  { path: "/", name: "home" },
  { path: "/experience/components", name: "gallery" },
  { path: "/docs/components/button", name: "docs component" },
  { path: "/about", name: "about" },
];

for (const { path, name } of pages) {
  test(`${name} has no serious or critical axe violations`, async ({
    page,
  }) => {
    await page.goto(path, { waitUntil: "load" });
    await page.waitForTimeout(1500);

    const results = await new AxeBuilder({ page }).analyze();
    const blocking = results.violations.filter(
      (violation) =>
        violation.impact === "serious" || violation.impact === "critical",
    );

    const summary = blocking.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => node.target.join(" ")).slice(0, 5),
    }));

    expect(blocking, JSON.stringify(summary, null, 2)).toEqual([]);
  });
}
