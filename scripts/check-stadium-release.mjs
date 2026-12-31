// Fail release QA if shipped asset sizes/provenance or registry parity drift.
// Local recordings are deliberately not considered shippable assets.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const directory = "apps/web/public/stadium-assets";
const read = (file) => JSON.parse(readFileSync(join(directory, file), "utf8"));
const architecture = read("manifest.json").assets;
const player = read("player-manifest.json");
const all = [...architecture, player];
const approved = new Set(["manifest.json", "player-manifest.json"]);
let payload = 0;
for (const asset of all) {
  assert.match(asset.file, /^[a-z0-9-]+\.glb$/);
  assert.ok(!approved.has(asset.file), "Duplicate asset");
  assert.match(asset.source, /Original/);
  const bytes = readFileSync(join(directory, asset.file));
  assert.ok(bytes.length <= 1_500_000, asset.file + " exceeds 1.5MB");
  assert.equal(bytes.length, asset.bytes);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), asset.sha256);
  approved.add(asset.file);
  if (!asset.file.includes("fixture")) payload += bytes.length;
}
assert.ok(payload <= 3_000_000, "Default scene exceeds 3MB");
// This separately budgeted CC0 pilot is requested only in pitchside.
const coach = read("coach-manifest.json");
const coachBytes = readFileSync(join(directory, coach.file));
assert.equal(coach.file, "coach-human.glb");
assert.equal(coach.license, "CC0-1.0");
assert.equal(coach.delivery, "pitchside-only");
assert.match(coach.sourceSha256, /^[a-f0-9]{64}$/);
assert.equal(coach.bytes, coachBytes.length);
assert.equal(
  coach.sha256,
  createHash("sha256").update(coachBytes).digest("hex"),
);
assert.ok(
  coach.bytes <= 2_200_000 && coach.triangles <= 37_000 && coach.joints === 56,
);
approved.add("coach-manifest.json");
approved.add(coach.file);
assert.deepEqual(
  new Set(readdirSync(directory)),
  approved,
  "Unexpected public stadium assets",
);
const installable = JSON.parse(
  readFileSync("apps/web/public/r/stadium-seat-explorer.json", "utf8"),
);
assert.equal(
  installable.files[0].content,
  readFileSync("packages/ui/src/components/stadium-seat-explorer.tsx", "utf8"),
  "Registry source differs",
);
assert.equal(
  execFileSync("git", ["ls-files", "tmp/audio"], { encoding: "utf8" }).trim(),
  "",
  "Private audio tracked by Git",
);
assert.equal(
  execFileSync("git", ["check-ignore", "tmp/audio/optimized/anthem.mp3"], {
    encoding: "utf8",
  }).trim(),
  "tmp/audio/optimized/anthem.mp3",
  "Private audio not ignored",
);
console.log(
  "Stadium release checks passed:",
  all.length,
  "original GLBs; default payload",
  payload,
  "bytes; optional licensed coach",
  coach.bytes,
  "bytes; registry exact; local audio ignored.",
);
