import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const code = ts.transpileModule(
  readFileSync("packages/ui/src/lib/stadium-character-intake.ts", "utf8"),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;
const mod = { exports: {} };
new Function("module", "exports", code)(mod, mod.exports);
const { preflightCharacterGlb, characterizeRig } = mod.exports;
const bytes = readFileSync("apps/web/public/stadium-assets/player-rig.glb");
const array = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
const base = preflightCharacterGlb(array(bytes));
assert.equal(base.triangles, 13758);
assert.equal(base.joints, 15);
assert.equal(
  characterizeRig(base.jointNames).filter((x) => x.joint).length,
  15,
);
assert.equal(
  characterizeRig(["mixamorigLeftArm"]).find((x) => x.role === "UpperArmL")
    .joint,
  "mixamorigLeftArm",
);
assert.equal(
  characterizeRig(["Head", "head"]).find((x) => x.role === "Head").ambiguous,
  true,
);
assert.throws(
  () => preflightCharacterGlb(array(bytes.subarray(0, bytes.length - 10))),
  /incomplete/,
);
const originalLength = bytes.readUInt32LE(12);
const original = JSON.parse(bytes.subarray(20, 20 + originalLength).toString());
const binary = bytes.subarray(20 + originalLength);
function mutate(fn) {
  const json = structuredClone(original);
  fn(json);
  const j = Buffer.from(JSON.stringify(json));
  const padded = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]);
  const header = Buffer.from(bytes.subarray(0, 20));
  header.writeUInt32LE(padded.length, 12);
  header.writeUInt32LE(20 + padded.length + binary.length, 8);
  return array(Buffer.concat([header, padded, binary]));
}
assert.throws(
  () =>
    preflightCharacterGlb(
      mutate((j) => (j.buffers[0].uri = "https://example.com/external.bin")),
    ),
  /embedded buffer/,
);
assert.throws(
  () => preflightCharacterGlb(mutate((j) => (j.skins = []))),
  /rigged human/,
);
assert.throws(
  () =>
    preflightCharacterGlb(mutate((j) => (j.bufferViews[0].byteLength = 1e9))),
  /exceeds/,
);
assert.throws(
  () =>
    preflightCharacterGlb(
      mutate((j) => (j.extensionsUsed = ["KHR_draco_mesh_compression"])),
    ),
  /uncompressed/,
);
assert.throws(
  () =>
    preflightCharacterGlb(
      mutate((j) => (j.images = [{ uri: "https://example.com/texture.png" }])),
    ),
  /embedded PNG/,
);
console.log(
  "Character intake: existing player GLB, 15 joint mappings, truncation, external resource, missing skin, oversized buffer and compression rejection passed.",
);

const coachBytes = readFileSync(
  "apps/web/public/stadium-assets/coach-human.glb",
);
const coach = preflightCharacterGlb(array(coachBytes));
assert.equal(coach.triangles, 28534);
assert.equal(coach.joints, 56);
assert.equal(coach.clips, 1);
assert.equal(coach.textures, 10);
assert.equal(
  characterizeRig(coach.jointNames).filter((row) => row.joint).length,
  15,
);
assert.ok(coach.bytes < 2_200_000);
console.log(
  "Licensed coach intake: geometry, textures, 56 joints, idle animation and 15 name-mapping hints verified.",
);
