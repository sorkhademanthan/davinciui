import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import ts from "typescript";

// Test private pure geometry helpers without changing the standalone
// shadcn registry API or booting a browser/WebGL context.
const sourcePath = resolve(
  "packages/ui/src/components/stadium-seat-explorer.tsx",
);
const require = createRequire(sourcePath);
const source =
  readFileSync(sourcePath, "utf8") +
  `
export { ARCHITECTURE, TIER_LIST, SECTORS, TAU, bowlPoint, roofPoint, roofSurface,
  roofRing, seatPoint, seatTheta, outwardNormal, tierBack, decodeSeatInstance,
  createDeckGeometry, standIndexForSection, createSeatShellGeometry, createSolarGeometry, seatInstanceId, spectatorOrder, normalizeCrowdDensity, EXTERIOR_GLASS_BANDS, joinSpectatorParts, sampleMatchFrame, MATCH_SEQUENCE, MATCH_SEGMENT_SECONDS, clampCameraOffsets, offsetDirection, cameraSelectionChanged, nearbyRows, nearbySeatKey, qualityProfile, seatEyePoint, makeSeatTravel, travelDuration, sectionDistance, validSeat, initialSelection, unavailableSeatIds, mergeAisleGeometry, slowFrameSample, playerProfile, playerMotion, playerLegPose, recordingUrl, normalizeAudioVolume, createRecordingPlayer, architectureAssetUrl, validateArchitectureGlb, validateArchitectureModel, disposeArchitectureModel, createBandGeometry, supporterGesture, supporterArmPose, playerArmPose, footballRigBindPose, footballRigPose, stadiumAcousticPerspective, createCompactSeatGeometry, partitionSpectatorRanks, occupiedChunkCount, STADIUM_LIGHTING, stadiumSkyRadiance, createStadiumEnvironment, percentile, createStadiumPerformanceMonitor };
`;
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
  require,
  loaded,
  loaded.exports,
);
const g = loaded.exports;
const T = require("three");
const { ARCHITECTURE: A, TIER_LIST: tiers, SECTORS, TAU } = g;
const byRing = [];
let seatId = 0;
let minimumClearance = Infinity;
let minimumRoofMargin = Infinity;
for (const tier of tiers) {
  let minSpacing = Infinity,
    maxSpacing = -Infinity;
  for (let row = 1; row <= tier.rows; row++) {
    const depth = tier.depth + (row - 1) * tier.depthStep;
    const y = tier.height + (row - 1) * tier.rowRise;
    for (const band of g.EXTERIOR_GLASS_BANDS) {
      if (y <= band.top && y + A.eyeHeight >= band.bottom) {
        assert.ok(
          band.depth > depth + 0.45,
          "exterior glazing must stay behind seating and eye envelope",
        );
      }
    }
  }
  for (let section = 0; section < SECTORS; section++) {
    for (let row = 1; row <= tier.rows; row++) {
      for (let seat = 1; seat <= tier.cols; seat++) {
        assert.equal(
          g.seatInstanceId({ ring: tier.ring, section, row, seat }),
          seatId,
        );
        assert.deepEqual(g.decodeSeatInstance(seatId++), {
          ring: tier.ring,
          section,
          row,
          seat,
        });
        const point = g.seatPoint(tier.ring, section, row, seat);
        assert.ok(point.toArray().every(Number.isFinite));
        const theta = g.seatTheta(section, seat, tier.cols);
        const normal = g.outwardNormal(
          theta,
          tier.depth + (row - 1) * tier.depthStep,
        );
        assert.ok(normal.dot(new T.Vector3(point.x, 0, point.z)) > 0);
        const ray = Math.atan2(point.x, -point.z);
        const inner = g.roofPoint(ray, 0);
        const outer = g.roofPoint(ray, 1);
        const distance = Math.hypot(point.x, point.z);
        const t =
          (distance - Math.hypot(inner.x, inner.z)) /
          (Math.hypot(outer.x, outer.z) - Math.hypot(inner.x, inner.z));
        minimumRoofMargin = Math.min(
          minimumRoofMargin,
          Math.hypot(outer.x, outer.z) - distance,
        );
        assert.ok(
          t >= -0.015 && t <= 1.015,
          "seat must lie beneath canopy in plan",
        );
        const lowerCable =
          g.roofPoint(ray, t).y -
          0.42 -
          A.roof.cableSag *
            Math.sin(Math.min(1, t / A.roof.compressionT) * Math.PI);
        minimumClearance = Math.min(
          minimumClearance,
          lowerCable - point.y - A.eyeHeight,
        );
        assert.ok(
          lowerCable - point.y - A.eyeHeight > 1.5,
          "clearance above seated eye",
        );
        if (seat > 1) {
          const prev = g.seatPoint(tier.ring, section, row, seat - 1);
          const spacing = point.distanceTo(prev);
          minSpacing = Math.min(minSpacing, spacing);
          maxSpacing = Math.max(maxSpacing, spacing);
          assert.ok(spacing >= 0.44, "seats must not coincide");
        }
      }
    }
    for (const aisle of [false, true]) {
      const geometry = g.createDeckGeometry(tier.ring, section, aisle);
      assert.ok(geometry.attributes.position.count > 0);
      assert.ok(geometry.attributes.position.array.every(Number.isFinite));
      geometry.dispose();
    }
  }
  const back = g.tierBack(tier);
  byRing.push({
    tier: tier.label,
    rows: tier.rows,
    slopeDegrees: (
      (Math.atan(tier.rowRise / tier.depthStep) * 180) /
      Math.PI
    ).toFixed(1),
    minSpacing: minSpacing.toFixed(3),
    maxSpacing: maxSpacing.toFixed(3),
    rearHeight: back.height.toFixed(2),
  });
}
assert.equal(seatId, 89664);
const order = g.spectatorOrder(seatId);
assert.equal(order.length, seatId);
assert.equal(new Set(order).size, seatId);
assert.ok(order.every((id) => id >= 0 && id < seatId));
assert.deepEqual(order, g.spectatorOrder(seatId));
assert.equal(g.normalizeCrowdDensity(-0.3), 0);
assert.equal(g.normalizeCrowdDensity(1.2), 1);
assert.equal(g.normalizeCrowdDensity(NaN), 0);
assert.equal(g.normalizeCrowdDensity(0.75), 0.75);
assert.equal(g.decodeSeatInstance(seatId), null);
assert.equal(g.standIndexForSection(0), 0);
assert.equal(g.standIndexForSection(12), 1);
assert.equal(g.standIndexForSection(24), 2);
assert.equal(g.standIndexForSection(36), 3);
for (const [theta, axis, sign] of [
  [0, "z", -1],
  [TAU / 4, "x", 1],
  [TAU / 2, "z", 1],
  [(3 * TAU) / 4, "x", -1],
]) {
  const p = g.bowlPoint(theta, 0, 0);
  assert.equal(Math.sign(p[axis]), sign);
}
assert.equal(A.pitch.length, 105);
assert.equal(A.pitch.width, 68);
assert.ok(
  Math.abs(g.bowlPoint(TAU / 4, A.facadeDepth, 0).x * 2 - A.envelope.length) <=
    5,
);
assert.ok(
  Math.abs(-g.bowlPoint(0, A.facadeDepth, 0).z * 2 - A.envelope.width) <= 5,
);
let compressionPerimeter = 0;
let previous = g.roofPoint(0, A.roof.compressionT);
for (let i = 1; i <= 1024; i++) {
  const next = g.roofPoint((i / 1024) * TAU, A.roof.compressionT);
  compressionPerimeter += next.distanceTo(previous);
  previous = next;
}
assert.ok(
  Math.abs(compressionPerimeter - A.roof.targetCompressionPerimeter) /
    A.roof.targetCompressionPerimeter <
    0.025,
);

