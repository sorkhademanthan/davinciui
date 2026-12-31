/**
 * Focused M5/M6/M8/M9/M10/M11 browser QA. Run against the local dev server with Chrome:
 * node scripts/test-stadium-integration.mjs
 * Optional STADIUM_BASE_URL and STADIUM_CHROME_CHANNEL=chromium overrides.
 * Device emulation is not a physical-device GPU benchmark.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
const route =
  (process.env.STADIUM_BASE_URL ?? "http://localhost:3000") +
  "/demo/stadium-seat-explorer";
const browser = await chromium.launch({
  channel:
    process.env.STADIUM_CHROME_CHANNEL === "chromium" ? undefined : "chrome",
  headless: true,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const firstFrame = ".st-host canvas[data-triangles]";
  await page.goto(route + "?integration=1&debug=1");
  await page.locator(firstFrame).waitFor({ timeout: 45000 });
  await page.getByRole("button", { name: "Preview sightline" }).click();
  assert.equal(
    await page.getByRole("button", { name: "Seat unavailable" }).isEnabled(),
    false,
  );
  assert.match(
    await page.locator("[data-integration-confirmation]").innerText(),
    /None/,
  );
  await page.getByRole("button", { name: "Next seat →" }).click();
  assert.equal(
    await page.getByRole("button", { name: "Seat unavailable" }).isEnabled(),
    false,
  );
  await page.getByRole("button", { name: "Next seat →" }).click();
  await page.getByRole("button", { name: "Confirm seat" }).click();
  assert.match(
    await page.locator("[data-integration-confirmation]").innerText(),
    /Section 325 · Row 19 · Seat 15/,
  );
  assert.equal(
    await page
      .getByRole("button", { name: "Confirmed", exact: true })
      .isEnabled(),
    false,
  );
  // Trigger a real WEBGL_lose_context event, not merely toggle static mode.
  await page.locator(firstFrame).evaluate((canvas) => {
    const context = canvas.getContext("webgl2");
    const extension = context?.getExtension("WEBGL_lose_context");
    if (!extension) throw new Error("WEBGL_lose_context unavailable");
    extension.loseContext();
  });
  await page.getByRole("button", { name: "Retry 3D" }).waitFor();
  await page.getByRole("button", { name: "Retry 3D" }).click();
  await page.locator(firstFrame).waitFor({ timeout: 45000 });
  assert.equal(
    await page.getByRole("heading", { name: "Seat confirmed" }).count(),
    1,
  );
  // A live inventory update invalidates the local selection confirmation,
  // and release requires a new deliberate confirmation.
  await page.getByRole("button", { name: "Block sample seat 15" }).click();
  assert.equal(
    await page.getByRole("button", { name: "Seat unavailable" }).isEnabled(),
    false,
  );
  await page.getByRole("button", { name: "Release sample seat 15" }).click();
  assert.equal(
    await page.getByRole("button", { name: "Confirm seat" }).isEnabled(),
    true,
  );
  // Below-the-fold instancing starts only when its host becomes visible.
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto(route + "?integration=1&instances=2");
  const roots = page.locator(".dv-stadium");
  await roots.nth(0).locator(firstFrame).waitFor({ timeout: 45000 });
  assert.equal(await roots.nth(1).locator("canvas").count(), 0);
  await roots.nth(1).locator(".st-host").scrollIntoViewIfNeeded();
  await roots.nth(1).locator(firstFrame).waitFor({ timeout: 45000 });
  const ids = await page
    .locator(".dv-stadium [id]")
    .evaluateAll((elements) => elements.map((e) => e.id));
  assert.equal(new Set(ids).size, ids.length);
  // Mobile-sized static instances: no context needed, IDs and callbacks are independent.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(route + "?integration=1&instances=2&static=1");
  await page.waitForFunction(() =>
    document
      .querySelector("[data-integration-selection]")
      ?.textContent.includes("Seat 13"),
  );
  assert.equal(await page.locator("canvas").count(), 0);
  await roots.nth(0).getByRole("button", { name: "Review seat" }).click();
  await roots.nth(0).getByRole("button", { name: "Next seat →" }).click();
  await roots.nth(0).getByRole("button", { name: "Next seat →" }).click();
  await roots.nth(0).getByRole("button", { name: "Confirm seat" }).click();
  assert.match(
    await page.locator("[data-integration-confirmation]").nth(0).innerText(),
    /Seat 15/,
  );
  assert.match(
    await page.locator("[data-integration-confirmation]").nth(1).innerText(),
    /None/,
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  // Touch emulation: pinch in seated view and release both pointer contacts.
  const touch = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  await touch.goto(route + "?seat=3-24-19-15&stage=view&quality=performance");
  const canvas = touch.locator(firstFrame);
  await canvas.waitFor({ timeout: 45000 });
  const bounds = await canvas.boundingBox();
  const eye = await canvas.getAttribute("data-camera-position");
  const session = await touch.context().newCDPSession(touch);
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  const points = (spread) => [
    { x: x - spread, y, id: 1 },
    { x: x + spread, y, id: 2 },
  ];
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: points(30),
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: points(65),
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await touch.waitForFunction(
    () =>
      Number(document.querySelector(".st-host canvas")?.dataset.cameraZoom) >
      1.05,
  );
  assert.equal(await canvas.getAttribute("data-camera-position"), eye);
  assert.equal(
    await touch.locator(".dv-stadium").getAttribute("data-scene"),
    "view",
  );
  await touch.close();
  // M8: changing the optional shells must not restart the renderer or
  // alter the selected seat, and each shell recovers independently.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(
    route +
      "?model=sample&integration=1&debug=1&motion=reduce&crowd=0&seat=3-24-19-15&stage=view",
  );
  const shellState = (canopy, facade) =>
    page.locator(
      `.dv-stadium[data-canopy-asset="${canopy}"][data-facade-asset="${facade}"]`,
    );
  await shellState("ready", "ready").waitFor({ timeout: 45000 });
  const modelCanvas = page.locator(firstFrame);
  assert.equal(await modelCanvas.getAttribute("data-asset-triangles"), "19264");
  const position = await modelCanvas.getAttribute("data-camera-position");
  const selectedSeat = await page
    .locator("[data-integration-selection]")
    .innerText();
  await modelCanvas.evaluate((element) => {
    element.dataset.qaShellCanvas = "original";
  });
  await page.getByRole("button", { name: "Use procedural shells" }).click();
  await shellState("procedural", "procedural").waitFor({ timeout: 45000 });
  assert.equal(await modelCanvas.getAttribute("data-asset-triangles"), "0");
  await page.getByRole("button", { name: "Load GLB shells" }).click();
  await shellState("ready", "ready").waitFor({ timeout: 45000 });
  assert.equal(
    await modelCanvas.getAttribute("data-qa-shell-canvas"),
    "original",
  );
  assert.equal(
    await modelCanvas.getAttribute("data-camera-position"),
    position,
  );
  assert.equal(
    await page.locator("[data-integration-selection]").innerText(),
    selectedSeat,
  );
  await page.goto(route + "?model=partial&motion=reduce&crowd=0");
  await shellState("ready", "fallback").waitFor({ timeout: 45000 });
  assert.equal(await modelCanvas.getAttribute("data-asset-triangles"), "16192");
  await page.getByRole("button", { name: "Retry models" }).click();
  await shellState("ready", "fallback").waitFor({ timeout: 45000 });
  await page.goto(route + "?model=missing&motion=reduce&crowd=0");
  await shellState("fallback", "ready").waitFor({ timeout: 45000 });
  assert.equal(await modelCanvas.getAttribute("data-asset-triangles"), "3072");
  const downloads = [];
  page.on("request", (request) => {
    if (request.url().includes("/stadium-assets/"))
      downloads.push(request.url());
  });
  await page.goto(route + "?model=sample&static=1");
  await page.locator(".dv-stadium").waitFor();
  assert.equal(await page.locator("canvas").count(), 0);
  assert.deepEqual(downloads, []);
  // Detailed PBR assets remain small and retain both procedural QA states.
  await page.goto(
    route + "?model=detail&inspection=exterior&environment=night&crowd=0",
  );
  await shellState("ready", "ready").waitFor({ timeout: 45000 });
  assert.equal(await modelCanvas.getAttribute("data-asset-triangles"), "47870");
  // M11.2: permanent skeleton stays while either shell is visible/hidden.
  for (const [name, value] of [
    ["geometry-revision", "m11.2-cable-roof"],
    ["roof-bays", "92"],
    ["roof-supports", "46"],
    ["roof-cable-runs", "184"],
    ["roof-members", "10274"],
    ["roof-skin", "visible"],
  ])
    assert.equal(await modelCanvas.getAttribute("data-" + name), value);
  await page.goto(
    route + "?model=detail&inspection=roof-structure&appearance=daylight",
  );
  await shellState("ready", "ready").waitFor({ timeout: 45000 });
  assert.equal(await modelCanvas.getAttribute("data-roof-skin"), "hidden");
  assert.equal(
    await modelCanvas.getAttribute("data-fabric-light-active"),
    "false",
  );
  assert.equal(await modelCanvas.getAttribute("data-roof-members"), "10274");
  await page.goto(
    route + "?model=missing&inspection=roof-structure&appearance=daylight",
  );
  await shellState("fallback", "ready").waitFor({ timeout: 45000 });
  assert.equal(await modelCanvas.getAttribute("data-roof-skin"), "hidden");
  assert.equal(
    await modelCanvas.getAttribute("data-fabric-light-active"),
    "false",
  );
  await page.goto(route + "?inspection=roof-underside&appearance=daylight");
  await modelCanvas.waitFor({ timeout: 45000 });
  assert.equal(
    await modelCanvas.getAttribute("data-canopy-asset"),
    "procedural",
  );
  assert.equal(await modelCanvas.getAttribute("data-roof-skin"), "visible");
  assert.equal(
    await modelCanvas.getAttribute("data-fabric-light-active"),
    "true",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(
    route +
      "?model=detail&seat=3-12-12-13&stage=view&crowd=90&match=0&quality=performance",
  );
  await shellState("ready", "ready").waitFor({ timeout: 45000 });
  await page.waitForFunction(
    () => Number(document.querySelector("canvas")?.dataset.crowdTime) > 0.1,
  );
  assert.equal(await modelCanvas.getAttribute("data-players"), "0");
  assert.equal(await modelCanvas.getAttribute("data-near-spectators"), "220");
  assert.ok(
    Number(await modelCanvas.getAttribute("data-animated-supporters")) <= 36,
  );
  const beforeCrowdTime = Number(
    await modelCanvas.getAttribute("data-crowd-time"),
  );
  await page.waitForFunction(
    (before) =>
      Number(document.querySelector("canvas")?.dataset.crowdTime) > before,
    beforeCrowdTime,
  );
  await page.goto(
    route +
      "?model=detail&seat=3-12-12-13&stage=view&crowd=90&match=0&quality=performance&motion=reduce",
  );
  await shellState("ready", "ready").waitFor({ timeout: 45000 });
  assert.equal(await modelCanvas.getAttribute("data-animated-supporters"), "0");
  assert.equal(await modelCanvas.getAttribute("data-reduced-motion"), "true");
  assert.equal(await modelCanvas.getAttribute("data-crowd-time"), null);
  await page.goto(
    route +
      "?model=detail&inspection=player-detail&crowd=0&character=procedural",
  );
  await page
    .locator('canvas[data-player-rig="fixed-length-limbs"]')
    .waitFor({ timeout: 45000 });
  assert.equal(await modelCanvas.getAttribute("data-players"), "22");

  await page.goto(route + "?character=rig&inspection=player-detail&crowd=0");
  await page
    .locator('.dv-stadium[data-player-asset="ready"]')
    .waitFor({ timeout: 45000 });
  assert.equal(await modelCanvas.getAttribute("data-rigged-players"), "22");
  assert.equal(
    await modelCanvas.getAttribute("data-player-rig"),
    "davinci-football-v1",
  );
  assert.equal(
    await modelCanvas.getAttribute("data-player-asset-triangles"),
    String(
      JSON.parse(
        readFileSync(
          new URL(
            "../apps/web/public/stadium-assets/player-manifest.json",
            import.meta.url,
          ),
          "utf8",
        ),
      ).triangles,
    ),
  );
  assert.equal(
    await modelCanvas.getAttribute("data-character-revision"),
    "h31-human-v4",
  );
  assert.equal(
    Number(await modelCanvas.getAttribute("data-visible-rigged-players")) +
      Number(await modelCanvas.getAttribute("data-compact-players")),
    22,
  );
  await page.goto(
    route +
      "?model=detail&inspection=crowd-portrait&appearance=daylight&crowd=90",
  );
  await page
    .locator('canvas[data-hero-spectators="64"][data-crowd-hair-styles="6"]')
    .waitFor({ timeout: 45000 });
  assert.equal(await modelCanvas.getAttribute("data-spectators"), "80697");
  await page.goto(route + "?inspection=player-portrait&character=rig");
  await page
    .locator('canvas[data-player-asset="ready"]')
    .waitFor({ timeout: 45000 });
  assert.ok(
    Number(await modelCanvas.getAttribute("data-visible-rigged-players")) > 0,
  );
  await page.goto(
    route + "?character=invalid&inspection=player-detail&crowd=0",
  );
  await page
    .locator('.dv-stadium[data-player-asset="fallback"]')
    .waitFor({ timeout: 45000 });
  assert.equal(
    await modelCanvas.getAttribute("data-player-rig"),
    "fixed-length-limbs",
  );
  assert.equal(await modelCanvas.getAttribute("data-players"), "22");
  await page.goto(
    route +
      "?character=rig&seat=3-12-12-13&stage=view&crowd=90&match=1&quality=performance",
  );
  await page
    .locator('.dv-stadium[data-player-asset="ready"]')
    .waitFor({ timeout: 45000 });
  assert.equal(
    await modelCanvas.getAttribute("data-crowd-shader-motion"),
    "true",
  );
  assert.equal(await modelCanvas.getAttribute("data-lighting-preset"), "night");
  await page
    .locator('summary[aria-label="Sound off — audio settings"]')
    .click();
  assert.equal(
    await page.getByRole("button", { name: "Play sound" }).isDisabled(),
    (await page.locator(".dv-stadium").getAttribute("data-audio-mode")) !==
      "soundscape",
  );
  await page.getByLabel("Stadium acoustics").uncheck();
  assert.equal(
    await page.locator(".dv-stadium").getAttribute("data-audio-spatial"),
    "false",
  );
  assert.equal(
    await page.locator(".dv-stadium").getAttribute("data-audio-state"),
    "off",
  );
  await page.goto(
    route +
      "?character=rig&seat=3-12-12-13&stage=view&crowd=90&match=1&quality=performance&motion=reduce",
  );
  await page
    .locator('.dv-stadium[data-player-asset="ready"]')
    .waitFor({ timeout: 45000 });
  assert.equal(
    await modelCanvas.getAttribute("data-crowd-shader-motion"),
    "false",
  );

  // M10: benchmark only runs when explicitly requested; same live seat,
  // density, model assets, and 22 players at the compact performance tier.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(
    route +
      "?model=detail&seat=3-12-12-13&stage=view&crowd=90&match=1&quality=performance&benchmark=1&benchmarkViewport=compact",
  );
  await page
    .locator(
      '.dv-stadium[data-player-asset="ready"][data-canopy-asset="ready"][data-facade-asset="ready"]',
    )
    .waitFor({ timeout: 45000 });
  assert.equal(await modelCanvas.getAttribute("data-crowd-chunks"), "72");
  assert.equal(
    await modelCanvas.getAttribute("data-crowd-lod"),
    "compact-frustum",
  );
  assert.equal(
    await modelCanvas.getAttribute("data-seat-lod"),
    "compact-shell",
  );
  assert.equal(await modelCanvas.getAttribute("data-spectators"), "80697");
  assert.equal(
    await modelCanvas.getAttribute("data-lighting-model"),
    "linear-hdr-v2-transmission",
  );
  assert.equal(
    await modelCanvas.getAttribute("data-material-revision"),
    "pbr-v3",
  );
  assert.equal(
    await modelCanvas.getAttribute("data-fabric-transmission"),
    "0.14",
  );

  assert.equal(await modelCanvas.getAttribute("data-shadow-map-size"), "0");
  assert.equal(
    await modelCanvas.getAttribute("data-fabric-light-active"),
    "false",
  );
  await page.getByText("Atmosphere", { exact: true }).click();
  // M11.5: asset lifecycle reuses validated bytes, not decoded GPU objects.
  const originalCamera = await modelCanvas.getAttribute("data-camera-position");
  assert.equal(
    await modelCanvas.getAttribute("data-asset-cache-bytes"),
    "2501312",
  );
  const misses = await modelCanvas.getAttribute("data-asset-cache-misses");
  await page.getByLabel("On-pitch activity").uncheck();
  await page
    .locator('canvas[data-players="0"][data-player-asset="procedural"]')
    .waitFor();
  assert.equal(await modelCanvas.getAttribute("data-match-energy"), "0.000");
  await page.getByLabel("On-pitch activity").check();
  await page
    .locator('canvas[data-rigged-players="22"][data-asset-cache-hits="1"]')
    .waitFor({ timeout: 45000 });
  assert.equal(
    await modelCanvas.getAttribute("data-asset-cache-misses"),
    misses,
  );
  assert.equal(
    await modelCanvas.getAttribute("data-camera-position"),
    originalCamera,
  );
  await page
    .locator('canvas[data-benchmark-status="sampling"]')
    .waitFor({ timeout: 45000 });
  assert.ok(
    Number(await modelCanvas.getAttribute("data-benchmark-total-samples")) >=
      30,
  );
  assert.ok(
    Number(await modelCanvas.getAttribute("data-benchmark-textures-peak")) >=
      Number(
        await modelCanvas.getAttribute("data-benchmark-textures-baseline"),
      ),
  );
  assert.ok(Number(await modelCanvas.getAttribute("data-first-frame-ms")) > 0);
  await page.getByLabel("Crowd occupancy").selectOption("0");
  await page.locator('canvas[data-spectators="0"]').waitFor();
  assert.equal(
    await modelCanvas.getAttribute("data-occupied-crowd-chunks"),
    "0",
  );
  await page.getByLabel("Lighting").selectOption("daylight");
  await page.locator('canvas[data-lighting-preset="daylight"]').waitFor();
  assert.equal(await modelCanvas.getAttribute("data-shadow-map-size"), "1024");
  assert.equal(
    await modelCanvas.getAttribute("data-fabric-light-active"),
    "true",
  );
  assert.equal(await modelCanvas.getAttribute("data-rigged-players"), "22");
  assert.deepEqual(errors, []);
  console.log("M5/M6/M8/M9/M10/M11.5 browser integration checks passed.");
} finally {
  await browser.close();
}
