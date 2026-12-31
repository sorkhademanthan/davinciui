import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import ts from "typescript";
const file = resolve("packages/ui/src/components/stadium-seat-explorer.tsx");
const src =
  readFileSync(file, "utf8") +
  "\nexport { PHOTOGRAPHER_STATIONS, photographerActors, photographerPose, photographerClearance, pitchsidePersonnelClearance, pitchsideWalk, PITCHSIDE_STOPS, LED_BOARD_LAYOUT, BROADCAST_STATIONS, sampleMatchFrame, stadiumMatchEnergy, STAFF_GOAL_DURATION };";
const out = ts.transpileModule(src, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    jsx: ts.JsxEmit.ReactJSX,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true,
  },
}).outputText;
const loaded = { exports: {} };
new Function("require", "module", "exports", out)(
  createRequire(file),
  loaded,
  loaded.exports,
);
const {
  PHOTOGRAPHER_STATIONS: stations,
  photographerActors,
  photographerPose,
  photographerClearance,
  pitchsidePersonnelClearance,
  pitchsideWalk,
  PITCHSIDE_STOPS: stops,
  LED_BOARD_LAYOUT: led,
  BROADCAST_STATIONS: broadcast,
  sampleMatchFrame,
  stadiumMatchEnergy,
  STAFF_GOAL_DURATION,
} = loaded.exports;
const actors = photographerActors();
assert.equal(stations.length, 6);
assert.equal(stations.filter((s) => s.seated).length, 3);
assert.equal(actors.length, 6);
let maxError = 0,
  shots = 0,
  lowered = 0,
  raised = 0;
for (const [i, station] of stations.entries()) {
  assert.equal(actors[i].role, "photographer");
  assert.ok(Math.abs(station.z) + 0.55 < led.touchlineZ);
  assert.ok(
    broadcast.every((b) => Math.hypot(station.x - b.x, station.z - b.z) > 3),
  );
  const sign = Math.sign(station.z),
    start = { x: station.x, z: sign * 34.45, yaw: sign > 0 ? Math.PI : 0 };
  const blocked = pitchsideWalk(start, 1, 0, 4, true, true);
  assert.ok(photographerClearance(blocked.x, blocked.z) >= -1e-8);
  assert.ok(Math.abs(blocked.z) < Math.abs(station.z) - 0.8);
  const open = pitchsideWalk(start, 1, 0, 4, true, false);
  assert.ok(Math.abs(open.z) > Math.abs(blocked.z) + 1);
  const escape = pitchsideWalk(
    { x: station.x, z: station.z, yaw: sign > 0 ? 0 : Math.PI },
    1,
    0,
    3,
    true,
    true,
  );
  assert.ok(photographerClearance(escape.x, escape.z) >= 0);
  for (let step = 0; step < 800; step++) {
    const t = step * 0.125;
    const frame = sampleMatchFrame(t),
      energy = stadiumMatchEnergy(frame);
    for (const age of [Infinity, 1.2]) {
      const p = photographerPose(station, i, t, frame.ball, energy, age, true);
      assert.ok(Math.abs(p.pan) <= 1.2);
      assert.ok(p.raised >= 0 && p.raised <= 1);
      assert.ok(p.cameraLocal.toArray().every(Number.isFinite));
      if (age === 1.2) assert.equal(p.raised, 1);
      if (p.shot) shots++;
      if (p.raised > 0.87) raised++;
      if (p.raised < 0.5) lowered++;
      for (const limb of p.limbs) {
        assert.ok(Math.abs(limb.shoulder.distanceTo(limb.elbow) - 0.25) < 1e-6);
        assert.ok(Math.abs(limb.elbow.distanceTo(limb.wrist) - 0.235) < 1e-6);
        maxError = Math.max(maxError, limb.wrist.distanceTo(limb.target));
        assert.ok(limb.knee.y >= 0.08 && limb.ankle.y === 0.098);
        assert.ok(limb.knee.distanceTo(limb.legHip) < 0.44);
        assert.ok(limb.knee.distanceTo(limb.ankle) < 0.44);
      }
    }
    const fixed = photographerPose(
      station,
      i,
      t,
      frame.ball,
      energy,
      STAFF_GOAL_DURATION,
      false,
    );
    assert.equal(fixed.shot, false);
    assert.deepEqual(
      fixed,
      photographerPose(
        station,
        i,
        t + 9,
        frame.ball,
        energy,
        STAFF_GOAL_DURATION,
        false,
      ),
    );
  }
}
assert.ok(maxError < 0.055, "Maximum grip error " + maxError);
assert.ok(shots > 0 && lowered > 0 && raised > 0);
for (const pose of Object.values(stops))
  assert.ok(pitchsidePersonnelClearance(pose.x, pose.z) >= 0);
for (const sign of [-1, 1])
  for (let x = -47; x <= 47; x += 0.1)
    assert.ok(photographerClearance(x, sign * 34.75) > 0);
console.log(
  "Photographers: six stations, 19,200 arm solves, goal and shutter cues, grounded legs, safe navigation, reduced motion. Max grip error " +
    maxError.toFixed(4) +
    " m.",
);