function area(geo) {
  let sum = 0;
  const pos = geo.attributes.position;
  const ix = geo.index;
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  for (let n = 0; n < ix.count; n += 3) {
    a.fromBufferAttribute(pos, ix.getX(n));
    b.fromBufferAttribute(pos, ix.getX(n + 1)).sub(a);
    c.fromBufferAttribute(pos, ix.getX(n + 2)).sub(a);
    sum += b.cross(c).length() / 2;
  }
  geo.dispose();
  return sum;
}
const roofArea = area(g.roofSurface(0, 1));
assert.ok(
  Math.abs(roofArea - A.roof.targetSurfaceArea) / A.roof.targetSurfaceArea <
    0.025,
  "roof area calibrated within 2.5% of published target",
);
assert.ok(area(g.roofRing(0, 1.55)) > 100);
assert.ok(area(g.roofRing(A.roof.compressionT, 2.25)) > 100);
// Daylight's sculpted chair is closed and outward wound on both shells.
const shell = g.createSeatShellGeometry();
shell.computeBoundingBox();
assert.ok(shell.boundingBox.max.y < A.eyeHeight);
assert.ok(shell.boundingBox.min.y > 0);
assert.ok(shell.attributes.normal.array.every(Number.isFinite));
const pos = shell.attributes.position;
const ix = shell.index;
let signedVolumes = [0, 0];
const a = new T.Vector3(),
  b = new T.Vector3(),
  c = new T.Vector3();
for (let i = 0; i < ix.count; i += 3) {
  a.fromBufferAttribute(pos, ix.getX(i));
  b.fromBufferAttribute(pos, ix.getX(i + 1));
  c.fromBufferAttribute(pos, ix.getX(i + 2));
  signedVolumes[ix.getX(i) < 16 ? 0 : 1] += a.dot(b.cross(c)) / 6;
}
assert.ok(
  signedVolumes.every((v) => v > 0),
  "outward chair shell winding",
);
shell.dispose();
const solar = g.createSolarGeometry();
assert.ok(solar.attributes.position.array.every(Number.isFinite));
assert.ok(solar.attributes.uv.array.every((v) => v >= 0 && v <= 1));
assert.ok(solar.attributes.position.count > 1000);
const solarArea = area(solar);
assert.ok(solarArea > 0 && solarArea < roofArea);
const spectator = g.joinSpectatorParts([
  new T.SphereGeometry(0.1, 8, 6),
  new T.CylinderGeometry(0.1, 0.1, 0.2, 6),
]);
assert.ok(spectator.attributes.position.count > 0);
assert.ok(spectator.attributes.normal.array.every(Number.isFinite));
assert.ok(
  spectator.index.array.every((i) => i < spectator.attributes.position.count),
);
spectator.dispose();
console.table(byRing);
console.log(
  JSON.stringify({
    seatId,
    roofArea: Math.round(roofArea),
    compressionPerimeter: compressionPerimeter.toFixed(2),
    minimumEyeToCable: minimumClearance.toFixed(2),
    minimumRoofMargin: minimumRoofMargin.toFixed(2),
  }),
);
console.log("Stadium architecture checks passed.");

// Match playback is continuous across kick/receive/loop boundaries, stays
// within the illustrated field, and is linked to the current player.
const period = g.MATCH_SEGMENT_SECONDS * g.MATCH_SEQUENCE.length;
let possessed = 0,
  inFlight = 0;
