// Original, generic adult football character. No athlete likeness, commercial
// kit or outside asset. The single skin uses the runtime's flat 15-joint rig.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
const path = resolve("packages/ui/src/components/stadium-seat-explorer.tsx");
const require = createRequire(path),
  T = require("three");
const { GLTFExporter } = await import(
  pathToFileURL(require.resolve("three/addons/exporters/GLTFExporter.js")).href
);
const loaded = { exports: {} };
new Function(
  "require",
  "module",
  "exports",
  ts.transpileModule(
    readFileSync(path, "utf8") +
      "\nexport { footballRigBindPose, playerProfile, validateArchitectureGlb, validateFootballRig };",
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    },
  ).outputText,
)(require, loaded, loaded.exports);
const g = loaded.exports,
  bind = g.footballRigBindPose(),
  names = Object.keys(bind);
const roles = ["Skin", "Jersey", "Shorts", "Socks", "Boots", "Hair", "Face"];
const parts = new Map(roles.map((role) => [role, []]));
const idx = (name) => names.indexOf(name);
const vec = (x, y, z) => new T.Vector3(x, y, z);
const sphere = (x, y, z, rx, ry, rz, steps = 18) =>
  new T.SphereGeometry(1, steps, 12).scale(rx, ry, rz).translate(x, y, z);
