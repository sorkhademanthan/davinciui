/**
 * Run with the DavinciUI dev server running:
 *   node scripts/capture-stadium-architecture.mjs
 * Optional: STADIUM_BASE_URL=http://localhost:3001
 * STADIUM_APPEARANCE=daylight captures the material pass. Default is clay.
 * Optional matchday: STADIUM_ENVIRONMENT=night STADIUM_CROWD=75 STADIUM_MATCH=1
 * Artifacts are development-only (docs/stadium-seat-explorer/milestone-{1,2,3}).
 */
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
const base = process.env.STADIUM_BASE_URL ?? "http://localhost:3000";
const route = base + "/demo/stadium-seat-explorer";
const appearance = process.env.STADIUM_APPEARANCE ?? "clay";
assert.ok(["clay", "daylight"].includes(appearance));
const environment = process.env.STADIUM_ENVIRONMENT ?? "daylight";
const crowd = Number(process.env.STADIUM_CROWD ?? 0);
const match = process.env.STADIUM_MATCH === "1";
assert.ok(["daylight", "sunset", "night"].includes(environment));
assert.ok(Number.isFinite(crowd) && crowd >= 0 && crowd <= 100);
const matchday =
  appearance === "daylight" &&
  (environment !== "daylight" || crowd > 0 || match);
const appearanceRoute =
  route +
  "?appearance=" +
  appearance +
  "&environment=" +
  environment +
  "&crowd=" +
  crowd +
  "&match=" +
  (match ? "1" : "0");
const prefix = matchday
  ? `${environment}-crowd${crowd}${match ? "-match" : ""}-`
  : "";
