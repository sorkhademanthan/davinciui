/** Optimize the user's CC0 Innerscene Sam GLB, preserving bind poses, skin weights and idle clip. */
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { resolve } from "node:path";
const root = createRequire(resolve("package.json"));
const sharp = root(resolve("node_modules/.pnpm/node_modules/sharp"));
const { MeshoptSimplifier: simplifier } = await import(
  root.resolve(resolve("node_modules/.pnpm/node_modules/meshoptimizer"))
);
await simplifier.ready;
const input =
  process.argv[2] ??
  "tmp/character-intake/idle-standing-sam-3d-person-animated.glb";
const output = "apps/web/public/stadium-assets/coach-human.glb";
const bytes = readFileSync(input);
const hash = (buffer) => createHash("sha256").update(buffer).digest("hex");
assert.equal(bytes.readUInt32LE(0), 0x46546c67);
assert.equal(bytes.readUInt32LE(4), 2);
assert.equal(bytes.readUInt32LE(8), bytes.length);
const jsonLength = bytes.readUInt32LE(12);
const doc = JSON.parse(bytes.subarray(20, 20 + jsonLength));
assert.match(doc.asset.copyright, /Innerscene.*CC0 1\.0/);
assert.equal(doc.skins[0].joints.length, 56);
assert.equal(doc.animations[0].name, "Idle_Standing");
const binary = bytes.subarray(28 + jsonLength);
const originals = doc.bufferViews;
const accessors = doc.accessors;
const view = (id) => {
  const v = originals[id];
  return binary.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
};
const sizes = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 },
  components = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const arrays = {
  5121: Uint8Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const readAccessor = (i) => {
  const a = accessors[i],
    v = originals[a.bufferView];
  assert.equal(a.sparse, undefined);
  assert.equal(v.byteStride, undefined);
  const stride = sizes[a.componentType] * components[a.type],
    offset = a.byteOffset ?? 0;
  const copy = Uint8Array.from(
    view(a.bufferView).subarray(offset, offset + a.count * stride),
  );
  return new arrays[a.componentType](copy.buffer);
};
const chunks = [],
  outViews = [],
  outAccessors = [];
let offset = 0;
function addView(data, target) {
  const b = Buffer.from(data);
  const i = outViews.length;
  outViews.push({
    buffer: 0,
    byteOffset: offset,
    byteLength: b.length,
    ...(target ? { target } : {}),
  });
  const aligned = Buffer.alloc((b.length + 3) & ~3);
  b.copy(aligned);
  chunks.push(aligned);
  offset += aligned.length;
  return i;
}
function addAccessor(data, original, target) {
  const {
    bufferView: _,
    byteOffset: __,
    min: ___,
    max: ____,
    ...spec
  } = original;
  const i = outAccessors.length;
  outAccessors.push({
    ...spec,
    count: data.length / components[spec.type],
    bufferView: addView(
      new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
      target,
    ),
  });
  if (spec.type === "VEC3" && original.min && original.max) {
    const min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity];
    for (let j = 0; j < data.length; j++) {
      const k = j % 3;
      min[k] = Math.min(min[k], data[j]);
      max[k] = Math.max(max[k], data[j]);
    }
    Object.assign(outAccessors[i], { min, max });
  } else if (original.min && original.max)
    Object.assign(outAccessors[i], { min: original.min, max: original.max });
  return i;
}
let tris = 0,
  vert = 0;