function add(role, geo, bone, weightFn, color = "#ffffff") {
  const p = geo.getAttribute("position"),
    normal = geo.getAttribute("normal"),
    uv = geo.getAttribute("uv");
  const weights = [],
    joints = [],
    colors = [];
  const tint = new T.Color(color);
  for (let i = 0; i < p.count; i++) {
    const influences = weightFn
      ? weightFn(vec(p.getX(i), p.getY(i), p.getZ(i)))
      : [[bone, 1]];
    while (influences.length < 4) influences.push([bone, 0]);
    for (const [name, weight] of influences) {
      joints.push(idx(name));
      weights.push(weight);
    }
    colors.push(tint.r, tint.g, tint.b);
  }
  parts
    .get(role)
    .push({
      p: Array.from(p.array),
      n: Array.from(normal.array),
      uv: uv ? Array.from(uv.array) : Array(p.count * 2).fill(0),
      joints,
      weights,
      colors,
      index: geo.index
        ? Array.from(geo.index.array)
        : Array.from({ length: p.count }, (_, i) => i),
    });
  geo.dispose();
}
const smooth = (t) => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};
function tube(role, from, to, profile, start, end, previous, next, offset = 0) {
  const a = bind[from],
    b = bind[to],
    axis = b.clone().sub(a),
    length = axis.length(),
    dir = axis.normalize();
  const geo = g.playerProfile(
    profile.map(([u, w, d]) => [length * (start + (end - start) * u), w, d]),
    18,
  );
  const rotation = new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), dir);
  geo.applyQuaternion(rotation).translate(a.x, a.y, a.z + offset);
  add(role, geo, from, (v) => {
    const t = v.clone().sub(a).dot(dir) / length;
    const prior = previous?.length ? 0.5 * (1 - smooth((t + 0.05) / 0.22)) : 0;
    const after = next?.length ? 0.5 * smooth((t - 0.78) / 0.25) : 0;
    return [
      [from, 1 - prior - after],
      [previous || from, prior],
      [next || from, after],
    ];
  });
}
// Torso profile and generic jersey using the existing woven UV texture.
add(
  "Jersey",
  g.playerProfile(
    [
      [0.93, 0.12, 0.09],
      [0.97, 0.156, 0.099],
      [1.04, 0.145, 0.105],
      [1.12, 0.14, 0.11],
      [1.22, 0.155, 0.116],
      [1.33, 0.185, 0.117],
      [1.41, 0.205, 0.105],
      [1.45, 0.17, 0.09],
      [1.475, 0.075, 0.065],
      [1.48, 0.066, 0.058],
    ],
    32,
  ),
  "Torso",
  (v) => {
    const pelvis = 0.45 * (1 - smooth((v.y - 0.93) / 0.14));
    return [
      ["Torso", 1 - pelvis],
      ["Pelvis", pelvis],
    ];
  },
);
add(
  "Shorts",
  g.playerProfile(
    [
      [0.8, 0.09, 0.07],
      [0.87, 0.15, 0.105],
      [0.95, 0.16, 0.107],
      [1.0, 0.143, 0.1],
      [1.006, 0.01, 0.006],
    ],
    24,
  ),
  "Pelvis",
);
add(
  "Skin",
  g.playerProfile(
    [
      [1.43, 0.049, 0.045],
      [1.5, 0.053, 0.05],
      [1.55, 0.052, 0.047],
    ],
    20,
  ),
  "Head",
);
add(
  "Skin",
  g.playerProfile(
    [
      [1.524, 0.019, 0.025, 0.023],
      [1.548, 0.046, 0.051, 0.022],
      [1.577, 0.065, 0.067, 0.014],
      [1.605, 0.079, 0.072, 0.011],
      [1.634, 0.084, 0.075, 0],
      [1.662, 0.086, 0.075, -0.004],
      [1.705, 0.085, 0.077, -0.006],
      [1.75, 0.065, 0.065, -0.008],
      [1.782, 0.002, 0.002, -0.006],
    ],
    32,
  ),
  "Head",
);
for (const side of [-1, 1]) {
  add("Skin", sphere(side * 0.084, 1.633, -0.001, 0.022, 0.031, 0.017), "Head");
  add(
    "Face",
    sphere(side * 0.034, 1.654, 0.07, 0.013, 0.005, 0.004, 12),
    "Head",
    undefined,
    "#e3ded2",
  );
  add(
    "Face",
    sphere(side * 0.034, 1.654, 0.074, 0.006, 0.005, 0.003, 10),
    "Head",
    undefined,
    "#322a26",
  );
  add(
    "Face",
    sphere(side * 0.034, 1.671, 0.071, 0.014, 0.003, 0.003, 10),
    "Head",
    undefined,
    "#352b29",
  );
}
add("Skin", sphere(0, 1.624, 0.076, 0.019, 0.027, 0.022), "Head");
add(
  "Face",
  sphere(0, 1.585, 0.082, 0.018, 0.004, 0.003, 12),
  "Head",
  undefined,
  "#65453e",
);
const hair = new T.SphereGeometry(
  0.093,
  32,
  18,
  0,
  Math.PI * 2,
  0,
  Math.PI * 0.68,
).scale(0.96, 0.94, 0.94);
const hp = hair.getAttribute("position");
for (let i = 0; i < hp.count; i++) {
  const x = hp.getX(i),
    y = hp.getY(i),
    z = hp.getZ(i);
  const d = 1 + Math.sin(147 * x + 91 * z) * Math.cos(123 * z - 54 * y) * 0.033;
  hp.setXYZ(i, x * d, y * d, z * d);
}
hair.computeVertexNormals();
hair.translate(0, 1.705, -0.009);
add("Hair", hair, "Head");
for (const suffix of ["L", "R"]) {
  const thigh = "Thigh" + suffix,
    shin = "Shin" + suffix,
    foot = "Foot" + suffix,
    upper = "UpperArm" + suffix,
    fore = "Forearm" + suffix,
    hand = "Hand" + suffix;
  tube(
    "Shorts",
    thigh,
    shin,
    [
      [0, 0.086, 0.078],
      [0.2, 0.094, 0.084],
      [0.75, 0.085, 0.075],
      [1, 0.078, 0.069],
    ],
    -0.06,
    0.56,
    "Pelvis",
    shin,
  );
  tube(
    "Skin",
    thigh,
    shin,
    [
      [0, 0.073, 0.067],
      [0.45, 0.068, 0.064],
      [0.9, 0.058, 0.056],
      [1, 0.052, 0.052],
    ],
    0.48,
    1.1,
    "Pelvis",
    shin,
  );
  tube(
    "Skin",
    shin,
    foot,
    [
      [0, 0.054, 0.054],
      [0.7, 0.06, 0.058],
      [1, 0.056, 0.055],
    ],
    -0.1,
    0.22,
    thigh,
    foot,
  );
  tube(
    "Socks",
    shin,
    foot,
    [
      [0, 0.058, 0.058],
      [0.18, 0.061, 0.065],
      [0.5, 0.046, 0.052],
      [0.95, 0.036, 0.039],
      [1, 0.036, 0.038],
    ],
    0.13,
    1.04,
    thigh,
    foot,
  );
  const ankle = bind[foot];
  add(
    "Boots",
    g
      .playerProfile(
        [
          [0.018, 0.046, 0.12, 0.06],
          [0.035, 0.049, 0.126, 0.055],
          [0.055, 0.049, 0.12, 0.055],
          [0.082, 0.042, 0.102, 0.035],
          [0.11, 0.036, 0.057, 0.0],
          [0.125, 0.035, 0.042, -0.01],
        ],
        24,
      )
      .translate(ankle.x, ankle.y - 0.081, ankle.z),
    foot,
  );
  add(
    "Face",
    new T.BoxGeometry(0.096, 0.013, 0.245).translate(
      ankle.x,
      ankle.y - 0.067,
      ankle.z + 0.055,
    ),
    foot,
    undefined,
    "#ddd9cf",
  );
  for (let i = 0; i < 4; i++)
    add(
      "Face",
      new T.BoxGeometry(0.057, 0.005, 0.009).translate(
        ankle.x,
        ankle.y + 0.008 - i * 0.007,
        ankle.z + 0.046 + i * 0.016,
      ),
      foot,
      undefined,
      "#e0e1dd",
    );
  tube(
    "Jersey",
    upper,
    fore,
    [
      [0, 0.066, 0.065],
      [0.25, 0.073, 0.069],
      [1, 0.06, 0.057],
    ],
    -0.12,
    0.62,
    "Torso",
    fore,
  );
  tube(
    "Skin",
    upper,
    fore,
    [
      [0, 0.056, 0.055],
      [0.55, 0.052, 0.052],
      [1, 0.043, 0.043],
    ],
    0.52,
    1.1,
    "Torso",
    fore,
  );
  tube(
    "Skin",
    fore,
    hand,
    [
      [0, 0.043, 0.044],
      [0.25, 0.047, 0.044],
      [0.6, 0.038, 0.039],
      [1, 0.028, 0.027],
    ],
    -0.1,
    1.04,
    upper,
    hand,
  );
  const wrist = bind[hand],
    direction = wrist.clone().sub(bind[fore]).normalize();
  const palm = sphere(0, 0, 0, 0.031, 0.057, 0.024, 16)
    .applyQuaternion(
      new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), direction),
    )
    .translate(...wrist.clone().addScaledVector(direction, 0.036).toArray());
  add("Skin", palm, hand);
}
const p = [],
  n = [],
  uv = [],
  colors = [],
  joints = [],
  weights = [],
  indices = [];
