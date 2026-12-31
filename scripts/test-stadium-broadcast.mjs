import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import ts from "typescript";
const file = resolve("packages/ui/src/components/stadium-seat-explorer.tsx");
const source =
  readFileSync(file, "utf8") +
  "\nexport { BROADCAST_STATIONS, BROADCAST_PIVOT, BROADCAST_GRIP, broadcastActors, broadcastTracking, broadcastTally, broadcastOperatorGrip, broadcastOperatorPosition, broadcastClearance, pitchsidePersonnelClearance, pitchsideWalk, PITCHSIDE_STOPS, DUGOUT_LAYOUT, LED_BOARD_LAYOUT, technicalStaffPose, staffArmSolve, sampleMatchFrame, stadiumMatchEnergy };";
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
const {
  BROADCAST_STATIONS: stations,
  broadcastActors,
  broadcastTracking,
  broadcastTally,
  broadcastOperatorGrip,
  broadcastOperatorPosition,
  broadcastClearance,
  pitchsidePersonnelClearance,
  pitchsideWalk,
  PITCHSIDE_STOPS: stops,
  DUGOUT_LAYOUT: d,
  LED_BOARD_LAYOUT: led,
  technicalStaffPose,
  staffArmSolve,
  sampleMatchFrame,
  stadiumMatchEnergy,
} = loaded.exports;
const operators = broadcastActors();
assert.equal(stations.length, 4);
assert.equal(operators.length, 4);
let maxGripError = 0;
const tallySeen = new Set();
for (const [i, station] of stations.entries()) {
  const actor = operators[i];
  assert.equal(actor.role, "camera-operator");
  assert.deepEqual(
    { x: actor.x, z: actor.z },
    broadcastOperatorPosition(station),
  );
  assert.ok(Math.abs(actor.z) + 0.43 < led.touchlineZ);
  assert.ok(Math.abs(station.x) > Math.max(...d.centers) + d.halfWidth + 1);
  const sign = Math.sign(station.z);
  const start = { x: station.x, z: sign * 34.45, yaw: sign > 0 ? Math.PI : 0 };
  const blocked = pitchsideWalk(start, 1, 0, 3, true, true);
  assert.ok(broadcastClearance(blocked.x, blocked.z) >= -1e-8);
  assert.ok(Math.abs(blocked.z) < Math.abs(station.z) - 0.7);
  const open = pitchsideWalk(start, 1, 0, 3, true, false);
  assert.ok(Math.abs(open.z) > Math.abs(blocked.z) + 1);
  const escape = pitchsideWalk(
    { x: station.x, z: station.z, yaw: sign > 0 ? 0 : Math.PI },
    1,
    0,
    2,
    true,
    true,
  );
  assert.ok(broadcastClearance(escape.x, escape.z) >= 0);
  for (let step = 0; step < 800; step++) {
    const time = step * 0.125;
    const frame = sampleMatchFrame(time);
    const tracking = broadcastTracking(station, frame.ball);
    assert.ok(Number.isFinite(tracking.pan) && Math.abs(tracking.pan) <= 1.08);
    assert.ok(tracking.tilt >= -0.12 && tracking.tilt <= 0.26);
    tallySeen.add(broadcastTally(frame.ball));
    const pose = technicalStaffPose(
      actor,
      16 + i,
      time,
      frame.ball,
      stadiumMatchEnergy(frame),
      Infinity,
      0,
      true,
    );
    for (const [j, limb] of pose.limbs.entries()) {
      const side = j === 0 ? -1 : 1;
      const target = broadcastOperatorGrip(station, tracking, side);
      const arm = staffArmSolve(limb.shoulder, target, side);
      assert.ok(Math.abs(arm.shoulder.distanceTo(arm.elbow) - 0.25) < 1e-6);
      assert.ok(Math.abs(arm.elbow.distanceTo(arm.wrist) - 0.235) < 1e-6);
      maxGripError = Math.max(maxGripError, arm.wrist.distanceTo(target));
    }
  }
}
assert.equal(tallySeen.size, 4);
assert.ok(maxGripError < 0.025, "hand target error " + maxGripError);
for (const pose of Object.values(stops))
  assert.ok(pitchsidePersonnelClearance(pose.x, pose.z) >= 0);
for (const sign of [-1, 1])
  for (let x = -47; x <= 47; x += 0.1)
    assert.ok(broadcastClearance(x, sign * 34.75) > 0);
console.log(
  "Broadcast: four stations/operators, 6400 grip solves, all tally states, swept collision and continuous walking route. Maximum grip error " +
    maxGripError.toFixed(4) +
    " m.",
);
