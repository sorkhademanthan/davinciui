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
  roofRing, ROOF_BAYS, ROOF_DETAIL, roofBayPoint, createRoofPanelGeometry, roofChordProfile, roofCompressionProfile, createRoofSectionGeometry, roofCablePoint, createRoofMembers, seatPoint, seatTheta, outwardNormal, tierBack, decodeSeatInstance,
  createDeckGeometry, standIndexForSection, createSeatShellGeometry, createSolarGeometry, seatInstanceId, spectatorOrder, normalizeCrowdDensity, EXTERIOR_GLASS_BANDS, EXTERIOR_TERRACES, HOSPITALITY_LEVELS, glassDepthAt, createGlazingBandGeometry, createProfileSweepGeometry, tierLipProfile, terraceEdgeProfile, createInsetBayGeometry, portalOpening, createPortalRevealGeometry, joinSpectatorParts, sampleMatchFrame, MATCH_SEQUENCE, MATCH_SEGMENT_SECONDS, clampCameraOffsets, offsetDirection, cameraSelectionChanged, nearbyRows, nearbySeatKey, qualityProfile, seatEyePoint, makeSeatTravel, travelDuration, sectionDistance, validSeat, initialSelection, unavailableSeatIds, mergeAisleGeometry, slowFrameSample, playerProfile, playerMotion, playerLegPose, recordingUrl, normalizeAudioVolume, createRecordingPlayer, createStadiumSoundscape, stadiumSoundscapeLevels, architectureAssetUrl, validateArchitectureGlb, validateArchitectureModel, disposeArchitectureModel, createBandGeometry, supporterGesture, supporterArmPose, playerArmPose, footballRigBindPose, footballRigPose, stadiumAcousticPerspective, createCompactSeatGeometry, partitionSpectatorRanks, occupiedChunkCount, STADIUM_LIGHTING, createStadiumSurfacePixels, createHumanHeadGeometry, createHumanFaceGeometry, createHumanHairGeometry, createHumanEarGeometry, createCrowdHead, createCrowdSilhouette, createRelaxedHandGeometry, createHumanShoeGeometry, supporterAppearance, shouldRenderDetailedFootballer, stadiumMembraneMask, FABRIC_TRANSMISSION, stadiumSkyRadiance, createStadiumEnvironment, percentile, createStadiumPerformanceMonitor, createStadiumAssetCache, embeddedImageDimensions, stadiumMatchEnergy };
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
let minimumM112Clearance = Infinity;
const seatCoordinateHash = createHash("sha256");
for (const tier of tiers) {
  let minSpacing = Infinity,
    maxSpacing = -Infinity;
  for (let row = 1; row <= tier.rows; row++) {
    const depth = tier.depth + (row - 1) * tier.depthStep;
    const y = tier.height + (row - 1) * tier.rowRise;
    for (const band of g.EXTERIOR_GLASS_BANDS) {
      if (y <= band.top && y + A.eyeHeight >= band.bottom) {
        assert.ok(
          g.glassDepthAt(band, Math.max(y, band.bottom)) > depth + 0.45,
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
        const id = { ring: tier.ring, section, row, seat };
        // Frozen against the pre-M11.1 geometry, including every eye point.
        seatCoordinateHash.update(
          [
            g.seatInstanceId(id),
            ...point.toArray().map((v) => v.toFixed(5)),
            ...g
              .seatEyePoint(id)
              .toArray()
              .map((v) => v.toFixed(5)),
          ].join(",") + "\n",
        );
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
        // Conservative vertical lower-envelope check for the new cable net,
        // allowing for the cable radius and local hardware. Beyond the
        // compression ring, the eave is above the seating envelope.
        const s = T.MathUtils.clamp(
          (t - g.ROOF_DETAIL.innerRingT) /
            (A.roof.compressionT - g.ROOF_DETAIL.innerRingT),
          0,
          1,
        );
        const revisedCable = g.roofCablePoint(ray, s, true).y - 0.35;
        const revisedSkin =
          g.roofBayPoint(ray, T.MathUtils.clamp(t, 0, 1), -0.13).y - 0.2;
        const revisedClearance =
          Math.min(revisedCable, revisedSkin) - point.y - A.eyeHeight;
        minimumM112Clearance = Math.min(minimumM112Clearance, revisedClearance);
        assert.ok(
          revisedClearance > 1.5,
          "revised roof lower envelope above seated eye",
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
assert.equal(
  seatCoordinateHash.digest("hex"),
  "2b14a16f7debdae161db085d899acccabd8cdd2ad1993f6f5cd1575563d347a2",
  "M11 must not move any seat or eye coordinates",
);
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
function binaryJson(
  json,
  binary = json.buffers?.[0]?.byteLength
    ? Buffer.alloc(json.buffers[0].byteLength)
    : null,
) {
  const bytes = Buffer.from(JSON.stringify(json));
  const padded = Math.ceil(bytes.length / 4) * 4;
  const binSize = binary ? Math.ceil(binary.length / 4) * 4 : 0;
  const buffer = new ArrayBuffer(20 + padded + (binary ? 8 + binSize : 0));
  const view = new DataView(buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, buffer.byteLength, true);
  view.setUint32(12, padded, true);
  view.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(buffer, 20, padded).fill(32);
  new Uint8Array(buffer, 20, padded).set(bytes);
  if (binary) {
    view.setUint32(20 + padded, binSize, true);
    view.setUint32(24 + padded, 0x004e4942, true);
    new Uint8Array(buffer, 28 + padded).set(binary);
  }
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
// M11.5: validate real BIN bytes and image headers before browser decode.
{
  const png = Buffer.alloc(33);
  Buffer.from("89504e470d0a1a0a", "hex").copy(png);
  png.writeUInt32BE(13, 8);
  png.write("IHDR", 12);
  png.writeUInt32BE(1024, 16);
  png.writeUInt32BE(1024, 20);
  const embedded = {
    ...validJson,
    buffers: [{ byteLength: png.length }],
    bufferViews: [{ buffer: 0, byteLength: png.length }],
    images: [{ bufferView: 0, mimeType: "image/png" }],
  };
  assert.doesNotThrow(() =>
    g.validateArchitectureGlb(binaryJson(embedded, png)),
  );
  assert.throws(
    () => g.validateArchitectureGlb(binaryJson(embedded, Buffer.alloc(4))),
    /binary chunk/,
  );
  assert.throws(
    () => g.validateArchitectureGlb(binaryJson(embedded, Buffer.alloc(33))),
    /image header/,
  );
  png.writeUInt32BE(16000, 16);
  assert.throws(
    () => g.validateArchitectureGlb(binaryJson(embedded, png)),
    /texture budget/,
  );
  const jpeg = Buffer.from("ffd8ffc00008080200010000", "hex");
  assert.deepEqual(g.embeddedImageDimensions(jpeg, "image/jpeg"), [256, 512]);
  const webp = Buffer.alloc(30);
  webp.write("RIFF", 0);
  webp.writeUInt32LE(22, 4);
  webp.write("WEBPVP8X", 8);
  webp.writeUInt32LE(10, 16);
  webp[24] = 127;
  webp[27] = 63;
  assert.deepEqual(g.embeddedImageDimensions(webp, "image/webp"), [128, 64]);
  webp[20] = 2;
  assert.throws(
    () => g.embeddedImageDimensions(webp, "image/webp"),
    /image header/,
  );
  const cache = g.createStadiumAssetCache(16);
  const a = new ArrayBuffer(6),
    b = new ArrayBuffer(6),
    c = new ArrayBuffer(6);
  cache.put("a", a);
  cache.put("b", b);
  assert.equal(cache.get("a"), a);
  cache.put("c", c);
  assert.equal(cache.get("b"), undefined);
  assert.equal(cache.get("a"), a);
  cache.put("oversized", new ArrayBuffer(17));
  assert.deepEqual(cache.stats(), { bytes: 12, hits: 2, misses: 1 });
  cache.forget("a");
  assert.equal(cache.stats().bytes, 6);
  cache.clear();
  assert.equal(cache.stats().bytes, 0);
  let min = 1,
    max = 0,
    previous;
  for (let t = 0; t < 120; t += 0.02) {
    const frame = g.sampleMatchFrame(t);
    const energy = g.stadiumMatchEnergy(frame);
    assert.ok(energy >= 0 && energy <= 1);
    if (previous !== undefined) assert.ok(Math.abs(energy - previous) < 0.12);
    previous = energy;
    min = Math.min(min, energy);
    max = Math.max(max, energy);
  }
  assert.ok(max - min > 0.2);
  for (let id = 0; id < 128; id++)
    for (let side of [-1, 1]) {
      const pose = g.supporterArmPose(id, side, 3.2, true, 1);
      assert.ok(Math.abs(pose.shoulder.distanceTo(pose.elbow) - 0.22) < 1e-6);
      assert.ok(Math.abs(pose.elbow.distanceTo(pose.wrist) - 0.205) < 1e-6);
    }
  console.log(
    "M11.5 embedded binary and image preflight, bounded LRU and match-driven crowd checks passed.",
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

// Shared PBR tiles and approximate optical transmission regressions.
for (const kind of [
  "concrete",
  "membrane",
  "steel",
  "cladding",
  "soffit",
  "glass",
  "solar",
  "turf",
  "skin",
  "kit",
  "hair",
  "leather",
  "knit",
]) {
  const maps = g.createStadiumSurfacePixels(kind, 64);
  assert.deepEqual(maps, g.createStadiumSurfacePixels(kind, 64));
  assert.equal(Boolean(maps.emissive), kind === "glass");
  for (const data of Object.values(maps).filter(Boolean)) {
    assert.equal(data.length, 64 * 64 * 4);
    for (let i = 3; i < data.length; i += 4) assert.equal(data[i], 255);
  }
  assert.ok(new Set(maps.baseColor.filter((_, i) => i % 4 === 0)).size > 2);
  for (let i = 0; i < maps.normal.length; i += 4) {
    const n = Array.from(maps.normal.slice(i, i + 3), (v) => (v / 255) * 2 - 1);
    assert.ok(Math.abs(Math.hypot(...n) - 1) < 0.012);
    assert.ok(maps.metallicRoughness[i + 1] > 20);
    if (
      [
        "concrete",
        "membrane",
        "turf",
        "skin",
        "kit",
        "hair",
        "leather",
        "knit",
      ].includes(kind)
    )
      assert.equal(maps.metallicRoughness[i + 2], 0);
  }
  if (kind === "glass") {
    assert.equal(maps.metallicRoughness[(32 * 64 + 32) * 4 + 2], 0);
    assert.ok(maps.metallicRoughness[(32 * 64 + 32) * 4 + 1] < 64);
  }
}
assert.ok(g.FABRIC_TRANSMISSION >= 0.1 && g.FABRIC_TRANSMISSION <= 0.21);
const sunUp = new T.Vector3(0, 1, 0);
assert.equal(g.stadiumMembraneMask(new T.Vector3(0, 0, 0), sunUp), 0);
assert.equal(g.stadiumMembraneMask(new T.Vector3(75, 0, 0), sunUp), 1);
assert.equal(g.stadiumMembraneMask(new T.Vector3(110, 0, 0), sunUp), 0);
assert.equal(g.stadiumMembraneMask(new T.Vector3(75, 60, 0), sunUp), 0);
assert.equal(
  g.stadiumMembraneMask(new T.Vector3(75, 0, 0), new T.Vector3(0, -1, 0)),
  0,
);
for (let x = -135; x <= 135; x += 5)
  for (let z = -120; z <= 120; z += 5) {
    const mask = g.stadiumMembraneMask(
      new T.Vector3(x, 2, z),
      new T.Vector3(-1, 2, 1).normalize(),
    );
    assert.ok(Number.isFinite(mask) && mask >= 0 && mask <= 1);
  }
console.log(
  "M11.3/M11.4: thirteen deterministic PBR surfaces; bounded membrane light mask",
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
    for (const material of modelJson.materials) {
      assert.ok(material.normalTexture);
      const role = { Membrane: "fabric", Soffit: "soffit", Glazing: "glazing" }[
        material.name
      ];
      if (role) assert.equal(material.extras?.stadiumSurfaceRole, role);
      if (role === "glazing") assert.ok(material.emissiveTexture);
    }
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

// M11.4: finite original human meshes, scalp/face bounds, deterministic
// styles and distance hysteresis (the same occupied seat IDs are unchanged).
for (const geometry of [
  g.createHumanHeadGeometry(40, 34),
  g.createHumanHeadGeometry(14, 12),
  g.createHumanFaceGeometry(16),
  g.createHumanEarGeometry(-1),
  g.createHumanEarGeometry(1),
  ...Array.from({ length: 6 }, (_, style) =>
    g.createHumanHairGeometry(style, 22, 11),
  ),
]) {
  const p = geometry.getAttribute("position"),
    n = geometry.getAttribute("normal");
  assert.ok(p.array.every(Number.isFinite) && n.array.every(Number.isFinite));
  assert.ok(geometry.index.count / 3 > 0 && geometry.index.count / 3 < 4000);
  geometry.computeBoundingBox();
  assert.ok(
    geometry.boundingBox.min.y > 1.44 && geometry.boundingBox.max.y < 1.85,
  );
  assert.ok(
    geometry.boundingBox.min.x > -0.14 && geometry.boundingBox.max.x < 0.14,
  );
  for (let i = 0; i < n.count; i++) {
    const length = Math.hypot(n.getX(i), n.getY(i), n.getZ(i));
    assert.ok(length > 0.9 && length < 1.1);
  }
  geometry.dispose();
}
// Revised crowd silhouette and shared staff anatomy remain within bounded
// geometry budgets and provide finite normals / per-vertex colors.
for (const [geometry, budget, colors] of [
  [g.createCrowdSilhouette(4), 32, true],
  [g.createCrowdSilhouette(6), 48, true],
  [g.createCrowdHead(false), 20, true],
  [g.createCrowdHead(true), 80, true],
  [g.createRelaxedHandGeometry(7), 850, false],
  [g.createHumanShoeGeometry(), 450, true],
]) {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  assert.ok(position.array.every(Number.isFinite));
  assert.ok(normal.array.every(Number.isFinite));
  const triangles = (geometry.index?.count ?? position.count) / 3;
  assert.ok(
    triangles > 0 && triangles <= budget,
    `geometry budget: ${triangles} > ${budget}`,
  );
  if (colors) {
    const color = geometry.getAttribute("color");
    assert.equal(color.count, position.count);
    assert.ok(color.array.every(Number.isFinite));
  }
  geometry.dispose();
}
const styles = new Set(),
  garments = new Set();
for (let id = 0; id < 89664; id++) {
  const look = g.supporterAppearance(id);
  assert.deepEqual(look, g.supporterAppearance(id));
  assert.ok(
    look.width >= 0.87 &&
      look.width <= 1.11 + 1e-9 &&
      look.height >= 0.92 &&
      look.height <= 1.08 + 1e-9,
  );
  styles.add(look.hairStyle);
  garments.add(look.garment);
}
assert.equal(styles.size, 6);
assert.equal(garments.size, 6);
for (const quality of ["high", "performance"]) {
  const radius = quality === "high" ? 44 : 30;
  assert.equal(
    g.shouldRenderDetailedFootballer(radius - 0.1, quality, false),
    true,
  );
  assert.equal(
    g.shouldRenderDetailedFootballer(radius + 0.1, quality, false),
    false,
  );
  assert.equal(
    g.shouldRenderDetailedFootballer(radius + 4.9, quality, true),
    true,
  );
  assert.equal(
    g.shouldRenderDetailedFootballer(radius + 5.1, quality, true),
    false,
  );
}
console.log(
  "M11.4: sculpted human mesh bounds/normals, six hairstyles and garments, deterministic identity, player LOD hysteresis passed.",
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
const coachFile = readFileSync(
  "apps/web/public/stadium-assets/coach-human.glb",
);
const coachBinary = coachFile.buffer.slice(
  coachFile.byteOffset,
  coachFile.byteOffset + coachFile.byteLength,
);
g.validateArchitectureGlb(coachBinary, "coach");
assert.throws(() => g.validateArchitectureGlb(coachBinary));
assert.throws(() => g.validateArchitectureGlb(coachBinary, true));
assert.throws(() => g.validateArchitectureGlb(rigBinary, "coach"));

const rigJson = JSON.parse(
  rigFile.subarray(20, 20 + rigFile.readUInt32LE(12)).toString(),
);
assert.equal(rigJson.skins.length, 1);
assert.equal(rigManifest.revision, "h31-human-v4");
assert.ok(rigManifest.triangles > 8012 && rigManifest.triangles <= 18000);
assert.ok(
  rigJson.nodes.some(
    (n) => n.extras?.stadiumCharacterRevision === rigManifest.revision,
  ),
);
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
  {
    getContext: () => fakeGl,
    info: { memory: { geometries: 4, textures: 7 }, programs: [1, 2] },
  },
  fakeCanvas,
);
for (let i = 0; i < 2000; i++) {
  const now = (i * 1000) / 30;
  monitor.before("night-high", now);
  monitor.after(now + 4, 4);
}
assert.equal(fakeCanvas.dataset.benchmarkStatus, "sampling");
assert.equal(fakeCanvas.dataset.benchmarkFps, "30.0");
assert.equal(fakeCanvas.dataset.benchmarkGpuP95, "12.0");
assert.equal(fakeCanvas.dataset.benchmarkCpuP95, "4.0");
assert.equal(fakeCanvas.dataset.benchmarkSamples, "240");
assert.ok(Number(fakeCanvas.dataset.benchmarkTotalSamples) > 1700);
assert.ok(Number(fakeCanvas.dataset.benchmarkElapsedSeconds) > 60);
assert.equal(fakeCanvas.dataset.benchmarkSlowPercent, "0.0");
assert.equal(fakeCanvas.dataset.benchmarkGeometriesBaseline, "4");
assert.equal(fakeCanvas.dataset.benchmarkTexturesPeak, "7");
assert.equal(fakeCanvas.dataset.benchmarkProgramsPeak, "2");
monitor.pause();
assert.equal(fakeCanvas.dataset.benchmarkSamples, "0");
assert.equal(fakeCanvas.dataset.benchmarkGpuP95, undefined);
assert.equal(fakeCanvas.dataset.benchmarkTotalSamples, undefined);
monitor.dispose();
assert.equal(queryId, deleted);
console.log(
  "M10 compact seat picking, all occupancy ranks, HDR sky and GPU monitor lifecycle checks passed.",
);

// Layered soundscape contract: no requests until a gesture; beds, cues,
// independent control, ducking, source cleanup and same-origin validation.
const beds = g.stadiumSoundscapeLevels(1, 1, true, false, false);
const singing = g.stadiumSoundscapeLevels(1, 1, true, true, false);
const scoring = g.stadiumSoundscapeLevels(1, 1, true, true, true);
assert.ok(singing.crowd < beds.crowd && scoring.drums < beds.drums);
assert.ok(scoring.anthem < singing.anthem);
for (const levels of [beds, singing, scoring])
  assert.ok(Object.values(levels).reduce((a, b) => a + b, 0) <= 1);
assert.equal(g.stadiumSoundscapeLevels(1, 0, true, true, true).goal, 0);
assert.equal(g.stadiumSoundscapeLevels(1, 1, false, false, false).drums, 0);

const mediaElements = [];
globalThis.window = {
  location: { href: "http://localhost:3000/demo/stadium" },
  setTimeout,
  clearTimeout,
};
globalThis.Audio = class {
  constructor() {
    mediaElements.push(this);
  }
  paused = true;
  playCalls = 0;
  src = "";
  currentTime = 0;
  volume = 0;
  handlers = new Map();
  addEventListener(name, handler) {
    this.handlers.set(name, handler);
  }
  removeEventListener(name) {
    this.handlers.delete(name);
  }
  play() {
    this.paused = false;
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
const statuses = [],
  cues = [];
assert.equal(
  g.createStadiumSoundscape(
    { crowd: "https://external.example/crowd.mp3" },
    () => {},
    () => {},
    false,
  ),
  null,
);
const matchday = g.createStadiumSoundscape(
  {
    crowd: "/local/crowd.mp3",
    drums: "/local/drums.mp3",
    anthem: "/local/anthem.mp3",
    goal: "/local/goal.mp3",
  },
  (status) => statuses.push(status),
  (cue, status) => cues.push([cue, status]),
  false,
);
assert.ok(matchday);
assert.ok(mediaElements.every((m) => m.playCalls === 0 && m.src === ""));
matchday.setLoop(true);
matchday.start(0.75);
await Promise.resolve();
const active = mediaElements.filter((m) => m.src);
const crowdBed = active.find((m) => m.src.endsWith("/crowd.mp3"));
const drumBed = active.find((m) => m.src.endsWith("/drums.mp3"));
const anthemCue = active.find((m) => m.src.endsWith("/anthem.mp3"));
assert.equal(active.length, 3);
assert.ok(crowdBed.loop && drumBed.loop && !anthemCue.loop);
assert.equal(statuses.at(-1), "on");
assert.deepEqual(cues.at(-1), ["anthem", "on"]);
const ducked = crowdBed.volume;
anthemCue.handlers.get("ended")();
assert.ok(crowdBed.volume > ducked);
matchday.playCue("goal");
await Promise.resolve();
const goalCue = mediaElements.find((m) => m.src.endsWith("/goal.mp3"));
assert.ok(goalCue && !goalCue.loop);
assert.deepEqual(cues.at(-1), ["goal", "on"]);
matchday.setDrums(false);
assert.ok(drumBed.paused);
matchday.stop(true);
assert.ok(mediaElements.every((m) => m.paused));
assert.equal(statuses.at(-1), "off");
matchday.dispose();
assert.ok(mediaElements.every((m) => !m.src && m.handlers.size === 0));
delete globalThis.Audio;
delete globalThis.window;
console.log(
  "Layered audio no-autoplay, headroom, ducking, cue, occupancy, repeat, and teardown checks passed.",
);

// M11.1 architectural regression: closed bevel profiles, independent
// panes, aperture confines, actual upper concourse recess and ray visibility.
function checkGeometry(geometry, expectedTriangles) {
  const pos = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");
  const idx = geometry.index;
  assert.ok(pos.array.every(Number.isFinite));
  assert.ok(normals.array.every(Number.isFinite));
  const n = (idx?.count ?? pos.count) / 3;
  if (expectedTriangles !== undefined) assert.equal(n, expectedTriangles);
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  for (let i = 0; i < n * 3; i += 3) {
    a.fromBufferAttribute(pos, idx ? idx.getX(i) : i);
    b.fromBufferAttribute(pos, idx ? idx.getX(i + 1) : i + 1);
    c.fromBufferAttribute(pos, idx ? idx.getX(i + 2) : i + 2);
    assert.ok(
      b.sub(a).cross(c.sub(a)).lengthSq() > 1e-12,
      "non-degenerate architecture triangles",
    );
  }
  return n;
}
const m11Material = new T.MeshBasicMaterial({ side: T.DoubleSide });
const m11SightlineMeshes = [];
let m11Triangles = 0;
for (const t of tiers) {
  const lip = g.tierLipProfile(t);
  assert.ok(lip.every(([d, y]) => d < t.depth && y < t.height));
  const mesh = new T.Mesh(g.createProfileSweepGeometry(lip), m11Material);
  m11Triangles += checkGeometry(mesh.geometry, lip.length * 384 * 2);
  m11SightlineMeshes.push(mesh);
  for (let boundary = 0; boundary < SECTORS; boundary += 3) {
    const aperture = g.portalOpening(t, boundary);
    const reveal = g.createPortalRevealGeometry(t, boundary);
    m11Triangles += checkGeometry(reveal, 12);
    // Reveal vertices must follow the two inset side curves at their
    // designated depth stations and stay within the vertical aperture.
    const planVertices = [-1, 1].flatMap((side) =>
      [0, 0.55, 0.82, 1].map((t) =>
        g.bowlPoint(
          aperture.theta + side * aperture.halfAngle * 0.96,
          T.MathUtils.lerp(aperture.startDepth, aperture.endDepth, t),
          0,
        ),
      ),
    );
    const pos = reveal.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const v = new T.Vector3().fromBufferAttribute(pos, i);
      assert.ok(
        v.y >= aperture.floor - 1e-4 &&
          v.y <= aperture.floor + aperture.height + 1e-4,
      );
      assert.ok(
        planVertices.some((p) => Math.hypot(p.x - v.x, p.z - v.z) < 1e-4),
        "reveal must remain at an inset aisle depth station",
      );
    }
    reveal.dispose();
  }
}
assert.equal(g.HOSPITALITY_LEVELS.length, 2);
for (const level of g.HOSPITALITY_LEVELS) {
  const g1 = g.createInsetBayGeometry(
    level.front + 0.68,
    level.floor + 0.61,
    level.ceiling - 0.29,
  );
  m11Triangles += checkGeometry(g1, 144 * 3 * 2);
  g1.dispose();
}
assert.equal(g.EXTERIOR_TERRACES.filter((t) => t.open).length, 3);
for (const terrace of g.EXTERIOR_TERRACES) {
  const profile = g.terraceEdgeProfile(terrace);
  assert.ok(
    profile.every(
      ([d, y]) =>
        d >= terrace.inner &&
        d <= terrace.outer &&
        y <= terrace.y &&
        y >= terrace.y - 0.85,
    ),
  );
  const edge = g.createProfileSweepGeometry(profile);
  m11Triangles += checkGeometry(edge, profile.length * 384 * 2);
  edge.dispose();
}
for (const band of g.EXTERIOR_GLASS_BANDS) {
  const glazing = g.createGlazingBandGeometry(band);
  m11Triangles += checkGeometry(glazing, 384);
  m11SightlineMeshes.push(new T.Mesh(glazing, m11Material));
}
const upperBand = g.EXTERIOR_GLASS_BANDS.at(-1);
const viewingTerrace = g.EXTERIOR_TERRACES.filter((t) => t.open).at(-1);
assert.ok(viewingTerrace.outer - upperBand.bottomDepth > 5);
assert.equal(upperBand.topDepth, 63.45);
const sightlineRay = new T.Raycaster();
let visibleRays = 0;
for (const tier of tiers)
  for (let section = 0; section < SECTORS; section += 4)
    for (const row of [1, Math.ceil(tier.rows / 2), tier.rows]) {
      const eye = g.seatEyePoint({
        ring: tier.ring,
        section,
        row,
        seat: Math.ceil(tier.cols / 2),
      });
      const target = new T.Vector3(0, 0.3, 0);
      const distance = eye.distanceTo(target);
      sightlineRay.set(eye, target.sub(eye).normalize());
      sightlineRay.far = distance;
      assert.equal(
        sightlineRay.intersectObjects(m11SightlineMeshes, false).length,
        0,
        "new lip/glazing must not block a representative center-pitch ray",
      );
      visibleRays++;
    }
m11SightlineMeshes.forEach((m) => m.geometry.dispose());
m11Material.dispose();
console.log(
  `M11.1: 89,664 exact seat + eye coordinate fingerprints, 48 portal reveals, 3 open terraces, 288 recessed bays, ${visibleRays} seat sightlines and ${m11Triangles} checked detail triangles passed.`,
);

// M11.2: panel boundaries, actual scalloped surface, structural member
// endpoints, node attachments, geometry-only visibility and draw budget.
const roofDetail = g.ROOF_DETAIL;
const bayCount = g.ROOF_BAYS;
assert.equal(bayCount, 92);
const edge = A.roof.membraneEnd;
const azimuth = (bay, fraction = 0) =>
  ((bay + 0.5 + fraction) / bayCount) * TAU;
const near = (a, b) => a.distanceTo(b) < 1e-5;
for (let bay = 0; bay < bayCount; bay++) {
  for (const t of [0, 0.1, edge / 2, edge, 0.71, 1]) {
    const theta = azimuth(bay);
    assert.ok(
      near(g.roofPoint(theta, t), g.roofBayPoint(theta, t)),
      "panel seams follow envelope",
    );
  }
  const mid = azimuth(bay, 0.5);
  assert.ok(
    Math.abs(
      g.roofPoint(mid, edge / 2).y -
        g.roofBayPoint(mid, edge / 2).y -
        roofDetail.membraneSag,
    ) < 1e-8,
    "membrane has actual transverse curvature",
  );
  for (const t of [0, edge, 1])
    assert.ok(
      near(g.roofPoint(mid, t), g.roofBayPoint(mid, t)),
      "cladding boundaries meet at original shape",
    );
}
const newRoofMeshes = [];
let panelTriangles = 0,
  newRoofArea = 0;
const roofTestMaterial = new T.MeshBasicMaterial({ side: T.DoubleSide });
for (const [zone, radialSteps, thickness] of [
  ["membrane", roofDetail.membraneSteps, 0.085],
  ["cladding", roofDetail.claddingSteps, 0.13],
]) {
  const n =
      zone === "membrane"
        ? roofDetail.membraneAngularSteps
        : roofDetail.angularSteps,
    m = radialSteps;
  const top = g.createRoofPanelGeometry(zone);
  const bottom = g.createRoofPanelGeometry(zone, -thickness, true);
  panelTriangles += checkGeometry(top, bayCount * n * m * 2);
  panelTriangles += checkGeometry(bottom, bayCount * n * m * 2);
  const a = top.getAttribute("position"),
    b = bottom.getAttribute("position");
  const normals = top.getAttribute("normal"),
    undersideNormals = bottom.getAttribute("normal");
  for (let i = 0; i < a.count; i++) {
    assert.ok(Math.abs(a.getY(i) - b.getY(i) - thickness) < 1e-4);
    assert.equal(a.getX(i), b.getX(i));
    assert.equal(a.getZ(i), b.getZ(i));
    assert.ok(normals.getY(i) > 0.5 && undersideNormals.getY(i) < -0.5);
  }
  const perBay = (n + 1) * (m + 1);
  for (let bay = 0; bay < bayCount; bay++)
    for (let row = 0; row <= m; row++) {
      const right = new T.Vector3().fromBufferAttribute(
        a,
        bay * perBay + row * (n + 1) + n,
      );
      const left = new T.Vector3().fromBufferAttribute(
        a,
        ((bay + 1) % bayCount) * perBay + row * (n + 1),
      );
      assert.ok(
        near(right, left),
        "adjacent panels have no gaps, including closing seam",
      );
    }
  newRoofArea += area(top.clone());
  newRoofMeshes.push(
    new T.Mesh(top, roofTestMaterial),
    new T.Mesh(bottom, roofTestMaterial),
  );
}
assert.ok(
  Math.abs(newRoofArea - A.roof.targetSurfaceArea) / A.roof.targetSurfaceArea <
    0.025,
  "shaped roof remains area-calibrated",
);
const sections = [
  g.roofCompressionProfile(),
  g.roofChordProfile(
    roofDetail.innerRingT,
    roofDetail.upperChordY,
    0.004,
    0.26,
  ),
  g.roofChordProfile(
    roofDetail.innerRingT,
    roofDetail.lowerChordY,
    0.0048,
    0.29,
  ),
  g.roofChordProfile(
    roofDetail.rearChordT,
    roofDetail.lowerChordY,
    0.0034,
    0.2,
  ),
];
let ringTriangles = 0;
for (const profile of sections) {
  const mesh = new T.Mesh(
    g.createRoofSectionGeometry(profile),
    roofTestMaterial,
  );
  ringTriangles += checkGeometry(
    mesh.geometry,
    profile.length * bayCount * 4 * 2,
  );
  // Closed sweep with outward faces: signed volume must be positive.
  const pos = mesh.geometry.getAttribute("position"),
    ix = mesh.geometry.index;
  let volume = 0;
  for (let i = 0; i < ix.count; i += 3) {
    const a = new T.Vector3().fromBufferAttribute(pos, ix.getX(i));
    const b = new T.Vector3().fromBufferAttribute(pos, ix.getX(i + 1));
    const c = new T.Vector3().fromBufferAttribute(pos, ix.getX(i + 2));
    volume += a.dot(b.cross(c)) / 6;
  }
  assert.ok(volume > 0, "closed ring has outward winding");
  newRoofMeshes.push(mesh);
}
const groups = g.createRoofMembers();
assert.equal(groups.columns.length, A.roof.supportCount);
assert.equal(groups.bearings.length, A.roof.supportCount);
assert.equal(groups.columnFeet.length, A.roof.supportCount);
assert.equal(groups.upperCables.length, bayCount * roofDetail.cableSteps);
assert.equal(groups.lowerCables.length, bayCount * roofDetail.cableSteps);
assert.equal(groups.hangers.length, 4 * bayCount);
assert.equal(groups.sockets.length, 12 * bayCount);
assert.equal(groups.pins.length, 4 * bayCount);
assert.equal(groups.ringSplices.length, 2 * roofDetail.compressionSegments);
assert.equal(groups.serviceDeck.length, 4 * bayCount);
let memberCount = 0;
for (const [name, members] of Object.entries(groups)) {
  for (const { from, to, width, depth } of members) {
    assert.ok(
      [...from.toArray(), ...to.toArray(), width, depth ?? width].every(
        Number.isFinite,
      ),
    );
    assert.ok(
      from.distanceTo(to) > 0.001 && width > 0 && (depth ?? width) > 0,
      name + " nondegenerate member",
    );
    memberCount++;
  }
}
assert.ok(memberCount < 11000, "bounded repeated roof detail");
for (const lower of [false, true]) {
  const cables = lower ? groups.lowerCables : groups.upperCables;
  for (let bay = 0; bay < bayCount; bay++) {
    const theta = azimuth(bay),
      j = bay * roofDetail.cableSteps;
    const first = cables[j],
      last = cables[j + roofDetail.cableSteps - 1];
    assert.ok(
      near(
        first.from,
        g.roofPoint(
          theta,
          roofDetail.innerRingT,
          lower ? roofDetail.lowerChordY : roofDetail.upperChordY,
        ),
      ),
    );
    assert.ok(
      near(
        last.to,
        g.roofPoint(
          theta,
          A.roof.compressionT,
          lower ? roofDetail.outerLowerY : roofDetail.outerUpperY,
        ),
      ),
    );
    for (let k = 1; k < roofDetail.cableSteps; k++)
      assert.ok(
        near(cables[j + k - 1].to, cables[j + k].from),
        "cable path has no disconnected segment",
      );
    assert.ok(groups.sockets.some((m) => near(m.from, first.from)));
    assert.ok(groups.sockets.some((m) => near(m.from, last.to)));
    if (lower)
      assert.ok(
        g.roofCablePoint(theta, 0.5, true).y <
          g.roofCablePoint(theta, 0.5, false).y - 2.4,
      );
  }
}
// Oriented bounds of every repeated structural element, using the same
// transform as the instanced renderer. Local boxes are exact for box
// members and conservative for cylindrical cables/fittings.
const unitBox = new T.Box3(
  new T.Vector3(-0.5, -0.5, -0.5),
  new T.Vector3(0.5, 0.5, 0.5),
);
const roofMemberBounds = Object.entries(groups).flatMap(([name, members]) =>
  members.map(({ from, to, width, depth }) => {
    const v = to.clone().sub(from);
    const matrix = new T.Matrix4().compose(
      from.clone().lerp(to, 0.5),
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        v.clone().normalize(),
      ),
      new T.Vector3(width, v.length(), depth ?? width),
    );
    return {
      name,
      matrix,
      inverse: matrix.clone().invert(),
      bounds: unitBox.clone().applyMatrix4(matrix),
    };
  }),
);
const rayHit = new T.Vector3(),
  localRay = new T.Ray();
const roofRay = new T.Raycaster();
let roofRays = 0;
for (const x of [-52, -26, 0, 26, 52])
  for (const z of [-33, 0, 33]) {
    roofRay.set(new T.Vector3(x, 80, z), new T.Vector3(0, -1, 0));
    assert.equal(
      roofRay.intersectObjects(newRoofMeshes, false).length,
      0,
      "new skin and inner ring leave pitch open",
    );
  }
for (const tier of tiers)
  for (let section = 0; section < SECTORS; section += 4)
    for (const row of [1, Math.ceil(tier.rows / 2), tier.rows]) {
      const eye = g.seatEyePoint({
        ring: tier.ring,
        section,
        row,
        seat: Math.ceil(tier.cols / 2),
      });
      for (const target of [
        new T.Vector3(0, 0.3, 0),
        new T.Vector3(-52, 0.3, -33),
        new T.Vector3(52, 0.3, 33),
      ]) {
        roofRay.set(eye, target.clone().sub(eye).normalize());
        roofRay.far = eye.distanceTo(target);
        assert.equal(
          roofRay.intersectObjects(newRoofMeshes, false).length,
          0,
          "sampled pitch ray unobstructed by new roof skin/chords",
        );
        for (const member of roofMemberBounds) {
          if (!roofRay.ray.intersectsBox(member.bounds)) continue;
          localRay.copy(roofRay.ray).applyMatrix4(member.inverse);
          const hit = localRay.intersectBox(unitBox, rayHit);
          assert.ok(
            hit === null ||
              hit.applyMatrix4(member.matrix).distanceTo(eye) > roofRay.far,
            `sampled pitch ray avoids structural member ${member.name}: tier ${tier.ring}, section ${section}, row ${row}`,
          );
        }
        roofRays++;
      }
    }
newRoofMeshes.forEach((m) => m.geometry.dispose());
roofTestMaterial.dispose();
console.log(
  `M11.2: ${bayCount} matched curved bays; ${Math.round(newRoofArea)} m² actual shaped skin; ${panelTriangles} panel + ${ringTriangles} chord triangles; ${memberCount} structural members; ${roofRays} roof skin/chord and member-bound sightlines; ${minimumM112Clearance.toFixed(2)}m conservative cable/skin clearance across all seats.`,
);