const output = resolve(
  "docs/stadium-seat-explorer/" +
    (appearance === "clay"
      ? "milestone-1"
      : matchday
        ? "milestone-3"
        : "milestone-2"),
);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  // Canvas must actually exist and not be a fallback. The two capture frames
  // must match once the static view is settled.
  async function capture(name) {
    const canvas = page.locator(".st-host canvas");
    await canvas.waitFor({ timeout: 45000 });
    assert.equal(await page.locator(".st-fallback").count(), 0);
    await page.waitForTimeout(450);
    let prior = await canvas.screenshot({ animations: "disabled" });
    for (let i = 0; i < 6; i++) {
      const current = await canvas.screenshot({ animations: "disabled" });
      if (prior.equals(current)) break;
      prior = current;
    }
    await canvas.screenshot({
      path: resolve(output, prefix + name + ".png"),
      animations: "disabled",
    });
  }
  for (const view of [
    "plan",
    "exterior",
    "middle-tribuna",
    "lower-goal",
    "upper-corner",
  ]) {
    await page.goto(appearanceRoute + "&inspection=" + view, {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });
    assert.equal(
      await page.locator(".dv-stadium").getAttribute("data-inspection"),
      view,
    );
    assert.equal(
      await page.locator(".dv-stadium").getAttribute("data-appearance"),
      appearance,
    );
    await capture(view);
  }
  await page.goto(appearanceRoute, { waitUntil: "domcontentloaded" });
  await capture("bowl");
  await page.getByRole("button", { name: "Exterior view" }).click();
  await capture("interactive-exterior");
  await page.getByRole("button", { name: "Bowl view" }).click();
  await page.getByRole("button", { name: /Upper/ }).click();
  await page.getByRole("button", { name: "Tribuna" }).click();
  await page.getByRole("button", { name: "Explore section" }).click();
  await page.getByRole("combobox", { name: "Row" }).selectOption("19");
  await page.getByRole("combobox", { name: "Seat" }).selectOption("13");
  await page
    .getByRole("button", { name: "Row 20, seat 14", exact: true })
    .click();
  assert.equal(
    await page
      .getByRole("button", { name: "Row 20, seat 14", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  const selectedSeat = page.getByRole("button", {
    name: "Row 20, seat 14",
    exact: true,
  });
  await selectedSeat.press("ArrowRight");
  assert.equal(
    await page
      .locator('.st-seat-cell[aria-pressed="true"]')
      .getAttribute("aria-label"),
    "Row 20, seat 15",
  );
  assert.equal(await page.locator('.st-seat-cell[tabindex="0"]').count(), 1);
  await page
    .getByRole("button", { name: "Row 20, seat 15", exact: true })
    .press("ArrowLeft");
  await page.getByText("Camera", { exact: true }).click();
  await page.getByRole("button", { name: "Look right" }).press("ArrowRight");
  assert.notEqual(
    await page.locator(".st-host canvas").getAttribute("data-camera-yaw"),
    "0.000",
  );
  await page.getByRole("button", { name: "Reset camera" }).click();
  assert.equal(
    await page.locator(".st-host canvas").getAttribute("data-camera-yaw"),
    "0.000",
  );
  await page.getByText("Camera", { exact: true }).click();
  await capture("interactive-section");
  await page.getByRole("button", { name: "Preview sightline" }).click();
  await capture("interactive-sightline");
  const canvas = page.locator(".st-host canvas");
  const eye = await canvas.getAttribute("data-camera-position");
  await page.getByText("Camera", { exact: true }).click();
  await page.getByRole("button", { name: "Look right" }).click();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.waitForFunction(
    () =>
      document
        .querySelector(".st-host canvas")
        ?.getAttribute("data-camera-moving") === "false",
  );
  assert.equal(await canvas.getAttribute("data-camera-position"), eye);
  assert.equal(await canvas.getAttribute("data-camera-zoom"), "1.150");
  await page.getByText("Camera", { exact: true }).click();
  await page.getByRole("button", { name: "Next seat →" }).click();
  await page.waitForFunction(
    () =>
      document
        .querySelector(".st-host canvas")
        ?.getAttribute("data-camera-moving") === "false",
  );
  assert.notEqual(await canvas.getAttribute("data-camera-position"), eye);
  assert.equal(await canvas.getAttribute("data-camera-zoom"), "1.000");
  if (appearance === "daylight") {
    await page.getByText("Atmosphere", { exact: true }).click();
    await page
      .getByRole("combobox", { name: "Lighting" })
      .selectOption("night");
    await page
      .getByRole("combobox", { name: "Crowd occupancy" })
      .selectOption("1");
    await page.getByRole("checkbox", { name: "On-pitch activity" }).check();
    await page.waitForFunction(
      () =>
        document
          .querySelector(".st-host canvas")
          ?.getAttribute("data-spectators") === "89663",
    );
    assert.equal(
      await page.locator(".st-host canvas").getAttribute("data-players"),
      "22",
    );
    assert.equal(
      await page.locator(".dv-stadium").getAttribute("data-environment"),
      "night",
    );
    await page.getByText("Atmosphere", { exact: true }).click();
    await capture("interactive-matchday");
    await page.getByText("Atmosphere", { exact: true }).click();
    await page
      .getByRole("combobox", { name: "Crowd occupancy" })
      .selectOption("0");
    await page.getByRole("checkbox", { name: "On-pitch activity" }).uncheck();
    await page.waitForFunction(
      () =>
        document
          .querySelector(".st-host canvas")
          ?.getAttribute("data-spectators") === "0",
    );
    await page.getByText("Atmosphere", { exact: true }).click();
  }
  await page.getByRole("button", { name: "Confirm seat" }).click();
  await page.getByRole("heading", { name: "Seat confirmed" }).waitFor();
  assert.equal(
    await page.locator(".dv-stadium").getAttribute("data-scene"),
    "view",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(appearanceRoute, { waitUntil: "domcontentloaded" });
  await capture("mobile-bowl");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    "mobile viewport must not overflow",
  );
  assert.equal(
    await page.locator(".st-host canvas").getAttribute("data-render-quality"),
    "performance",
  );
  // Static no-WebGL mode and the actual context-failure path share the
  // same accessible selection UI but use different messages.
  await page.goto(appearanceRoute + "&static=1");
  await page.getByRole("button", { name: "Explore section" }).click();
  await page.getByRole("button", { name: "Review seat" }).click();
  await page.getByRole("button", { name: "Confirm seat" }).click();
  assert.equal(await page.locator(".st-host canvas").count(), 0);
  await page.getByRole("heading", { name: "Seat confirmed" }).waitFor();
  const fallbackPage = await browser.newPage({
    viewport: { width: 900, height: 700 },
    reducedMotion: "reduce",
  });
  await fallbackPage.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (!window.__stadiumAllowWebGL && /webgl/i.test(type)) return null;
      return getContext.call(this, type, ...args);
    };
  });
  await fallbackPage.goto(appearanceRoute);
  await fallbackPage.getByRole("button", { name: "Retry 3D" }).waitFor();
  await fallbackPage.getByRole("button", { name: "Explore section" }).click();
  await fallbackPage.getByRole("button", { name: "Review seat" }).click();
  await fallbackPage.getByRole("button", { name: "Confirm seat" }).click();
  await fallbackPage.getByRole("heading", { name: "Seat confirmed" }).waitFor();
  await fallbackPage.evaluate(() => {
    window.__stadiumAllowWebGL = true;
  });
  await fallbackPage.getByRole("button", { name: "Retry 3D" }).click();
  await fallbackPage
    .locator(".st-host canvas[data-triangles]")
    .waitFor({ timeout: 45000 });
  assert.equal(
    await fallbackPage.getByRole("heading", { name: "Seat confirmed" }).count(),
    1,
  );
  await fallbackPage.close();
  assert.deepEqual(errors, []);
  console.log(
    "Captured 10 views and checked interactive selection, confirmation, and mobile overflow:",
    output,
  );
} finally {
  await browser.close();
}
