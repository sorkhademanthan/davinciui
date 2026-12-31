// Original, calibrated architecture assets for DavinciUI. No external models
// or textures. The dimensions are the illustrative scene's, not a survey.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { deflateSync } from "node:zlib";
import ts from "typescript";

const sourcePath = resolve(
  "packages/ui/src/components/stadium-seat-explorer.tsx",
);
const require = createRequire(sourcePath);
const T = require("three");
const { GLTFExporter } = await import(
  pathToFileURL(require.resolve("three/addons/exporters/GLTFExporter.js")).href
);
const source =
  readFileSync(sourcePath, "utf8") +
  "\nexport { ARCHITECTURE, EXTERIOR_GLASS_BANDS, createRoofPanelGeometry, createGlazingBandGeometry, createSolarGeometry, bowlPoint, joinSpectatorParts, validateArchitectureGlb, validateArchitectureModel, createStadiumSurfacePixels };";
const loaded = { exports: {} };
new Function(
  "require",
  "module",
  "exports",
  ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText,
)(require, loaded, loaded.exports);
const g = loaded.exports;
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((result) => {
      this.result = result;
      this.onloadend?.();
    });
  }
};

// Small seamless procedural PBR tiles. Encode directly as RGB PNG so the
// generator needs no DOM, canvas, network or image-processing dependency.
const S = 128;
const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++)
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const size = Buffer.alloc(4),
    crc = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, crc]);
}
function png(sample) {
  const raw = Buffer.alloc(S * (1 + S * 3));
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const rgb = sample(x, y);
      for (let channel = 0; channel < 3; channel++)
        raw[y * (1 + S * 3) + 1 + x * 3 + channel] = clampByte(rgb[channel]);
    }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(S, 0);
  header.writeUInt32BE(S, 4);
  header[8] = 8;
  header[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
const tau = Math.PI * 2;
const maps = Object.fromEntries(
  Object.entries({
    Membrane: "membrane",
    Cladding: "cladding",
    Soffit: "soffit",
    Glazing: "glass",
    Solar: "solar",
    Frame: "steel",
  }).map(([name, kind]) => {
    const pixels = g.createStadiumSurfacePixels(kind, S);
    const encode = (data) =>
      png((x, y) => data.subarray((y * S + x) * 4, (y * S + x) * 4 + 3));
    return [
      name,
      {
        baseColorTexture: encode(pixels.baseColor),
        normalTexture: encode(pixels.normal),
        metallicRoughnessTexture: encode(pixels.metallicRoughness),
        ...(pixels.emissive
          ? { emissiveTexture: encode(pixels.emissive) }
          : {}),
      },
    ];
  }),
);

// Add embedded PNG bufferViews to the exporter-produced GLB. All offsets and
// chunk sizes are padded to the glTF 4-byte alignment. PBR texture semantics
// are standard glTF fields (normal and metallic/roughness are linear).
function embedTextures(bytes) {
  const b = Buffer.from(bytes),
    jsonSize = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + jsonSize).toString());
  const binStart = 20 + jsonSize + 8;
  const chunks = [
    b.subarray(binStart, binStart + b.readUInt32LE(binStart - 8)),
  ];
  let length = chunks[0].length;
  json.images = [];
  json.textures = [];
  json.samplers = [
    { magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 },
  ];
  const embedded = new Map();
  for (const material of json.materials) {
    const textures = maps[material.name];
    if (!textures) continue;
    for (const [slot, data] of Object.entries(textures)) {
      const key = material.name + ":" + slot;
      let index = embedded.get(key);
      if (index === undefined) {
        const view = json.bufferViews.length;
        json.bufferViews.push({
          buffer: 0,
          byteOffset: length,
          byteLength: data.length,
        });
        const padded = Buffer.concat([
          data,
          Buffer.alloc((4 - (data.length % 4)) % 4),
        ]);
        chunks.push(padded);
        length += padded.length;
        const image = json.images.length;
        json.images.push({
          bufferView: view,
          mimeType: "image/png",
          name: material.name + " " + slot,
        });
        index = json.textures.length;
        json.textures.push({ sampler: 0, source: image });
        embedded.set(key, index);
      }
      const pbr =
        slot === "baseColorTexture" || slot === "metallicRoughnessTexture";
      (pbr ? material.pbrMetallicRoughness : material)[slot] = { index };
      if (slot === "normalTexture") material.normalTexture.scale = 0.45;
    }
    // Maps provide physical roughness/metallic factors; don't multiply their
    // values by the preview material's original factor.
    material.pbrMetallicRoughness.baseColorFactor = [1, 1, 1, 1];
    material.pbrMetallicRoughness.roughnessFactor = 1;
    material.pbrMetallicRoughness.metallicFactor = 1;
  }
  json.buffers[0].byteLength = length;
  const rawJson = Buffer.from(JSON.stringify(json));
  const text = Buffer.concat([
    rawJson,
    Buffer.alloc((4 - (rawJson.length % 4)) % 4, 32),
  ]);
  const header = Buffer.alloc(20),
    binHeader = Buffer.alloc(8);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(20 + text.length + 8 + length, 8);
  header.writeUInt32LE(text.length, 12);
  header.writeUInt32LE(0x4e4f534a, 16);
  binHeader.writeUInt32LE(length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4);
  const result = Buffer.concat([header, text, binHeader, ...chunks]);
  return result.buffer.slice(
    result.byteOffset,
    result.byteOffset + result.byteLength,
  );
}
function mesh(parent, name, geo, color, props = {}, repeats) {
  if (repeats) {
    const uv = geo.getAttribute("uv");
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) * repeats[0], uv.getY(i) * repeats[1]);
  }
  const mat = new T.MeshStandardMaterial({
    color,
    roughness: 0.75,
    side: T.DoubleSide,
    ...props,
  });
  mat.name = name;
  const role = { Membrane: "fabric", Soffit: "soffit", Glazing: "glazing" }[
    name
  ];
  if (role) mat.userData.stadiumSurfaceRole = role;
  const object = new T.Mesh(geo, mat);
  object.name = name;
  parent.add(object);
}
const roof = new T.Group();
roof.name = "DavinciUI original detailed canopy";
mesh(
  roof,
  "Membrane",
  g.createRoofPanelGeometry("membrane"),
  "#e7dfcb",
  {},
  [92, 5],
);
mesh(
  roof,
  "Cladding",
  g.createRoofPanelGeometry("cladding"),
  "#8897ac",
  { emissive: "#000000" },
  [92, 7],
);
mesh(
  roof,
  "Membrane",
  g.createRoofPanelGeometry("membrane", -0.085, true),
  "#e0d7c4",
  {},
  [92, 4],
);
mesh(
  roof,
  "Soffit",
  g.createRoofPanelGeometry("cladding", -0.13, true),
  "#aeb9c0",
  { emissive: "#000000" },
  [92, 6],
);
mesh(roof, "Solar", g.createSolarGeometry(), "#283c58", {}, [1, 1]);
const facade = new T.Group();
facade.name = "DavinciUI original detailed facade";
const posts = [];
for (const [i, band] of g.EXTERIOR_GLASS_BANDS.entries()) {
  mesh(
    facade,
    "Glazing",
    g.createGlazingBandGeometry(band),
    "#637b92",
    { emissive: "#fff3d7", emissiveIntensity: 0.48 },
    [144, Math.max(2, Math.round((band.top - band.bottom) / 4))],
  );
  for (const y of [
    band.bottom + 0.09,
    (band.bottom + band.top) / 2,
    band.top - 0.09,
  ])
    mesh(
      facade,
      "Frame",
      g.createGlazingBandGeometry(band, y - 0.08, y + 0.08, 0.16),
      "#a3a7aa",
      { metalness: 0.55, roughness: 0.4 },
    );
  for (let bay = 0; bay < 144; bay++) {
    const theta = (bay / 144) * tau;
    const bottom = g.bowlPoint(theta, band.bottomDepth + 0.16, band.bottom);
    const top = g.bowlPoint(theta, band.topDepth + 0.16, band.top);
    const vector = top.clone().sub(bottom);
    const center = bottom.clone().lerp(top, 0.5);
    const q = new T.Quaternion().setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      vector.clone().normalize(),
    );
    const post = new T.BoxGeometry(0.1, vector.length(), 0.16)
      .rotateY(theta)
      .applyQuaternion(q)
      .translate(center.x, center.y, center.z);
    posts.push(post);
  }
}
mesh(facade, "Frame", g.joinSpectatorParts(posts), "#adb4b8", {
  metalness: 0.58,
  roughness: 0.41,
});
const dir = resolve("apps/web/public/stadium-assets");
mkdirSync(dir, { recursive: true });
const assets = [];
for (const [slot, model] of [
  ["canopy", roof],
  ["facade", facade],
]) {
  const triangles = g.validateArchitectureModel(model, slot);
  const data = embedTextures(
    await new GLTFExporter().parseAsync(model, { binary: true }),
  );
  g.validateArchitectureGlb(data);
  if (data.byteLength > 1_500_000)
    throw Error(slot + " exceeds repo public-file budget");
  const file = slot + "-detail.glb",
    bytes = Buffer.from(data);
  writeFileSync(resolve(dir, file), bytes);
  assets.push({
    file,
    slot,
    bytes: bytes.length,
    triangles,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    source:
      slot === "facade"
        ? "Original DavinciUI geometry and generated PBR maps (M11.3 shared material tiles, recessed upper facade)"
        : "Original DavinciUI scalloped membrane, panelised cladding and PBR maps (M11.3)",
    rights: "Project-authored; no third-party asset or official stadium model",
  });
  console.log(file, bytes.length, "bytes", triangles, "triangles");
}
for (const slot of ["canopy", "facade"]) {
  const file = slot + "-fixture.glb",
    bytes = readFileSync(resolve(dir, file));
  assets.push({
    file,
    slot,
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    source: "Original simplified DavinciUI QA fixture",
    rights: "Project-authored; no third-party assets",
  });
}
writeFileSync(
  resolve(dir, "manifest.json"),
  JSON.stringify(
    {
      schemaVersion: 1,
      coordinateSystem: "metres, Y up, X pitch length, pitch centre origin",
      description:
        "Illustrative original assets, not surveyed Camp Nou architecture",
      assets,
    },
    null,
    2,
  ) + "\n",
);