for (let time = 0; time < period; time += 0.05) {
  const frame = g.sampleMatchFrame(time);
  assert.equal(frame.players.length, 22);
  for (const p of frame.players)
    assert.ok(
      Number.isFinite(p.x) &&
        Number.isFinite(p.z) &&
        Math.abs(p.x) <= 49 &&
        Math.abs(p.z) <= 30,
    );
  assert.ok(
    Math.abs(frame.ball.x) <= 52.5 &&
      Math.abs(frame.ball.z) <= 34 &&
      frame.ball.y >= 0.129,
  );
  if (frame.owner >= 0) {
    possessed++;
    const owner = frame.players[frame.owner];
    assert.ok(
      Math.hypot(owner.x - frame.ball.x, owner.z - frame.ball.z) < 0.45,
    );
  } else inFlight++;
}
assert.ok(possessed > 0 && inFlight > 0);
for (let i = 0; i < g.MATCH_SEQUENCE.length; i++)
  for (const boundary of [
    i * g.MATCH_SEGMENT_SECONDS,
    (i + 0.56) * g.MATCH_SEGMENT_SECONDS,
  ]) {
    const a = g.sampleMatchFrame(boundary - 0.00001),
      b = g.sampleMatchFrame(boundary + 0.00001);
    assert.ok(
      Math.hypot(
        a.ball.x - b.ball.x,
        a.ball.y - b.ball.y,
        a.ball.z - b.ball.z,
      ) < 0.01,
    );
    a.players.forEach((p, i) =>
      assert.ok(Math.hypot(p.x - b.players[i].x, p.z - b.players[i].z) < 0.01),
    );
  }
console.log("Match choreography checks passed.");

// Camera limits and selection mapping remain stable across stage changes.
const offsets = { yaw: 20, pitch: -5, zoom: 10 };
const overview = g.clampCameraOffsets(offsets, "overview");
assert.ok(Math.abs(overview.yaw) <= Math.PI);
assert.equal(overview.zoom, 1.45);
assert.deepEqual(g.clampCameraOffsets(offsets, "section"), {
  yaw: 0.55,
  pitch: -0.26,
  zoom: 1.45,
});
assert.deepEqual(g.clampCameraOffsets(offsets, "view"), {
  yaw: 1.15,
  pitch: -0.4,
  zoom: 1.65,
});
assert.equal(
  g.clampCameraOffsets({ yaw: 0, pitch: 0, zoom: 0 }, "view").zoom,
  0.8,
);
const origin = new T.Vector3(32, 12, -55),
  look = new T.Vector3(0, 4, 0).sub(origin);
for (const yaw of [-1.15, 0, 1.15]) {
  const rotated = g.offsetDirection(look, { yaw, pitch: 0.1, zoom: 1.2 });
  assert.ok(Math.abs(rotated.length() - look.length()) < 1e-9);
}
const selection = {
  ring: 2,
  section: 12,
  row: 8,
  seat: 10,
  stage: "section",
  exterior: false,
};
assert.equal(
  g.cameraSelectionChanged(selection, { ...selection, row: 9 }),
  false,
);
assert.equal(
  g.cameraSelectionChanged(selection, { ...selection, stage: "view" }),
  true,
);
assert.equal(
  g.cameraSelectionChanged(
    { ...selection, stage: "view" },
    { ...selection, stage: "view", seat: 11 },
  ),
  true,
);
assert.deepEqual(g.nearbyRows(1, 22), [1, 2, 3]);
assert.deepEqual(g.nearbyRows(8, 22), [7, 8, 9]);
assert.deepEqual(g.nearbyRows(22, 22), [20, 21, 22]);
console.log("Camera and neighboring-row checks passed.");

// Camera entry and departure keep their exact endpoints and stay above
// the model's conservative terrace envelope over all stand/tier edge seats.
function clearance(point) {
  const { halfLength: a, halfWidth: b, exponent: e } = A.bowl;
  const atDepth = (d) =>
    Math.pow(Math.abs(point.x) / (a + d), e) +
    Math.pow(Math.abs(point.z) / (b + d), e);
  if (atDepth(0) <= 1) return point.y;
  if (atDepth(A.facadeDepth) > 1) return point.y - 54;
  let lo = 0,
    hi = A.facadeDepth;
  for (let step = 0; step < 17; step++) {
    const mid = (lo + hi) / 2;
    if (atDepth(mid) > 1) lo = mid;
    else hi = mid;
  }
  const depth = (lo + hi) / 2;
  // A lower camera can pass beneath a cantilevered tier. The solids are
  // modeled stepped slab envelopes, not an infinitely tall floor.
  let clearance = point.y;
  const gapToBand = (bottom, top) =>
    point.y < bottom
      ? bottom - point.y
      : point.y > top
        ? point.y - top
        : -Math.min(point.y - bottom, top - point.y);
  for (const tier of tiers) {
    if (
      depth >= tier.depth - tier.depthStep / 2 &&
      depth <= g.tierBack(tier).depth
    ) {
      const row = Math.max(
        0,
        Math.min(
          tier.rows - 1,
          Math.round((depth - tier.depth) / tier.depthStep),
        ),
      );
      const floor = tier.height + row * tier.rowRise;
      clearance = Math.min(clearance, gapToBand(floor - 1.2, floor + 0.83));
    }
  }
  // Hospitality glazing and fascia sit above the middle tier's rear rows.
  // Stay below their floor or above their occupied height once inside.
  if (depth >= 34 && depth <= 63.5)
    clearance = Math.min(clearance, gapToBand(23, 31));
  return clearance;
}
let checkedPaths = 0,
  minPathClearance = Infinity;
