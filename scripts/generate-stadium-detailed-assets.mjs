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
  "\nexport { ARCHITECTURE, EXTERIOR_GLASS_BANDS, roofSurface, createBandGeometry, createSolarGeometry, bowlPoint, joinSpectatorParts, validateArchitectureGlb, validateArchitectureModel };";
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
const noise = (x, y) =>
  (((Math.imul(x + 11, 374761393) ^ Math.imul(y + 19, 668265263)) >>> 9) & 63) /
    63 -
  0.5;
const weave = (x, y) => Math.sin((x * tau) / 8) * Math.cos((y * tau) / 8);
const seam = (x, y) => Math.min(x, S - 1 - x, y, S - 1 - y) < 2;
const glassFrame = (x, y) =>
  x < 4 || x >= S - 4 || y < 4 || y >= S - 4 || Math.abs(y - 70) <= 1;
const maps = {
  Membrane: {
    baseColorTexture: png((x, y) => {
      const n = noise(x, y) * 9 + weave(x, y) * 5 - (seam(x, y) ? 24 : 0);
      return [220 + n, 213 + n, 196 + n];
    }),
    normalTexture: png((x, y) => [
      128 + Math.sin((x * tau) / 8) * 7,
      128 + Math.sin((y * tau) / 8) * 7,
      254,
    ]),
    metallicRoughnessTexture: png((x, y) => [255, 215 + weave(x, y) * 9, 8]),
  },
  Cladding: {
    baseColorTexture: png((x, y) => {
      const n =
        noise(x, y) * 7 + Math.sin((x * tau) / 8) * 6 - (seam(x, y) ? 24 : 0);
      return [140 + n, 151 + n, 165 + n];
    }),
    normalTexture: png((x, y) => [
      128 + Math.sin((x * tau) / 16) * 12,
      128,
      253,
    ]),
    metallicRoughnessTexture: png((x, y) => [
      255,
      111 + Math.sin((x * tau) / 16) * 7,
      160,
    ]),
  },
  Glazing: {
    baseColorTexture: png((x, y) => {
      if (glassFrame(x, y)) return [94, 101, 108];
      const p = 16 * Math.sin((y * tau) / S) + noise(x, y) * 5;
      return [67 + p, 89 + p, 109 + p];
    }),
    metallicRoughnessTexture: png((x, y) =>
      glassFrame(x, y) ? [255, 130, 166] : [255, 58, 115],
    ),
    emissiveTexture: png((x, y) => {
      if (glassFrame(x, y)) return [0, 0, 0];
      const level = y > 72 && x > 13 && x < 114 ? 1 : 0.17;
      return [106 * level, 78 * level, 48 * level];
    }),
  },
  Solar: {
    baseColorTexture: png((x, y) => {
      const cell = x % 16 < 1 || y % 16 < 1;
      return cell ? [113, 127, 141] : [25 + noise(x, y) * 5, 43, 67];
    }),
    metallicRoughnessTexture: png(() => [255, 85, 100]),
  },
};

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
  for (const material of json.materials) {
    const textures = maps[material.name];
    if (!textures) continue;
    for (const [slot, data] of Object.entries(textures)) {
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
      const index = json.textures.length;
      json.textures.push({ sampler: 0, source: image });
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
  const object = new T.Mesh(geo, mat);
  object.name = name;
  parent.add(object);
}
const roof = new T.Group();
roof.name = "DavinciUI original detailed canopy";
const edge = g.ARCHITECTURE.roof.membraneEnd;
mesh(
  roof,
  "Membrane",
  g.roofSurface(0, edge),
  "#e7dfcb",
  { emissive: "#ad9b82", emissiveIntensity: 0.14 },
  [92, 5],
);
mesh(
  roof,
  "Cladding",
  g.roofSurface(edge, 1),
  "#8897ac",
  { emissive: "#000000" },
  [92, 7],
);
mesh(
  roof,
  "Membrane",
  g.roofSurface(0, 1, -0.065),
  "#e0d7c4",
  { emissive: "#a6937a", emissiveIntensity: 0.2 },
  [92, 10],
);
mesh(roof, "Solar", g.createSolarGeometry(), "#283c58", {}, [1, 1]);
const facade = new T.Group();
facade.name = "DavinciUI original detailed facade";
const posts = [];
for (const [i, band] of g.EXTERIOR_GLASS_BANDS.entries()) {
  mesh(
    facade,
    "Glazing",
    g.createBandGeometry(band.depth, band.bottom, band.top, 192),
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
      g.createBandGeometry(band.depth + 0.16, y - 0.08, y + 0.08, 192),
      "#a3a7aa",
      { metalness: 0.55, roughness: 0.4 },
    );
  for (let bay = 0; bay < 144; bay++) {
    const theta = (bay / 144) * tau;
    const p = g.bowlPoint(
      theta,
      band.depth + 0.16,
      (band.bottom + band.top) / 2,
    );
    const h = band.top - band.bottom;
    const post = new T.BoxGeometry(0.1, h, 0.16)
      .rotateY(theta)
      .translate(p.x, p.y, p.z);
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
    source: "Original DavinciUI geometry and generated PBR maps",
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
