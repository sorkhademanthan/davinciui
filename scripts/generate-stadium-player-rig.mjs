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
      "\nexport { footballRigBindPose, playerProfile, validateArchitectureGlb, validateFootballRig, createHumanHeadGeometry, createHumanFaceGeometry, createHumanHairGeometry, createHumanEarGeometry, sculptClothing };",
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
    uv = geo.getAttribute("uv"),
    vertexColor = geo.getAttribute("color");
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
    colors.push(
      tint.r * (vertexColor?.getX(i) ?? 1),
      tint.g * (vertexColor?.getY(i) ?? 1),
      tint.b * (vertexColor?.getZ(i) ?? 1),
    );
  }
  parts.get(role).push({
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
  if (role === "Jersey" || role === "Shorts" || role === "Socks")
    g.sculptClothing(geo, role === "Shorts" ? 0.045 : 0.024, 3);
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
// Anatomical chest, waist, shoulder and collar with subtle modeled folds.
add(
  "Jersey",
  g.sculptClothing(
    g.playerProfile(
      [
        [0.925, 0.125, 0.092],
        [0.947, 0.154, 0.101],
        [0.974, 0.159, 0.104],
        [1.004, 0.149, 0.103],
        [1.05, 0.142, 0.105],
        [1.095, 0.141, 0.107],
        [1.135, 0.149, 0.109],
        [1.175, 0.154, 0.115],
        [1.215, 0.17, 0.12],
        [1.255, 0.179, 0.125],
        [1.295, 0.184, 0.12],
        [1.335, 0.193, 0.117],
        [1.37, 0.2, 0.111],
        [1.4, 0.205, 0.104],
        [1.429, 0.189, 0.096],
        [1.455, 0.145, 0.08],
        [1.473, 0.076, 0.061],
        [1.48, 0.066, 0.054],
      ],
      32,
    ),
    0.035,
    3,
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
// A continuous trapezius-to-neck transition weighted between head and torso.
add(
  "Skin",
  g.playerProfile(
    [
      [1.435, 0.075, 0.061, -0.003],
      [1.468, 0.056, 0.053, -0.006],
      [1.499, 0.049, 0.05, -0.008],
      [1.523, 0.048, 0.049, -0.008],
      [1.551, 0.048, 0.052, -0.009],
      [1.576, 0.051, 0.055, -0.005],
      [1.599, 0.052, 0.05, 0.002],
    ],
    24,
  ),
  "Head",
  (v) => {
    const h = smooth((v.y - 1.455) / 0.075);
    return [
      ["Torso", 1 - h],
      ["Head", h],
    ];
  },
);
add("Skin", g.createHumanHeadGeometry(60, 48), "Head");
for (const side of [-1, 1]) {
  add("Skin", g.createHumanEarGeometry(side, 18, 5), "Head");
}
add("Face", g.createHumanFaceGeometry(22), "Head");
add("Hair", g.createHumanHairGeometry(0, 36, 19), "Head");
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
  const knee = bind[shin];
  add("Skin", sphere(knee.x, knee.y, knee.z, 0.052, 0.059, 0.055, 14), shin);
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
    sphere(ankle.x, ankle.y - 0.067, ankle.z + 0.055, 0.049, 0.01, 0.122, 20),
    foot,
    undefined,
    "#5b6062",
  );
  for (const x of [-0.026, 0.026])
    for (const z of [-0.035, 0.035, 0.105, 0.143]) {
      add(
        "Face",
        new T.CylinderGeometry(0.008, 0.006, 0.01, 7).translate(
          ankle.x + x,
          ankle.y - 0.075,
          ankle.z + z,
        ),
        foot,
        undefined,
        "#b2b7b7",
      );
    }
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
  const shoulder = bind[upper];
  // One continuous sleeve from the clavicle to the cuff. The top rings
  // tuck under the jersey and gradually transfer rotation to the upper arm.
  const axis = bind[fore].clone().sub(shoulder).normalize();
  const sleeve = g.playerProfile([
    [-0.158,0.059,0.057],[-0.151,0.061,0.059],[-0.146,0.062,0.060],
    [-0.105,0.068,0.067],[-0.065,0.073,0.072],[-0.038,0.075,0.074],
    [-0.013,0.072,0.073],[0.009,0.066,0.069],[0.027,0.057,0.061],
    [0.043,0.045,0.05],[0.054,0.031,0.039],[0.061,0.014,0.021],
    [0.063,0.002,0.003],
  ],24);
  const sleevePositions=sleeve.getAttribute("position");
  const side=suffix==="L"?-1:1;
  for(let i=0;i<sleevePositions.count;i++){
    const h=sleevePositions.getY(i);
    const blend=smooth((h+.035)/.098);
    sleevePositions.setX(i,sleevePositions.getX(i)-side*.042*blend);
    sleevePositions.setY(i,h+blend*.008);
  }
  sleeve.computeVertexNormals();
  sleeve.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,-1,0),axis))
    .translate(shoulder.x,shoulder.y,shoulder.z);
  add("Jersey",sleeve,upper,(v)=>{
    const along=v.clone().sub(shoulder).dot(axis);
    const w=smooth((along+.068)/.137);
    return [["Torso",1-w],[upper,w]];
  });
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
  const elbow = bind[fore];
  add(
    "Skin",
    sphere(elbow.x, elbow.y, elbow.z, 0.043, 0.043, 0.044, 14),
    fore,
    () => [
      [upper, 0.34],
      [fore, 0.66],
    ],
  );
  const wrist = bind[hand],
    direction = wrist.clone().sub(bind[fore]).normalize();
  const q = new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), direction);
  const place = (geo) => geo.applyQuaternion(q).translate(...wrist.toArray());
  add("Skin", place(sphere(0, 0.032, 0, 0.029, 0.04, 0.019, 14)), hand);
  // Four relaxed fingers, each slightly different length, plus an opposed thumb.
  for (let finger = 0; finger < 4; finger++) {
    const x = (finger - 1.5) * 0.012;
    const length = [0.036, 0.044, 0.041, 0.031][finger];
    add(
      "Skin",
      place(
        new T.CapsuleGeometry(0.0065, length - 0.013, 3, 7)
          .rotateX(0.16 + finger * 0.055)
          .translate(x, 0.061 + length * 0.25, 0.004),
      ),
      hand,
    );
  }
  add(
    "Skin",
    place(
      new T.CapsuleGeometry(0.009, 0.024, 3, 8)
        .rotateZ(suffix === "L" ? -0.62 : 0.62)
        .translate(suffix === "L" ? -0.027 : 0.027, 0.035, 0.009),
    ),
    hand,
  );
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
model.name = "Original Davinci football human v4";
model.userData.stadiumCharacterRevision = "h31-human-v4";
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
      revision: "h31-human-v4",
      source:
        "Original sculpted DavinciUI fictional athletic adult, detailed face, fitted clothing, anatomically shaped feet/hands and weights; no athlete likeness or third-party asset",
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