for (const tier of tiers)
  for (let section = 0; section < SECTORS; section++) {
    for (const row of [
      1,
      2,
      Math.ceil(tier.rows / 2),
      tier.rows - 1,
      tier.rows,
    ])
      for (const seat of [1, tier.cols]) {
        const eye = g.seatEyePoint({ ring: tier.ring, section, row, seat });
        const center = g.seatPoint(tier.ring, section, row, seat);
        assert.ok(Math.abs(eye.y - center.y - A.eyeHeight) < 1e-9);
        const angle = Math.atan2(eye.z, eye.x);
        for (const offset of [0, 0.55, -0.55]) {
          const start = new T.Vector3(
            -Math.cos(angle + offset) * 150,
            60,
            -Math.sin(angle + offset) * 150,
          );
          const entry = g.makeSeatTravel(start, eye, true),
            exit = g.makeSeatTravel(eye, start, false);
          assert.ok(entry.getPoint(0).distanceTo(start) < 1e-9);
          assert.ok(entry.getPoint(1).distanceTo(eye) < 1e-9);
          assert.ok(exit.getPoint(0).distanceTo(eye) < 1e-9);
          assert.ok(exit.getPoint(1).distanceTo(start) < 1e-9);
          for (let i = 0; i <= 50; i++) {
            const point = entry.getPoint(i / 50);
            assert.ok(point.toArray().every(Number.isFinite));
            const gap = clearance(point);
            minPathClearance = Math.min(minPathClearance, gap);
            assert.ok(
              gap > 0.24,
              `path clearance ${gap.toFixed(2)} at tier ${tier.ring}, section ${section}, row ${row}, seat ${seat}, t=${i / 50}`,
            );
            assert.ok(point.distanceTo(exit.getPoint(1 - i / 50)) < 0.001);
          }
          checkedPaths++;
        }
      }
  }
assert.equal(g.travelDuration(0), 1200);
assert.equal(g.travelDuration(500), 2150);
assert.equal(g.sectionDistance(0, 47), 1);
assert.equal(g.sectionDistance(4, 44), 8);
assert.deepEqual(g.nearbySeatKey(1, 1, tiers[0], "ArrowUp"), {
  row: 1,
  seat: 1,
});
assert.deepEqual(g.nearbySeatKey(1, 1, tiers[0], "End"), { row: 1, seat: 14 });
assert.deepEqual(g.nearbySeatKey(40, 26, tiers[2], "ArrowRight"), {
  row: 40,
  seat: 26,
});
assert.deepEqual(g.nearbySeatKey(17, 5, tiers[2], "ArrowDown"), {
  row: 18,
  seat: 5,
});
assert.equal(g.nearbySeatKey(17, 5, tiers[2], "Tab"), null);
assert.equal(g.qualityProfile("auto", 390, false).name, "performance");
assert.equal(g.qualityProfile("auto", 390, true).name, "high");
assert.equal(g.qualityProfile("high", 390, false).nearCrowdLimit, 900);
assert.equal(g.qualityProfile("performance", 1440, false).nearCrowdLimit, 220);
assert.equal(g.qualityProfile("performance", 1440, false).pixelRatio, 1);
for (const tier of tiers)
  for (let section = 0; section < SECTORS; section++) {
    const first = g.seatInstanceId({
      ring: tier.ring,
      section,
      row: 1,
      seat: 1,
    });
    const last = g.seatInstanceId({
      ring: tier.ring,
      section,
      row: tier.rows,
      seat: tier.cols,
    });
    assert.equal(last - first + 1, tier.rows * tier.cols);
    assert.deepEqual(g.decodeSeatInstance(first), {
      ring: tier.ring,
      section,
      row: 1,
      seat: 1,
    });
    assert.deepEqual(g.decodeSeatInstance(last), {
      ring: tier.ring,
      section,
      row: tier.rows,
      seat: tier.cols,
    });
  }
console.log(
  `Camera path, keyboard and quality checks passed: ${checkedPaths} paths, minimum modeled tier clearance ${minPathClearance.toFixed(2)}m.`,
);

// Aisle batches must preserve every attribute and portal opening exactly.
for (const tier of tiers) {
  const pieces = [0, 1, 2, 3].map((section) =>
    g.createDeckGeometry(tier.ring, section, true),
  );
  const expected = Object.fromEntries(
    ["position", "normal", "uv"].map((name) => [
      name,
      pieces.flatMap((p) => Array.from(p.getAttribute(name).array)),
    ]),
  );
  const batched = g.mergeAisleGeometry(pieces);
  for (const name of Object.keys(expected)) {
    assert.deepEqual(
      Array.from(batched.getAttribute(name).array),
      expected[name],
    );
  }
  assert.ok(batched.boundingSphere.radius > 0);
  batched.dispose();
}
const initial = { ring: 3, section: 24, row: 19, seat: 13 };
assert.ok(g.validSeat(initial));
assert.deepEqual(g.initialSelection(initial, "view"), {
  ...initial,
  stage: "view",
  exterior: false,
});
for (const invalid of [
  { ...initial, ring: 4 },
  { ...initial, section: 48 },
  { ...initial, row: 41 },
  { ...initial, seat: 27 },
  { ...initial, row: 0 },
  { ...initial, seat: NaN },
  { ...initial, ring: 1.5 },
]) {
  assert.equal(g.validSeat(invalid), false);
  assert.deepEqual(g.initialSelection(invalid, "section"), {
    ring: 2,
    section: 12,
    row: 8,
    seat: 10,
    stage: "section",
    exterior: false,
  });
  assert.equal(g.unavailableSeatIds([invalid]).size, 0);
}
assert.deepEqual(
  [...g.unavailableSeatIds([initial, initial, { ...initial, seat: 14 }])],
  [g.seatInstanceId(initial), g.seatInstanceId({ ...initial, seat: 14 })],
);
assert.equal(g.qualityProfile("auto", 1200, false, true).name, "performance");
assert.equal(g.qualityProfile("auto", 1200, true, true).name, "high");
assert.equal(g.qualityProfile("high", 1200, false, true).name, "high");
let slow = 0;
for (let i = 0; i < 18; i++) slow = g.slowFrameSample(slow, 55);
assert.equal(slow, 18);
assert.equal(g.slowFrameSample(slow, 16), 16);
assert.equal(g.slowFrameSample(slow, 0), 0);
assert.equal(g.slowFrameSample(slow, 500), 19);
console.log(
  "Aisle batching, adaptive quality, integration coordinate and inventory checks passed.",
);