for (const [meshId, mesh] of doc.meshes.entries()) {
  if (meshId === 7) continue; // held phone is not used by the coach
  for (const primitive of mesh.primitives) {
    const pos = readAccessor(primitive.attributes.POSITION);
    const normal = readAccessor(primitive.attributes.NORMAL);
    const uv =
      primitive.attributes.TEXCOORD_0 === undefined
        ? new Float32Array((pos.length / 3) * 2)
        : readAccessor(primitive.attributes.TEXCOORD_0);
    const skin = readAccessor(primitive.attributes.WEIGHTS_0);
    const initial = Uint32Array.from(readAccessor(primitive.indices));
    // Retain eye, eyebrow, eyelash meshes; reduce dense body, teeth, and hair roots.
    const ratio =
      meshId === 8
        ? 0.26
        : meshId === 2
          ? 0.24
          : meshId === 10
            ? 0.58
            : meshId === 11
              ? 0.25
              : meshId === 4
                ? 0.7
                : meshId === 9
                  ? 0.65
                  : 1;
    let indices = initial;
    if (ratio < 1) {
      const attributes = new Float32Array((pos.length / 3) * 9);
      for (let i = 0; i < pos.length / 3; i++) {
        attributes.set(normal.subarray(i * 3, i * 3 + 3), i * 9);
        attributes.set(uv.subarray(i * 2, i * 2 + 2), i * 9 + 3);
        attributes.set(skin.subarray(i * 4, i * 4 + 4), i * 9 + 5);
      }
      // Joint discontinuities are not merged: high weights on normal/UV/skin
      // and the default topology constraints retain the original seam vertices.
      [indices] = simplifier.simplifyWithAttributes(
        initial,
        pos,
        3,
        attributes,
        9,
        [0.3, 0.3, 0.3, 0.5, 0.5, 0.2, 0.2, 0.2, 0.2],
        null,
        Math.max(3, Math.floor((initial.length / 3) * ratio) * 3),
        0.018,
        [],
      );
    }
    const originalIndices = indices.slice();
    const [remap, count] = simplifier.compactMesh(indices);
    // compactMesh rewrites indices; its remap maps old indices to compact indices.
    assert.equal(indices.length, originalIndices.length);
    for (let i = 0; i < originalIndices.length; i++)
      assert.equal(remap[originalIndices[i]], indices[i]);
    for (const [semantic, id] of Object.entries(primitive.attributes)) {
      const a = accessors[id],
        data = readAccessor(id),
        width = components[a.type],
        compact = new arrays[a.componentType](count * width);
      for (let i = 0; i < remap.length; i++)
        if (remap[i] !== 0xffffffff)
          compact.set(
            data.subarray(i * width, i * width + width),
            remap[i] * width,
          );
      if (semantic === "WEIGHTS_0") {
        // glTF normalized unsigned shorts preserve 4-weight sums with less
        // than 1/65535 quantization per channel, freeing texture budget.
        const weights = new Uint16Array(compact.length);
        for (let i = 0; i < compact.length; i += 4) {
          const total =
            compact[i] + compact[i + 1] + compact[i + 2] + compact[i + 3];
          assert.ok(total > 0 && Number.isFinite(total));
          let largest = 0,
            sum = 0;
          for (let j = 0; j < 4; j++) {
            weights[i + j] = Math.floor((compact[i + j] / total) * 65535);
            sum += weights[i + j];
            if (compact[i + j] > compact[i + largest]) largest = j;
          }
          weights[i + largest] += 65535 - sum;
        }
        primitive.attributes[semantic] = addAccessor(
          weights,
          { ...a, componentType: 5123, normalized: true },
          34962,
        );
      } else primitive.attributes[semantic] = addAccessor(compact, a, 34962);
    }
    primitive.indices = addAccessor(
      Uint16Array.from(indices),
      {
        ...accessors[primitive.indices],
        componentType: 5123,
        min: undefined,
        max: undefined,
      },
      34963,
    );
    assert.ok(count < 65536);
    tris += indices.length / 3;
    vert += count;
    console.log(
      mesh.name,
      initial.length / 3,
      "→",
      indices.length / 3,
      "triangles",
      count,
      "vertices",
    );
  }
}
// Keep all skeleton transforms and animation channels unchanged.
const saved = new Map();
function transferAccessor(i) {
  if (!saved.has(i)) saved.set(i, addAccessor(readAccessor(i), accessors[i]));
  return saved.get(i);
}
for (const skin of doc.skins)
  skin.inverseBindMatrices = transferAccessor(skin.inverseBindMatrices);
