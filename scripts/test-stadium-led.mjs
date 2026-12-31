import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import ts from "typescript";

const file = resolve("packages/ui/src/components/stadium-seat-explorer.tsx");
const source =
  readFileSync(file, "utf8") +
  "\nexport { LED_BOARD_LAYOUT, LED_CAMPAIGNS, LED_CYCLE, LED_LIGHTING, LED_SPILL_GLSL, ledCabinetPlacements, ledPlayback, PITCHSIDE_STOPS, TECHNICAL_AREA };";
const loaded = { exports: {} };
new Function(
  "require",
  "module",
  "exports",
  ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText,
)(createRequire(file), loaded, loaded.exports);
const g = loaded.exports;
const l = g.LED_BOARD_LAYOUT,
  placements = g.ledCabinetPlacements();
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);
assert.equal(placements.length, 188);
assert.equal(
  new Set(placements.map((p) => `${p.x}:${p.z}`)).size,
  placements.length,
);
for (const p of placements) {
  // All local screen normals face the origin, not the stands.
  const nx = Math.sin(p.yaw),
    nz = Math.cos(p.yaw);
  assert.ok(nx * p.x + nz * p.z < 0);
  assert.ok(p.offset >= 0);
  assert.ok(p.offset < l.longCount * l.cabinetWidth);
  assert.ok(Math.abs(p.x) === l.goalLineX || Math.abs(p.z) === l.touchlineZ);
}
for (const short of [false, true])
  for (const side of [-1, 1]) {
    const row = placements.filter(
      (p) =>
        (short ? p.x : p.z) === side * (short ? l.goalLineX : l.touchlineZ),
    );
    assert.equal(row.length, short ? l.shortCount : l.longCount);
    for (let i = 1; i < row.length; i++) {
      const a = row[i - 1],
        b = row[i];
      close(
        (b.x - a.x) * Math.cos(a.yaw) - (b.z - a.z) * Math.sin(a.yaw),
        l.cabinetWidth,
      );
      close(b.offset - a.offset, l.cabinetWidth);
    }
  }
assert.ok((l.longCount * l.cabinetWidth) / 2 < l.goalLineX);
assert.ok((l.shortCount * l.cabinetWidth) / 2 < l.touchlineZ);
assert.ok(
  g.TECHNICAL_AREA.back + g.TECHNICAL_AREA.paint / 2 < l.touchlineZ - 0.03,
);
assert.ok(l.touchlineZ - g.PITCHSIDE_STOPS["led-detail"].z > 1);
assert.ok(-Math.cos(g.PITCHSIDE_STOPS["led-detail"].yaw) > 0);
const span = g.LED_CYCLE.hold + g.LED_CYCLE.transition;
const count = g.LED_CAMPAIGNS.length;
for (let i = 0; i < count; i++) {
  assert.deepEqual(g.ledPlayback(i * span, true), {
    index: i,
    next: (i + 1) % count,
    blend: 0,
  });
  close(
    g.ledPlayback(
      i * span + g.LED_CYCLE.hold + g.LED_CYCLE.transition / 2,
      true,
    ).blend,
    0.5,
  );
  assert.ok(g.ledPlayback((i + 1) * span - 0.001, true).blend > 0.999);
}
assert.deepEqual(g.ledPlayback(count * span, true), g.ledPlayback(0, true));
assert.deepEqual(g.ledPlayback(100, false), g.ledPlayback(0, true));
assert.deepEqual(g.ledPlayback(NaN, true), g.ledPlayback(0, true));
assert.ok(g.LED_LIGHTING.night.brightness > g.LED_LIGHTING.sunset.brightness);
assert.ok(g.LED_LIGHTING.night.spill > g.LED_LIGHTING.daylight.spill);
assert.match(g.LED_SPILL_GLSL, /38\.25-a\.y/);
assert.match(g.LED_SPILL_GLSL, /56\.80-a\.x/);
assert.match(g.LED_SPILL_GLSL, /step\(0\.0,dZ\)/);
assert.match(g.LED_SPILL_GLSL, /smoothstep\(0\.0,3\.20,dZ\)/);
console.log(
  "LED checks passed: 188 unique inward-facing cabinets, continuous atlas offsets, corner and technical-area clearance, safe camera, cyclic smooth transitions, reduced motion, lighting and inward spill bounds.",
);
