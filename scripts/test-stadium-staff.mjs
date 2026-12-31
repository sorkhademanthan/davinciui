import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import ts from "typescript";

const file = resolve("packages/ui/src/components/stadium-seat-explorer.tsx");
const source =
  readFileSync(file, "utf8") +
  "\nexport { technicalStaffActors, staffSeatTaken, staffManagerClearance, staffGoalWeight, staffArmSolve, technicalStaffPose, sampleMatchFrame, stadiumMatchEnergy, pitchsideWalk, DUGOUT_LAYOUT, PITCHSIDE_STOPS, STAFF_GOAL_DURATION, dugoutSeatPose };";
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
  technicalStaffActors,
  staffSeatTaken,
  staffManagerClearance,
  staffGoalWeight,
  technicalStaffPose,
  sampleMatchFrame,
  stadiumMatchEnergy,
  pitchsideWalk,
  DUGOUT_LAYOUT: d,
  PITCHSIDE_STOPS: stops,
  STAFF_GOAL_DURATION,
  dugoutSeatPose,
} = loaded.exports;
const actors = technicalStaffActors();
assert.equal(actors.length, 16);
for (const team of [0, 1]) {
  const group = actors.filter((a) => a.team === team);
  assert.equal(group.filter((a) => a.role === "manager").length, 1);
  assert.equal(group.filter((a) => a.role === "assistant").length, 1);
  assert.equal(group.filter((a) => a.role === "substitute").length, 6);
  const occupied = group.filter((a) => a.seat !== null);
  assert.equal(new Set(occupied.map((a) => a.seat)).size, 7);
  for (let seat = 0; seat < d.seats; seat++) {
    assert.equal(
      staffSeatTaken(seat, true),
      occupied.some((a) => a.seat === seat),
    );
    assert.equal(staffSeatTaken(seat, false), false);
  }
  for (const a of occupied)
    assert.equal(a.x, dugoutSeatPose(team, a.seat).seated.x);
  const manager = group.find((a) => a.role === "manager");
  assert.ok(Math.abs(manager.x - d.centers[team]) > d.halfWidth);
  const approach = { x: manager.x, z: 34.45, yaw: Math.PI };
  const blocked = pitchsideWalk(approach, 1, 0, 2, true, true);
  assert.ok(staffManagerClearance(blocked.x, blocked.z) >= 0.48);
  assert.ok(blocked.z < manager.z);
  const escape = pitchsideWalk(
    { ...approach, z: manager.z, yaw: 0 },
    1,
    0,
    1,
    true,
    true,
  );
  assert.ok(staffManagerClearance(escape.x, escape.z) > 0.48);
}
assert.ok(
  staffManagerClearance(stops["coach-detail"].x, stops["coach-detail"].z) >
    0.48,
);
for (const [i, a] of actors.entries()) {
  assert.equal(staffGoalWeight(0, i), 0);
  assert.equal(staffGoalWeight(STAFF_GOAL_DURATION, i), 0);
  assert.equal(staffGoalWeight(1.2, i), 1);
  for (const time of [0, 1, 5, 16, 35, 60, 91]) {
    const frame = sampleMatchFrame(time);
    const energy = stadiumMatchEnergy(frame);
    for (const age of [Infinity, 0, 0.3, 1.2, 3.4, 5.4]) {
      const pose = technicalStaffPose(
        a,
        i,
        time,
        frame.ball,
        energy,
        age,
        0,
        true,
      );
      assert.ok(Math.abs(pose.headYaw) <= 0.58);
      for (const limb of pose.limbs) {
        for (const v of [
          limb.shoulder,
          limb.elbow,
          limb.wrist,
          limb.legHip,
          limb.knee,
          limb.ankle,
        ])
          assert.ok(v.toArray().every(Number.isFinite));
        assert.ok(Math.abs(limb.shoulder.distanceTo(limb.elbow) - 0.25) < 1e-6);
        assert.ok(Math.abs(limb.elbow.distanceTo(limb.wrist) - 0.235) < 1e-6);
        if (a.seat !== null) {
          assert.ok(Math.abs(limb.wrist.x * a.scale) < d.spacing / 2);
          assert.ok(a.z - limb.ankle.z * a.scale - 0.165 > d.aisleLimit);
        }
      }
      if (age === 1.2) {
        assert.equal(pose.cheer, a.team === 0 ? 1 : 0);
        assert.equal(pose.disappointment, a.team === 1 ? 1 : 0);
      }
    }
    assert.deepEqual(
      technicalStaffPose(a, i, time, frame.ball, energy, 1.2, 0, false),
      technicalStaffPose(a, i, time + 5, frame.ball, energy, 1.2, 0, false),
    );
  }
}
console.log(
  "Technical staff: 16 roles, 14 reserved seats, manager clearance, anchored seated limbs, arm lengths, staggered goal recovery, team reactions and reduced motion passed.",
);