// Anatomical player mesh winding and fixed-length two-bone poses.
const profile = g.playerProfile(
  [
    [0, 0.1, 0.07],
    [0.45, 0.14, 0.09],
    [1, 0.06, 0.05],
  ],
  20,
);
assert.equal(profile.getAttribute("position").count, 63);
const profilePositions = profile.getAttribute("position");
const profileNormals = profile.getAttribute("normal");
assert.ok(
  profileNormals.getZ(21) > 0.6,
  "front torso normals should face outward",
);
for (let row = 0; row < 3; row++) {
  assert.ok(
    Math.abs(
      profileNormals.getX(row * 21) - profileNormals.getX(row * 21 + 20),
    ) < 1e-5,
  );
  assert.ok(
    Math.abs(
      profilePositions.getZ(row * 21) - profilePositions.getZ(row * 21 + 20),
    ) < 1e-5,
  );
}
profile.dispose();
let sampledLegs = 0,
  heightMin = Infinity,
  heightMax = 0;
for (let time = 0; time < period; time += 0.15) {
  for (let i = 0; i < 22; i++) {
    const motion = g.playerMotion(i, time);
    assert.ok(Number.isFinite(motion.facing) && Number.isFinite(motion.effort));
    heightMin = Math.min(heightMin, 1.785 * motion.scale);
    heightMax = Math.max(heightMax, 1.785 * motion.scale);
    assert.ok(motion.effort >= 0 && motion.effort <= 1);
    for (const side of [-1, 1]) {
      const pose = g.playerLegPose(side, motion);
      assert.ok(Math.abs(pose.hip.distanceTo(pose.knee) - 0.44) < 0.00001);
      assert.ok(Math.abs(pose.knee.distanceTo(pose.ankle) - 0.44) < 0.00001);
      assert.ok(pose.ankle.y >= 0.075 && pose.ankle.y < 0.36);
      sampledLegs++;
    }
    const beginning = g.playerMotion(i, time);
    const repeat = g.playerMotion(i, time + period);
    assert.ok(
      Math.abs(Math.sin(beginning.phase) - Math.sin(repeat.phase)) < 0.0001,
    );
  }
}
assert.ok(heightMin >= 1.69 && heightMax <= 1.92);
assert.equal(
  g.recordingUrl("/audio/authorized.mp3", "http://localhost:3000/demo/stadium"),
  "http://localhost:3000/audio/authorized.mp3",
);
assert.equal(
  g.recordingUrl(
    "blob:http://localhost:3000/example",
    "http://localhost:3000/demo/stadium",
  ),
  "blob:http://localhost:3000/example",
);
assert.equal(
  g.recordingUrl(
    "https://another.example/track.mp3",
    "http://localhost:3000/demo/stadium",
  ),
  null,
);
assert.equal(
  g.recordingUrl(
    "data:audio/wav,example",
    "http://localhost:3000/demo/stadium",
  ),
  null,
);
assert.equal(g.normalizeAudioVolume(NaN), 0.55);
assert.equal(g.normalizeAudioVolume(-1), 0);
assert.equal(g.normalizeAudioVolume(2), 1);
console.log(
  `Player geometry, ${sampledLegs} fixed-length leg poses, cyclic gait and local recording URL checks passed; height ${heightMin.toFixed(2)}–${heightMax.toFixed(2)}m.`,
);

