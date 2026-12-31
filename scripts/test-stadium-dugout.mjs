import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import ts from "typescript";

const file = resolve("packages/ui/src/components/stadium-seat-explorer.tsx");
const source =
  readFileSync(file, "utf8") +
  "\nexport { DUGOUT_LAYOUT, DUGOUT_BACK_SHELL, DUGOUT_BACK_CUSHION, DUGOUT_BOLSTER, DUGOUT_PAN, dugoutShelterCurve, dugoutSeatOrigins, createDugoutGlazingGeometry, createDugoutEndGlazing, createDugoutCushionGeometry, createDugoutBeveledBox, PITCHSIDE_STOPS };";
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
const layout = g.DUGOUT_LAYOUT;
const seats = g.dugoutSeatOrigins();
assert.equal(seats.length, 24);
assert.equal(layout.bays * layout.centers.length, 16);
for (let team = 0; team < 2; team++) {
  const row = seats.filter((s) => s.team === team);
  assert.equal(row.length, 12);
  for (let i = 0; i < row.length; i++) {
    const s = row[i];
    assert.ok(Math.abs(s.x - layout.centers[team]) + 0.42 < layout.halfWidth);
    assert.ok(s.z - 0.35 > layout.front && s.z + 0.57 < layout.back);
    if (i) assert.ok(Math.abs(s.x - row[i - 1].x - layout.spacing) < 1e-9);
  }
}
const curve = g.dugoutShelterCurve();
let lastZ = layout.front,
  maximumY = 0;
for (let i = 0; i <= 100; i++) {
  const p = curve.getPoint(i / 100);
  assert.ok(p.z >= lastZ - 1e-9 && p.z <= layout.back);
  assert.ok(p.y >= layout.floor && p.y <= 2.55);
  maximumY = Math.max(maximumY, p.y);
  lastZ = p.z;
}
assert.ok(maximumY > 2.45);
function checkGeometry(geo) {
  for (const attr of ["position", "normal", "uv"]) {
    const values = geo.getAttribute(attr);
    assert.ok(values && values.array.every(Number.isFinite), attr);
  }
  const p = geo.getAttribute("position");
  const n = geo.getAttribute("normal");
  assert.equal(p.count, n.count);
  for (let i = 0; i < n.count; i++)
    assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-4);
  if (geo.index) assert.ok(geo.index.array.every((i) => i >= 0 && i < p.count));
  geo.computeBoundingBox();
  return geo.boundingBox;
}
const canopy = g.createDugoutGlazingGeometry();
const bounds = checkGeometry(canopy);
assert.equal(canopy.index.count, layout.bays * 36 * 6);
assert.ok(bounds.min.z >= layout.front && bounds.max.z <= layout.back);
const end = g.createDugoutEndGlazing();
const endBounds = checkGeometry(end);
assert.ok(endBounds.max.x - endBounds.min.x < 1e-5);
for (const profile of [
  g.DUGOUT_BACK_SHELL,
  g.DUGOUT_BACK_CUSHION,
  g.DUGOUT_BOLSTER,
  g.DUGOUT_PAN,
]) {
  const geo = g.createDugoutCushionGeometry(profile);
  checkGeometry(geo);
  // Signed volume detects reversed winding or a missing end cap.
  const p = geo.getAttribute("position"),
    ids = geo.index.array;
  let volume = 0;
  for (let i = 0; i < ids.length; i += 3) {
    const [a, b, c] = [ids[i], ids[i + 1], ids[i + 2]].map((k) => [
      p.getX(k),
      p.getY(k),
      p.getZ(k),
    ]);
    volume +=
      a[0] * (b[1] * c[2] - b[2] * c[1]) +
      a[1] * (b[2] * c[0] - b[0] * c[2]) +
      a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  assert.ok(volume > 0, "closed outward-facing cushion");
  geo.dispose();
}
const box = g.createDugoutBeveledBox(0.34, 0.1, 0.42, 0.01);
const b = checkGeometry(box);
assert.ok(Math.abs(b.max.x - b.min.x - 0.34) < 1e-6);
assert.ok(Math.abs(b.max.y - b.min.y - 0.1) < 1e-6);
assert.ok(Math.abs(b.max.z - b.min.z - 0.42) < 1e-6);
for (const stop of [
  g.PITCHSIDE_STOPS["home-detail"],
  g.PITCHSIDE_STOPS["away-detail"],
]) {
  assert.ok(stop.z <= layout.walkLimit);
  assert.ok(-Math.cos(stop.yaw) > 0, "camera looks toward shelter");
}
canopy.dispose();
end.dispose();
box.dispose();
console.log(
  "Dugout checks passed: 24 seats, 16 glass bays, bounded section, valid geometry and normals, sealed cushion winding, and safe close-up stops.",
);