for (const anim of doc.animations)
  for (const sampler of anim.samplers) {
    sampler.input = transferAccessor(sampler.input);
    sampler.output = transferAccessor(sampler.output);
  }
for (const [i, image] of doc.images.entries()) {
  const size = i === 5 ? 1536 : i === 0 || i === 1 || i === 2 ? 256 : 512;
  let pipeline = sharp(view(image.bufferView)).resize({
    width: size,
    height: size,
    fit: "inside",
    withoutEnlargement: true,
  });
  const keepAlpha = [0, 1, 2, 8].includes(i);
  const data = await (
    keepAlpha
      ? pipeline.png({ compressionLevel: 9, palette: i !== 8 })
      : pipeline
          .removeAlpha()
          .jpeg({ quality: i === 5 ? 85 : 78, mozjpeg: true })
  ).toBuffer();
  image.bufferView = addView(data);
  image.mimeType = keepAlpha ? "image/png" : "image/jpeg";
}
// Remove the handheld phone mesh from the scene (retain original rig/clip).
const phone = doc.nodes.findIndex((n) => n.name === "Phone");
for (const n of doc.nodes)
  if (n.children) n.children = n.children.filter((i) => i !== phone);
doc.nodes[phone] = { name: "Removed casual accessory" };
doc.meshes.splice(7, 1);
for (const n of doc.nodes) if (Number.isInteger(n.mesh) && n.mesh > 7) n.mesh--;
// Recolor only kit fabrics, preserving the source's all other PBR materials.
doc.materials[4].pbrMetallicRoughness.baseColorFactor = [
  0.035, 0.065, 0.105, 1,
];
doc.materials[5].pbrMetallicRoughness.baseColorFactor = [
  0.018, 0.026, 0.043, 1,
];
doc.materials[10].pbrMetallicRoughness.baseColorFactor = [0.16, 0.17, 0.19, 1];
doc.asset.generator = "DavinciUI CC0 coach optimization / meshoptimizer";
doc.asset.extras = {
  sourceSha256: hash(bytes),
  revision: "sam-coach-pilot-v1",
};
doc.bufferViews = outViews;
doc.accessors = outAccessors;
doc.buffers = [{ byteLength: offset }];
const encoded = Buffer.from(JSON.stringify(doc));
const json = Buffer.alloc((encoded.length + 3) & ~3, 32);
encoded.copy(json);
const header = Buffer.alloc(28);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(28 + json.length + offset, 8);
header.writeUInt32LE(json.length, 12);
header.writeUInt32LE(0x4e4f534a, 16);
header.writeUInt32LE(offset, 20);
header.writeUInt32LE(0x004e4942, 24);
const glb = Buffer.concat([
  header.subarray(0, 20),
  json,
  header.subarray(20),
  ...chunks,
]);
assert.ok(
  glb.length <= 2_200_000,
  "Coach pilot exceeds optional 2.2MB budget: " + glb.length,
);
assert.ok(tris <= 37000, "Coach exceeds 37k triangle budget: " + tris);
writeFileSync(output, glb);
const manifest = {
  file: "coach-human.glb",
  bytes: glb.length,
  sha256: hash(glb),
  source:
    "Innerscene Corp, Sam idle standing (CC0-1.0), adapted from MakeHuman/MPFB",
  sourceUrl:
    "https://www.innerscene.com/tools/library/3d-parts/idle-standing-sam-3d-person-animated-1f9f1217",
  license: "CC0-1.0",
  sourceSha256: hash(bytes),
  sourceBytes: bytes.length,
  triangles: tris,
  vertices: vert,
  joints: 56,
  animation: "Idle_Standing",
  delivery: "pitchside-only",
};
writeFileSync(
  "apps/web/public/stadium-assets/coach-manifest.json",
  JSON.stringify(manifest, null, 2) + "\n",
);
console.log(manifest);