// A mock media element exercises repeat and teardown without loading or
// producing audio (including when a recording is not authorized).
let mockMedia;
globalThis.window = {
  location: { href: "http://localhost:3000/demo/stadium" },
};
globalThis.Audio = class {
  constructor() {
    mockMedia = this;
  }
  loop = false;
  paused = true;
  playCalls = 0;
  addEventListener() {}
  removeEventListener() {}
  play() {
    this.playCalls++;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  removeAttribute() {
    this.src = "";
  }
  load() {}
};
const recordingPlayer = g.createRecordingPlayer(
  "/audio/authorized.mp3",
  () => {},
);
assert.ok(recordingPlayer);
assert.equal(mockMedia.preload, "none");
assert.equal(mockMedia.playCalls, 0, "repeat configuration must not autoplay");
recordingPlayer.setLoop(true);
assert.equal(mockMedia.loop, true);
recordingPlayer.setLoop(false);
assert.equal(mockMedia.loop, false);
assert.equal(mockMedia.playCalls, 0);
recordingPlayer.dispose();
assert.equal(mockMedia.src, "");
assert.equal(
  g.createRecordingPlayer("https://other.example/anthem.mp3", () => {}),
  null,
);
delete globalThis.Audio;
delete globalThis.window;
console.log("Recording repeat, no-autoplay and teardown checks passed.");

const assetOrigin = "http://localhost:3000/demo/stadium-seat-explorer";
assert.equal(
  g.architectureAssetUrl("/stadium-assets/canopy.glb", assetOrigin),
  "http://localhost:3000/stadium-assets/canopy.glb",
);
for (const url of [
  "https://external.example/a.glb",
  "/a.gltf",
  "blob:http://localhost:3000/a.glb",
  "data:application/octet-stream,a.glb",
  "http://user:pass@localhost:3000/a.glb",
]) {
  assert.equal(g.architectureAssetUrl(url, assetOrigin), null, url);
}
const fixtures = ["canopy", "facade"].map((slot) => {
  const file = readFileSync(
    resolve("apps/web/public/stadium-assets", slot + "-fixture.glb"),
  );
  return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
});
for (const file of fixtures) {
  assert.doesNotThrow(() => g.validateArchitectureGlb(file));
  const invalid = file.slice(0);
  new DataView(invalid).setUint32(0, 0, true);
  assert.throws(() => g.validateArchitectureGlb(invalid), /glTF 2.0/);
}
function binaryJson(json) {
  const bytes = Buffer.from(JSON.stringify(json));
  const padded = Math.ceil(bytes.length / 4) * 4;
  const buffer = new ArrayBuffer(20 + padded);
  const view = new DataView(buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, buffer.byteLength, true);
  view.setUint32(12, padded, true);
  view.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(buffer, 20).fill(32);
  new Uint8Array(buffer, 20).set(bytes);
  return buffer;
}
const validJson = {
  asset: { version: "2.0" },
  scenes: [{}],
  accessors: [{ count: 6 }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
};
assert.doesNotThrow(() => g.validateArchitectureGlb(binaryJson(validJson)));
for (const invalid of [
  { buffers: [{ uri: "https://external.example/mesh.bin", byteLength: 12 }] },
  { images: [{ uri: "https://external.example/map.png" }] },
  { animations: [{}] },
  { skins: [{}] },
  { cameras: [{}] },
  { scenes: [{}, {}] },
  { nodes: Array(257).fill({}) },
  { extensionsUsed: ["KHR_texture_basisu"] },
  { extensionsUsed: ["KHR_draco_mesh_compression"] },
  { extensionsUsed: ["KHR_lights_punctual"] },
  { accessors: [{ count: 1_200_003 }] },
  { accessors: [{ count: 5 }] },
  { meshes: [{ primitives: [{ attributes: { POSITION: 0 }, mode: 1 }] }] },
]) {
  assert.throws(() =>
    g.validateArchitectureGlb(binaryJson({ ...validJson, ...invalid })),
  );
}
const roofFixture = new T.Mesh(
  g.roofSurface(0, 1),
  new T.MeshStandardMaterial({ side: T.DoubleSide }),
);
assert.ok(g.validateArchitectureModel(roofFixture, "canopy") > 0);
assert.throws(
  () => g.validateArchitectureModel(roofFixture, "facade"),
  /coordinates/,
);
roofFixture.position.x = 6;
assert.throws(
  () => g.validateArchitectureModel(roofFixture, "canopy"),
  /coordinates/,
);
roofFixture.position.x = 0;
const coveredRoof = new T.Mesh(
  new T.BoxGeometry(260, 8, 220),
  new T.MeshStandardMaterial(),
);
coveredRoof.position.y = 60;
assert.throws(
  () => g.validateArchitectureModel(coveredRoof, "canopy"),
  /pitch opening/,
);
g.disposeArchitectureModel(coveredRoof);
const map = new T.Texture();
roofFixture.material.map = map;
const disposed = [];
for (const [name, resource] of [
  ["geometry", roofFixture.geometry],
  ["material", roofFixture.material],
  ["texture", map],
]) {
  resource.addEventListener("dispose", () => disposed.push(name));
}
const parent = new T.Group();
parent.add(roofFixture);
g.disposeArchitectureModel(roofFixture);
assert.equal(parent.children.length, 0);
assert.deepEqual(disposed.sort(), ["geometry", "material", "texture"]);
console.log(
  "GLB URL, fixture, asset budget, calibration, pitch opening and disposal checks passed.",
);

const manifest = JSON.parse(
  readFileSync(resolve("apps/web/public/stadium-assets/manifest.json"), "utf8"),
);
for (const asset of manifest.assets) {
  const f = readFileSync(resolve("apps/web/public/stadium-assets", asset.file));
  assert.equal(f.length, asset.bytes);
  assert.equal(createHash("sha256").update(f).digest("hex"), asset.sha256);
  const data = f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength);
  g.validateArchitectureGlb(data);
  if (asset.file.includes("-detail")) {
    const modelJson = JSON.parse(
      f.subarray(20, 20 + f.readUInt32LE(12)).toString(),
    );
    assert.ok(
      modelJson.images.length > 0 &&
        modelJson.images.every(
          (image) =>
            image.mimeType === "image/png" &&
            Number.isInteger(image.bufferView),
        ),
    );
    assert.ok(
      modelJson.materials.some(
        (material) => material.pbrMetallicRoughness?.baseColorTexture,
      ),
    );
    assert.ok(
      modelJson.materials.some(
        (material) => material.pbrMetallicRoughness?.metallicRoughnessTexture,
      ),
    );
  }
}
assert.throws(
  () =>
    g.validateArchitectureGlb(
      binaryJson({
        ...validJson,
        buffers: [{ byteLength: 64 }],
        bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 65 }],
      }),
    ),
  /buffer view/,
);
assert.throws(
  () =>
    g.validateArchitectureGlb(
      binaryJson({
        ...validJson,
        buffers: [{ byteLength: 128 }],
        bufferViews: [
          {
            buffer: 0,
            byteOffset: 0,
            byteLength: 64,
            extensions: {
              EXT_meshopt_compression: {
                buffer: 0,
                byteOffset: 0,
                byteLength: 10,
                count: 100000000,
                byteStride: 16,
              },
            },
          },
        ],
      }),
    ),
  /compressed architecture/,
);
const gestures = new Set();
let supporterPoses = 0,
  armPoses = 0;
for (let id = 0; id < 256; id++) {
  gestures.add(g.supporterGesture(id));
  for (let t = 0; t < 8; t += 0.25)
    for (const side of [-1, 1]) {
      const pose = g.supporterArmPose(id, side, t, true);
      assert.ok(Math.abs(pose.shoulder.distanceTo(pose.elbow) - 0.22) < 1e-8);
      assert.ok(Math.abs(pose.elbow.distanceTo(pose.wrist) - 0.205) < 1e-8);
      assert.ok(pose.wrist.y >= 0.35 && pose.wrist.y <= 1.25);
      assert.ok(Math.abs(pose.wrist.x) < 0.32);
      assert.equal(g.supporterArmPose(id, side, t, false).gesture, "rest");
      supporterPoses++;
    }
}
assert.equal(gestures.size, 4);
for (let index = 0; index < 22; index++)
  for (let t = 0; t < 60; t += 0.25) {
    const motion = g.playerMotion(index, t);
    const bob = Math.abs(Math.sin(motion.phase * 2)) * motion.effort * 0.013;
    for (const side of [-1, 1]) {
      const pose = g.playerArmPose(
        side,
        motion,
        bob,
        motion.effort * 0.12 - motion.kick * 0.085,
      );
      assert.ok(Math.abs(pose.shoulder.distanceTo(pose.elbow) - 0.25) < 1e-8);
      assert.ok(Math.abs(pose.elbow.distanceTo(pose.wrist) - 0.235) < 1e-8);
      armPoses++;
    }
  }
