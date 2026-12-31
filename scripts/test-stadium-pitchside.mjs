import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import ts from "typescript";

const file = resolve("packages/ui/src/components/stadium-seat-explorer.tsx");
const source =
  readFileSync(file, "utf8") +
  "\nexport { pitchsideWalk, PITCHSIDE_STOPS, DUGOUT_LAYOUT, pitchsideWalkable, dugoutTeamAt, pitchsideStandingEye, dugoutSeatPose };";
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
  pitchsideWalk,
  PITCHSIDE_STOPS,
  DUGOUT_LAYOUT: d,
  pitchsideWalkable,
  dugoutTeamAt,
  pitchsideStandingEye,
  dugoutSeatPose,
} = loaded.exports;
const check = (pose) => {
  assert.ok(Math.abs(pose.x) <= 47);
  assert.ok(Math.abs(pose.z) >= 34.45 && Math.abs(pose.z) <= 37.65);
  if (pose.z > d.walkLimit) {
    for (const center of d.centers) {
      const dx = Math.abs(pose.x - center);
      if (dx < d.halfWidth + d.clearance)
        assert.ok(
          dx <= d.halfWidth - d.endClearance && pose.z <= d.aisleLimit,
          "inside the front aisle only",
        );
    }
  }
  assert.ok(pitchsideWalkable(pose.x, pose.z));
};
for (const start of Object.values(PITCHSIDE_STOPS)) {
  check(start);
  for (let angle = 0; angle < 16; angle++) {
    for (const [forward, strafe] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
    ]) {
      let pose = { ...start, yaw: (angle * Math.PI) / 8 };
      for (let i = 0; i < 200; i++) {
        pose = pitchsideWalk(pose, forward, strafe, 0.2);
        check(pose);
        assert.equal(
          Math.sign(pose.z),
          Math.sign(start.z),
          "never crosses playing field",
        );
      }
    }
  }
}
const moved = pitchsideWalk(PITCHSIDE_STOPS.halfway, 1, 0, 0.75);
assert.ok(moved.x > 0.5, "default camera can walk forward along line");
const blocked = pitchsideWalk({ x: -19, z: 36, yaw: Math.PI / 2 }, 1, 0, 0.4);
assert.ok(blocked.x <= -18.9, "cannot enter shelter laterally");
for (const [team, center] of d.centers.entries()) {
  // Large moves may not skip through the seat row or closed side panes.
  const entry = pitchsideWalk({ x: center, z: 34.5, yaw: Math.PI }, 1, 0, 10);
  assert.equal(dugoutTeamAt(entry.x, entry.z), team);
  assert.ok(entry.z <= d.aisleLimit && entry.z >= d.front);
  const exit = pitchsideWalk({ ...entry, yaw: 0 }, 1, 0, 10);
  assert.equal(dugoutTeamAt(exit.x, exit.z), null);
  assert.equal(exit.z, 34.45);
  const inside = { x: center, z: d.aisleZ, yaw: Math.PI / 2 };
  const end = pitchsideWalk(inside, 1, 0, 30);
  assert.ok(end.x <= center + d.halfWidth - d.endClearance);
  assert.equal(dugoutTeamAt(end.x, end.z), team);
  const clay = pitchsideWalk(
    { x: center, z: 34.5, yaw: Math.PI },
    1,
    0,
    10,
    false,
  );
  assert.ok(clay.z <= d.walkLimit, "clay mode preserves old exterior bound");
  assert.equal(pitchsideStandingEye(center, 34.65), d.standingEye);
  assert.ok(
    Math.abs(pitchsideStandingEye(center, d.aisleZ) - d.standingEye - d.floor) <
      1e-8,
  );
  for (let seat = 0; seat < d.seats; seat++) {
    const pose = dugoutSeatPose(team, seat);
    assert.ok(pose);
    assert.equal(dugoutTeamAt(pose.aisle.x, pose.aisle.z), team);
    assert.equal(pose.aisle.x, pose.seated.x);
    assert.equal(pose.seated.yaw, 0);
    assert.ok(pose.seated.z > pose.aisle.z && pose.seated.z < d.back);
    assert.ok(
      pose.eye > 1 &&
        pose.eye < pitchsideStandingEye(pose.aisle.x, pose.aisle.z),
    );
    assert.ok(
      !pitchsideWalkable(pose.seated.x, pose.seated.z),
      "seat pose is only accessible through the seating action",
    );
  }
}
assert.equal(dugoutSeatPose(-1, 0), null);
assert.equal(dugoutSeatPose(0, 12), null);
assert.equal(dugoutSeatPose(1, 1.5), null);
console.log(
  "Pitchside navigation: bounded walk, two sidelines, nineteen valid viewpoints, swept aisle entry and exit, side-glass and seat-row exclusion, 24 seat poses, clay fallback and default forward motion passed.",
);
