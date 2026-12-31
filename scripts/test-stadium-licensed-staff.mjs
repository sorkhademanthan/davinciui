import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

const file = resolve("packages/ui/src/components/stadium-seat-explorer.tsx");
const require = createRequire(file);
const T = require("three");
const root = resolve(require.resolve("three"), "../..");
const { GLTFLoader } = await import(
  pathToFileURL(root + "/examples/jsm/loaders/GLTFLoader.js").href
);
const { clone } = await import(
  pathToFileURL(root + "/examples/jsm/utils/SkeletonUtils.js").href
);
globalThis.ProgressEvent ??= class {};
const source =
  readFileSync(file, "utf8") +
  "\nexport { stadiumIdentity, dressTechnicalStaff, shapeStadiumHuman, finishMatchKit, dressStadiumBoot, createCoachRig, poseCoachRig, technicalStaffActors, technicalStaffPose };";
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
const {
  createCoachRig,
  poseCoachRig,
  technicalStaffActors,
  technicalStaffPose,
} = loaded.exports;

// Node cannot decode browser image resources. Strip only texture/material
// references in memory, leaving the actual GLB skin, joints and clip intact.
const b = readFileSync("apps/web/public/stadium-assets/coach-human.glb");
const n = b.readUInt32LE(12);
const json = JSON.parse(b.subarray(20, 20 + n));
for (const material of json.materials) {
  material.pbrMetallicRoughness = {};
  delete material.normalTexture;
  delete material.extensions;
}
delete json.extensionsUsed;
delete json.images;
delete json.textures;
delete json.samplers;
const raw = Buffer.from(JSON.stringify(json));
const padded = Buffer.alloc((raw.length + 3) & ~3, 32);
raw.copy(padded);
const header = Buffer.from(b.subarray(0, 20));
header.writeUInt32LE(padded.length, 12);
const glb = Buffer.concat([header, padded, b.subarray(20 + n)]);
glb.writeUInt32LE(glb.length, 8);
const { scene, animations } = await new GLTFLoader().parseAsync(
  glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength),
  "",
);

const actors = technicalStaffActors();
const models = actors.map(() => clone(scene));
const rigs = models.map((model, i) => {
  const holder = new T.Group();
  holder.add(model);
  holder.position.set(actors[i].x, 0, actors[i].z);
  holder.rotation.y = Math.PI;
  holder.scale.setScalar(
    actors[i].role === "substitute"
      ? 0.965 + ((actors[i].seat + 3 * actors[i].team) % 7) * 0.014
      : [1, 0.975, 1.045, 1.005][
          actors[i].team * 2 + Number(actors[i].role === "assistant")
        ],
  );
  return createCoachRig(
    model,
    holder,
    animations[0],
    new T.Vector3(1.025, 1, 0.99),
  );
});
assert.equal(new Set(rigs.map((r) => r.bones.get("head"))).size, 16);
function points(rig) {
  return [...rig.bones.values()].flatMap((bone) =>
    bone.getWorldPosition(new T.Vector3()).toArray(),
  );
}
for (const [i, actor] of actors.entries()) {
  const rig = rigs[i],
    seated = actor.seat !== null;
  const sample = (time, age, team, motion) => {
    const pose = technicalStaffPose(
      actor,
      i,
      time,
      { x: 10, z: 0 },
      0.7,
      age,
      team,
      motion,
    );
    poseCoachRig(rig, pose, seated, time, motion, actor.role === "substitute");
    assert.ok(points(rig).every(Number.isFinite));
    if (seated) {
      const hip = rig.bones.get("pelvis").getWorldPosition(new T.Vector3());
      assert.ok(Math.abs(hip.y - 0.714) < 0.005, "seated pelvis contact");
      for (const side of ["l", "r"]) {
        const foot = rig.bones
          .get("foot_" + side)
          .getWorldPosition(new T.Vector3());
        const knee = rig.bones
          .get("calf_" + side)
          .getWorldPosition(new T.Vector3());
        assert.ok(
          Math.abs(foot.y - 0.238) < 0.015,
          "feet stay on dugout floor",
        );
        assert.ok(knee.z < actor.z - 0.25, "knees bend toward pitch");
        assert.ok(knee.y > foot.y + 0.25, "shins remain upright");
      }
    }
    return points(rig);
  };
  const rest = sample(0, Infinity, 0, false);
  const goal = sample(1.2, 1.2, actor.team, true);
  assert.ok(
    goal.some((v, j) => Math.abs(v - rest[j]) > 0.08),
    "goal changes articulated pose",
  );
  sample(4.2, 1.2, 1 - actor.team, true);
  const still = sample(0, Infinity, 0, false);
  assert.ok(
    still.every((v, j) => Math.abs(v - rest[j]) < 0.00001),
    "repeatable reduced-motion pose",
  );
  assert.ok(
    sample(0, Infinity, 0, false).every(
      (v, j) => Math.abs(v - still[j]) < 0.00001,
    ),
    "no pose drift",
  );
}
console.log(
  "Licensed staff: 16 independent GLB skeletons, seated knee/foot/hip contact, goal response, deterministic reduced motion passed.",
);

// Validate material composition for every detailed role before WebGL review.
const {
  stadiumIdentity,
  dressTechnicalStaff,
  shapeStadiumHuman,
  finishMatchKit,
  dressStadiumBoot,
} = loaded.exports;
const identities = Array.from({ length: 38 }, (_, i) => stadiumIdentity(i));
assert.equal(
  new Set(identities.map((v) => v.face.toArray().join(","))).size,
  38,
);
assert.equal(
  new Set(identities.map((v) => v.build.toArray().join(","))).size,
  38,
);
assert.equal(new Set(identities.slice(0, 16).map((v) => v.cut)).size, 5);
for (const [index, id] of identities.entries()) {
  assert.deepEqual(id, stadiumIdentity(index));
  assert.ok(
    [...id.face.toArray(), ...id.build.toArray()].every(
      (x) => Number.isFinite(x) && Math.abs(x) <= 1,
    ),
  );
}
for (const name of [
  "Sam | original top",
  "Sam | anatomical body.body",
  "Sam | anatomical body.short01",
  "Jersey",
  "Shorts",
  "Socks",
  "Boots",
  "Skin",
]) {
  const material = new T.MeshStandardMaterial();
  material.name = name;
  const field = !name.startsWith("Sam");
  if (name.endsWith("original top"))
    dressTechnicalStaff(material, false, true, 3, new T.Texture());
  if (["Jersey", "Shorts", "Socks"].includes(name))
    finishMatchKit(material, "#e9ba64");
  if (name === "Boots") dressStadiumBoot(material, true, 1);
  else shapeStadiumHuman(material, 3, field);
  const shader = { ...T.ShaderLib.standard, uniforms: {} };
  material.onBeforeCompile(shader);
  assert.ok(!shader.fragmentShader.includes("float patch="));
  if (name === "Boots") assert.ok(shader.fragmentShader.includes("crossLace"));
  else assert.ok(shader.vertexShader.includes("faceShape"));
  if (name.endsWith("original top"))
    assert.equal(shader.uniforms.bibIndex.value, 3);
  if (["Jersey", "Shorts", "Socks"].includes(name))
    assert.ok(shader.fragmentShader.includes("threadColor"));
}
console.log(
  "H3/H4: 38 stable face/build profiles, five bench cuts, layered kit, bib and boot shaders passed.",
);
