import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import ts from "typescript";
const file = resolve("packages/ui/src/components/stadium-seat-explorer.tsx");
const source =
  readFileSync(file, "utf8") +
  "\nexport { TURF_FIELD, TURF_PAINT_GLSL, TECHNICAL_AREA, TECHNICAL_AREA_PAINT_GLSL, DUGOUT_LAYOUT, createTurfDetailPixels, createGrassTileGeometry, grassTiles, grassRadius, grassTileTriangles, GRASS_TILE_LIMIT };";
const output = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    jsx: ts.JsxEmit.ReactJSX,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true,
  },
}).outputText;
const loaded = { exports: {} };
new Function("require", "module", "exports", output)(
  createRequire(file),
  loaded,
  loaded.exports,
);
const g = loaded.exports;
assert.deepEqual(g.TURF_FIELD, {
  halfLength: 52.5,
  halfWidth: 34,
  paint: 0.12,
  spotRadius: 0.11,
});
assert.match(g.TURF_PAINT_GLSL, /p\.x-52\.44/);
assert.match(g.TURF_PAINT_GLSL, /p\.y-33\.94/);
assert.match(g.TURF_PAINT_GLSL, /d-0\.06/);
assert.match(g.TURF_PAINT_GLSL, /length\(penalty\)\)-0\.11/);
// Technical areas are aligned to the two shelters, not reflected across
// the pitch. Validate the generated shader constants and the dash SDF model.
const a = g.TECHNICAL_AREA;
const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-8);
close(a.front - a.paint / 2 - g.TURF_FIELD.halfWidth, 1);
close(a.halfWidth + a.paint / 2 - g.DUGOUT_LAYOUT.halfWidth, 1);
assert.ok(a.front + a.paint / 2 < g.DUGOUT_LAYOUT.front);
assert.ok(a.back - a.paint / 2 > g.DUGOUT_LAYOUT.back);
assert.ok(a.back + a.paint / 2 < 38.25); // existing board plane
assert.ok(a.center > a.halfWidth + a.paint / 2);
assert.match(g.TECHNICAL_AREA_PAINT_GLSL, /front=35\.05, back=37\.65/);
assert.match(g.TECHNICAL_AREA_PAINT_GLSL, /halfWidth=7\.45/);
assert.match(g.TECHNICAL_AREA_PAINT_GLSL, /abs\(point\.x\)-12\.00/);
assert.match(g.TECHNICAL_AREA_PAINT_GLSL, /halfCore=0\.225/);
assert.match(g.TECHNICAL_AREA_PAINT_GLSL, /point\.y<front/);
function dash(along, across, span, intervals) {
  const spacing = span / intervals;
  const center =
    Math.floor(Math.max(0, Math.min(along, span)) / spacing + 0.5) * spacing;
  const half = (a.dash - a.paint) / 2;
  const lo = Math.max(center - half, 0),
    hi = Math.min(center + half, span);
  return Math.hypot(Math.max(lo - along, along - hi, 0), across) - a.paint / 2;
}
function painted(x, z) {
  const localX = Math.abs(x) - a.center;
  return (
    Math.min(
      dash(
        localX + a.halfWidth,
        Math.min(Math.abs(z - a.front), Math.abs(z - a.back)),
        a.halfWidth * 2,
        a.horizontalIntervals,
      ),
      dash(
        z - a.front,
        Math.abs(Math.abs(localX) - a.halfWidth),
        a.back - a.front,
        a.verticalIntervals,
      ),
    ) < 0
  );
}
for (const center of g.DUGOUT_LAYOUT.centers) {
  const left = center - a.halfWidth,
    right = center + a.halfWidth;
  const dx = (2 * a.halfWidth) / a.horizontalIntervals,
    dz = (a.back - a.front) / a.verticalIntervals;
  assert.ok(dx > a.dash && dz > a.dash);
  for (const z of [a.front, a.back]) {
    for (let i = 0; i <= a.horizontalIntervals; i++)
      assert.ok(painted(left + i * dx, z));
    for (let i = 0; i < a.horizontalIntervals; i++)
      assert.ok(!painted(left + (i + 0.5) * dx, z));
  }
  for (const x of [left, right]) {
    for (let i = 0; i <= a.verticalIntervals; i++)
      assert.ok(painted(x, a.front + i * dz));
    for (let i = 0; i < a.verticalIntervals; i++)
      assert.ok(!painted(x, a.front + (i + 0.5) * dz));
  }
  assert.ok(!painted(center, (a.front + a.back) / 2));
  assert.ok(!painted(center, -a.front));
  assert.ok(!painted(center, g.TURF_FIELD.halfWidth));
}
assert.ok(!painted(0, a.front));
const detail = g.createTurfDetailPixels();
assert.equal(detail.length, 256 * 256 * 4);
assert.deepEqual(detail, g.createTurfDetailPixels());
for (let channel = 0; channel < 4; channel++)
  assert.ok(
    new Set(detail.filter((_, i) => i % 4 === channel)).size > 20,
    `channel ${channel} varies`,
  );
const overlap = (a, b) => {
  const map = new Map(a.map((t) => [`${t.x}:${t.z}`, t.rotation]));
  for (const t of b)
    if (map.has(`${t.x}:${t.z}`))
      assert.equal(t.rotation, map.get(`${t.x}:${t.z}`));
};
for (const quality of ["high", "performance"]) {
  const geo = g.createGrassTileGeometry(quality),
    again = g.createGrassTileGeometry(quality);
  const p = geo.getAttribute("position"),
    r = geo.getAttribute("stGrassRoot"),
    n = geo.getAttribute("normal");
  assert.equal(geo.index.count / 3, g.grassTileTriangles(quality));
  assert.deepEqual(p.array, again.getAttribute("position").array);
  assert.equal(p.count, r.count);
  assert.equal(p.count, n.count);
  for (let i = 0; i < p.count; i++) {
    assert.ok(p.getY(i) >= 0 && p.getY(i) < 0.04);
    assert.ok(
      Math.abs(p.getX(i) - r.getX(i)) < 0.025 &&
        Math.abs(p.getZ(i) - r.getY(i)) < 0.025,
    );
    assert.ok(
      Number.isFinite(n.getX(i)) &&
        Number.isFinite(n.getY(i)) &&
        Number.isFinite(n.getZ(i)),
    );
  }
  for (const z of [-37.5, -34.5, 34.5, 37.5])
    for (let x = -47.5; x <= 47.5; x += 1) {
      const tiles = g.grassTiles(x, z, quality);
      assert.ok(tiles.length <= g.GRASS_TILE_LIMIT);
      assert.equal(
        tiles.length,
        new Set(tiles.map((t) => `${t.x}:${t.z}`)).size,
      );
      for (const t of tiles) {
        assert.ok(Math.abs(t.x) <= 57 && Math.abs(t.z) <= 38.5);
        assert.ok(
          Math.hypot(t.x - x, t.z - z) <= g.grassRadius(quality) + 1.450001,
        );
      }
      overlap(tiles, g.grassTiles(x + 1, z, quality));
    }
  geo.dispose();
  again.dispose();
}
assert.ok(g.grassRadius("performance") < g.grassRadius("high"));
assert.ok(g.grassTileTriangles("performance") < g.grassTileTriangles("high"));
console.log(
  "Turf checks passed: deterministic four-channel tile, metre marking constants, two technical-area layouts and dash gaps, bounded stable tile placement, blade dimensions, and two LOD geometry budgets.",
);