console.log(
  `Detailed GLB manifests, PBR maps, decoded budgets; ${supporterPoses} supporter poses and ${armPoses} football arm poses passed.`,
);

// Original skinned asset contract and pose lengths, including no media playback.
const rigManifest = JSON.parse(
  readFileSync("apps/web/public/stadium-assets/player-manifest.json", "utf8"),
);
const rigFile = readFileSync(
  "apps/web/public/stadium-assets/" + rigManifest.file,
);
assert.equal(rigFile.byteLength, rigManifest.bytes);
assert.equal(
  createHash("sha256").update(rigFile).digest("hex"),
  rigManifest.sha256,
);
const rigBinary = rigFile.buffer.slice(
  rigFile.byteOffset,
  rigFile.byteOffset + rigFile.byteLength,
);
g.validateArchitectureGlb(rigBinary, true);
assert.throws(() => g.validateArchitectureGlb(rigBinary));
const rigJson = JSON.parse(
  rigFile.subarray(20, 20 + rigFile.readUInt32LE(12)).toString(),
);
assert.equal(rigJson.skins.length, 1);
assert.deepEqual(
  rigJson.skins[0].joints.map((i) => rigJson.nodes[i].name),
  rigManifest.joints,
);
const bind = g.footballRigBindPose();
assert.deepEqual(Object.keys(bind), rigManifest.joints);
let rigSamples = 0;
for (let i = 0; i < 22; i++)
  for (let time = 0; time < 60; time += 0.25) {
    const joints = g.footballRigPose(
      g.playerMotion(i, time),
      Math.sin(time) * 0.3,
    );
    for (const name of rigManifest.joints) {
      assert.ok(joints[name].position.toArray().every(Number.isFinite));
      assert.ok(Math.abs(joints[name].rotation.length() - 1) < 1e-7);
    }
    for (const side of ["L", "R"])
      for (const [a, b] of [
        ["Thigh", "Shin"],
        ["Shin", "Foot"],
        ["UpperArm", "Forearm"],
        ["Forearm", "Hand"],
      ]) {
        const x = a + side,
          y = b + side;
        assert.ok(
          Math.abs(
            joints[x].position.distanceTo(joints[y].position) -
              bind[x].distanceTo(bind[y]),
          ) < 1e-7,
        );
      }
    rigSamples++;
  }
const listener = new T.Vector3(103, 38, 6);
const forward = new T.Vector3(0, 0, 1);
const mix = g.stadiumAcousticPerspective(listener, forward, true, true);
const reverse = g.stadiumAcousticPerspective(
  listener,
  forward.clone().negate(),
  true,
  true,
);
assert.ok(Math.abs(mix.pan + reverse.pan) < 1e-9);
assert.ok(
  Math.abs(mix.pan) <= 0.58 &&
    mix.gain >= 0.76 &&
    mix.gain <= 1 &&
    mix.wet >= 0.14 &&
    mix.wet <= 0.24,
);
assert.equal(
  g.stadiumAcousticPerspective(listener, forward, true, false).wet,
  0.07,
);
assert.equal(
  g.stadiumAcousticPerspective(listener, forward, false, true).pan,
  0,
);
let contexts = 0,
  closed = 0,
  resumed = 0,
  mediaPlays = 0,
  disconnects = 0;
