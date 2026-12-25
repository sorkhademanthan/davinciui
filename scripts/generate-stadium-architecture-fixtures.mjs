// Original, deterministic GLB QA fixtures generated from DavinciUI's own
// coordinate system. They are NOT surveyed or licensed Camp Nou models.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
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
  "\nexport { ARCHITECTURE, EXTERIOR_GLASS_BANDS, roofSurface, createBandGeometry, validateArchitectureGlb, validateArchitectureModel };";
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
// GLTFExporter uses FileReader for packaging Blob chunks; Node supplies Blob.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((result) => {
      this.result = result;
      this.onloadend?.();
    });
  }
};
const outDir = resolve("apps/web/public/stadium-assets");
mkdirSync(outDir, { recursive: true });
const surface = (parent, name, geometry, properties) => {
  const mesh = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({ side: T.DoubleSide, ...properties }),
  );
  mesh.name = name;
  parent.add(mesh);
};
const roof = new T.Group();
roof.name = "Original calibrated canopy fixture";
const { membraneEnd } = g.ARCHITECTURE.roof;
surface(roof, "Tensile membrane", g.roofSurface(0, membraneEnd), {
  color: "#d7ceb8",
  roughness: 0.83,
  metalness: 0.08,
  emissive: "#bda481",
  emissiveIntensity: 0.14,
});
surface(roof, "Outer metal cladding", g.roofSurface(membraneEnd, 1), {
  color: "#72859e",
  roughness: 0.38,
  metalness: 0.58,
});
const facade = new T.Group();
facade.name = "Original calibrated facade fixture";
for (const [i, band] of g.EXTERIOR_GLASS_BANDS.entries()) {
  surface(
    facade,
    "Glazing level " + (i + 1),
    g.createBandGeometry(band.depth, band.bottom, band.top, 192, 1),
    {
      color: ["#617889", "#526883", "#435673", "#35475e"][i],
      roughness: 0.31,
      metalness: 0.38,
      emissive: "#cd9c63",
      emissiveIntensity: 0.12,
    },
  );
  const y = (band.bottom + band.top) / 2;
  surface(
    facade,
    "Floor rail " + (i + 1),
    g.createBandGeometry(band.depth + 0.12, y - 0.17, y + 0.17, 192),
    { color: "#9da5ad", roughness: 0.42, metalness: 0.64 },
  );
}
for (const [slot, model] of [
  ["canopy", roof],
  ["facade", facade],
]) {
  const triangles = g.validateArchitectureModel(model, slot);
  const bytes = await new GLTFExporter().parseAsync(model, { binary: true });
  g.validateArchitectureGlb(bytes);
  writeFileSync(resolve(outDir, slot + "-fixture.glb"), Buffer.from(bytes));
  console.log(slot, bytes.byteLength, "bytes;", triangles, "triangles");
}