const geometry = new T.BufferGeometry();
for (const [role, items] of parts) {
  const start = indices.length;
  for (const item of items) {
    const offset = p.length / 3;
    p.push(...item.p);
    n.push(...item.n);
    uv.push(...item.uv);
    colors.push(...item.colors);
    joints.push(...item.joints);
    weights.push(...item.weights);
    indices.push(...item.index.map((i) => i + offset));
  }
  geometry.addGroup(start, indices.length - start, roles.indexOf(role));
}
geometry.setAttribute("position", new T.Float32BufferAttribute(p, 3));
geometry.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
geometry.setAttribute("skinIndex", new T.Uint16BufferAttribute(joints, 4));
geometry.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
geometry.setIndex(indices);
const materials = roles.map((name) => {
  const m = new T.MeshStandardMaterial({
    color: "#ffffff",
    roughness: name === "Skin" ? 0.74 : name === "Boots" ? 0.47 : 0.86,
    vertexColors: true,
  });
  m.name = name;
  return m;
});
const model = new T.Group();
model.name = "Original Davinci football rig v1";
const bones = names.map((name) => {
  const bone = new T.Bone();
  bone.name = name;
  bone.position.copy(bind[name]);
  model.add(bone);
  return bone;
});
const mesh = new T.SkinnedMesh(geometry, materials);
mesh.name = "Athletic adult character";
model.add(mesh);
model.updateMatrixWorld(true);
mesh.bind(new T.Skeleton(bones));
mesh.normalizeSkinWeights();
const triangles = g.validateFootballRig(model);
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((result) => {
      this.result = result;
      this.onloadend?.();
    });
  }
};
const data = await new GLTFExporter().parseAsync(model, { binary: true });
g.validateArchitectureGlb(data, true);
const dir = resolve("apps/web/public/stadium-assets"),
  file = "player-rig.glb",
  bytes = Buffer.from(data);
if (bytes.length > 1500000) throw Error("Public file limit exceeded.");
writeFileSync(resolve(dir, file), bytes);
writeFileSync(
  resolve(dir, "player-manifest.json"),
  JSON.stringify(
    {
      schemaVersion: 1,
      rig: "davinci-football-v1",
      file,
      bytes: bytes.length,
      triangles,
      joints: names,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      source:
        "Original DavinciUI character geometry and weights; no athlete likeness or third-party asset",
    },
    null,
    2,
  ) + "\n",
);
console.log(
  file,
  bytes.length,
  "bytes",
  triangles,
  "triangles",
  names.length,
  "joints",
);