const parameterValues = [];
const param = () => ({
  value: 0,
  setTargetAtTime(value) {
    parameterValues.push(value);
  },
  setValueAtTime(value) {
    parameterValues.push(value);
  },
});
const audioNode = () => ({
  gain: param(),
  pan: param(),
  connect() {},
  disconnect() {
    disconnects++;
  },
});
globalThis.window = {
  location: { href: "http://localhost:3000/demo/stadium" },
  setInterval: () => 1,
  clearInterval: () => {},
  AudioContext: class {
    constructor() {
      contexts++;
    }
    sampleRate = 8000;
    currentTime = 0;
    destination = audioNode();
    createStereoPanner() {
      return audioNode();
    }
    createGain() {
      return audioNode();
    }
    createConvolver() {
      return audioNode();
    }
    createBuffer(channels, length) {
      const buffers = Array.from(
        { length: channels },
        () => new Float32Array(length),
      );
      return { getChannelData: (i) => buffers[i] };
    }
    createMediaElementSource() {
      return audioNode();
    }
    resume() {
      resumed++;
      return Promise.resolve();
    }
    close() {
      closed++;
      return Promise.resolve();
    }
  },
};
globalThis.Audio = class {
  paused = true;
  addEventListener() {}
  removeEventListener() {}
  play() {
    mediaPlays++;
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  removeAttribute() {
    this.src = "";
  }
  load() {}
};
const observed = [];
const spatialPlayer = g.createRecordingPlayer(
  "/authorized-fixture.mp3",
  (status) => observed.push(status),
  true,
);
spatialPlayer.setPerspective(mix);
assert.equal(contexts, 0);
assert.equal(mediaPlays, 0);
spatialPlayer.start(0.55);
await Promise.resolve();
assert.equal(contexts, 1);
assert.equal(resumed, 1);
assert.equal(mediaPlays, 1);
assert.ok(parameterValues.includes(mix.pan));
spatialPlayer.setSpatial(false);
assert.equal(parameterValues.at(-1), 1);
spatialPlayer.stop(true);
assert.equal(parameterValues.at(-1), 0);
spatialPlayer.dispose();
assert.ok(disconnects >= 7);
assert.equal(closed, 1);
assert.deepEqual(observed, ["loading", "on", "off"]);
delete globalThis.window;
delete globalThis.Audio;
console.log(
  `Rigged GLB contract, ${rigSamples} 15-joint poses, camera acoustic mix and mocked opt-in graph lifecycle passed.`,
);

// M10: compact geometry retains the front/back ray-picking shell and every
// density selects precisely the same global rank set after chunking.
const compactSeat = g.createCompactSeatGeometry();
assert.equal(compactSeat.getAttribute("position").count / 3, 8);
assert.ok(compactSeat.getAttribute("normal").array.every(Number.isFinite));
compactSeat.computeBoundingBox();
assert.ok(compactSeat.boundingBox.max.y >= 0.83);
assert.ok(compactSeat.boundingBox.min.y <= 0.36);
const compactMesh = new T.Mesh(
  compactSeat,
  new T.MeshBasicMaterial({ side: T.FrontSide }),
);
compactMesh.updateMatrixWorld();
for (const z of [-2, 2]) {
  const ray = new T.Raycaster(
    new T.Vector3(0, 0.65, z),
    new T.Vector3(0, 0, -Math.sign(z)),
  );
  assert.ok(
    ray.intersectObject(compactMesh).length > 0,
    "both sides of the compact backrest remain pickable",
  );
}
compactSeat.dispose();
compactMesh.material.dispose();
const ranksOrder = g.spectatorOrder(seatId);
const chunkIds = new Uint8Array(seatId);
for (let id = 0; id < seatId; id++) {
  const seat = g.decodeSeatInstance(id);
  chunkIds[id] = ((seat.ring - 1) * SECTORS + seat.section) >>> 1;
}
const partition = g.partitionSpectatorRanks(
  ranksOrder,
  chunkIds,
  Math.ceil((3 * SECTORS) / 2),
);
for (let rank = 0; rank < seatId; rank++) {
  const chunk = chunkIds[ranksOrder[rank]];
  assert.equal(partition.ranks[chunk][partition.localByRank[rank]], rank);
}
for (const density of [0, 0.25, 0.5, 0.75, 0.9, 1]) {
  const total = Math.round(density * seatId);
  const sum = partition.ranks.reduce(
    (sum, ranks) => sum + g.occupiedChunkCount(ranks, total),
    0,
  );
  assert.equal(sum, total);
  for (const ranks of partition.ranks) {
    const occupied = g.occupiedChunkCount(ranks, total);
    assert.ok(occupied === 0 || ranks[occupied - 1] < total);
    assert.ok(occupied === ranks.length || ranks[occupied] >= total);
  }
}
for (const preset of ["daylight", "sunset", "night"]) {
  const light = g.STADIUM_LIGHTING[preset];
  const sun = new T.Vector3(...light.sunPosition).normalize();
  const radiance = g.stadiumSkyRadiance(preset, sun);
  assert.ok(radiance.toArray().every(Number.isFinite));
  if (preset === "night") {
    assert.equal(light.sun, 0);
    assert.ok(Math.max(...radiance.toArray()) < 1);
  } else {
    assert.ok(radiance.r > 5, "HDR sun should exceed display white");
    assert.ok(
      radiance.r > g.stadiumSkyRadiance(preset, sun.clone().negate()).r,
    );
  }
  for (let i = 0; i < 48; i++)
    for (let j = 0; j <= 16; j++) {
      const theta = (i / 48) * Math.PI * 2,
        lat = (j / 16 - 0.5) * Math.PI;
      const dir = new T.Vector3(
        Math.cos(theta) * Math.cos(lat),
        Math.sin(lat),
        Math.sin(theta) * Math.cos(lat),
      );
      assert.ok(
        g
          .stadiumSkyRadiance(preset, dir)
          .toArray()
          .every((v) => Number.isFinite(v) && v >= 0),
      );
    }
  const environment = g.createStadiumEnvironment(preset);
  assert.equal(environment.type, T.HalfFloatType);
  assert.equal(environment.colorSpace, T.LinearSRGBColorSpace);
  assert.equal(environment.image.data.length, 512 * 256 * 4);
  environment.dispose();
}
assert.equal(g.percentile([20, 4, 8, 12], 0.95), 20);
assert.equal(g.percentile([20, 4, 8, 12], 0.5), 8);
let queryId = 0,
  deleted = 0;
const fakeGl = {
  QUERY_RESULT_AVAILABLE: 1,
  QUERY_RESULT: 2,
  getExtension: (name) =>
    name === "EXT_disjoint_timer_query_webgl2"
      ? { TIME_ELAPSED_EXT: 3, GPU_DISJOINT_EXT: 4 }
      : null,
  getParameter: () => false,
  createQuery: () => ({ id: ++queryId }),
  beginQuery() {},
  endQuery() {},
  deleteQuery() {
    deleted++;
  },
  getQueryParameter: (_q, param) => (param === 1 ? true : 12e6),
};
const fakeCanvas = { dataset: {} };
const monitor = g.createStadiumPerformanceMonitor(
  { getContext: () => fakeGl },
  fakeCanvas,
);
for (let i = 0; i < 200; i++) {
  const now = (i * 1000) / 30;
  monitor.before("night-high", now);
  monitor.after(now + 4, 4);
}
assert.equal(fakeCanvas.dataset.benchmarkStatus, "sampling");
assert.equal(fakeCanvas.dataset.benchmarkFps, "30.0");
assert.equal(fakeCanvas.dataset.benchmarkGpuP95, "12.0");
assert.equal(fakeCanvas.dataset.benchmarkCpuP95, "4.0");
monitor.pause();
assert.equal(fakeCanvas.dataset.benchmarkSamples, "0");
assert.equal(fakeCanvas.dataset.benchmarkGpuP95, undefined);
monitor.dispose();
assert.equal(queryId, deleted);
console.log(
  "M10 compact seat picking, all occupancy ranks, HDR sky and GPU monitor lifecycle checks passed.",
);
