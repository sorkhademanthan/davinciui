"use client";

import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  characterizeRig,
  preflightCharacterGlb,
  type CharacterIntake,
} from "../lib/stadium-character-intake";

type View = "front" | "side" | "back" | "face";
type Review = CharacterIntake & {
  dimensions: [number, number, number];
  skinnedMeshes: number;
  rigMatches: number;
  sha: string;
};
function disposeModel(model: T.Object3D) {
  const geometries = new Set<T.BufferGeometry>();
  const materials = new Set<T.Material>();
  const textures = new Set<T.Texture>();
  const skeletons = new Set<T.Skeleton>();
  model.traverse((object) => {
    if (!(object instanceof T.Mesh)) return;
    geometries.add(object.geometry);
    if (object instanceof T.SkinnedMesh) skeletons.add(object.skeleton);
    for (const material of Array.isArray(object.material)
      ? object.material
      : [object.material]) {
      materials.add(material);
      for (const value of Object.values(material))
        if (value instanceof T.Texture) textures.add(value);
    }
  });
  for (const skeleton of skeletons) skeleton.dispose();
  for (const texture of textures) {
    texture.dispose();
    if (
      typeof ImageBitmap !== "undefined" &&
      texture.image instanceof ImageBitmap
    )
      texture.image.close();
  }
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
}
function inspectModel(model: T.Object3D, intake: CharacterIntake) {
  model.updateMatrixWorld(true);
  let skinnedMeshes = 0;
  model.traverse((object) => {
    if (!(object instanceof T.Mesh)) return;
    const positions = object.geometry.getAttribute("position");
    if (!positions || !positions.array.every(Number.isFinite))
      throw new Error("Non-finite vertex positions.");
    if (!(object instanceof T.SkinnedMesh)) return;
    skinnedMeshes++;
    const weights = object.geometry.getAttribute("skinWeight");
    const indices = object.geometry.getAttribute("skinIndex");
    if (
      !weights ||
      !indices ||
      weights.count !== positions.count ||
      indices.count !== positions.count ||
      weights.itemSize !== 4 ||
      indices.itemSize !== 4
    )
      throw new Error("Missing 4-weight skin attributes.");
    for (let i = 0; i < weights.count; i++) {
      const w = [
        weights.getX(i),
        weights.getY(i),
        weights.getZ(i),
        weights.getW(i),
      ];
      const j = [
        indices.getX(i),
        indices.getY(i),
        indices.getZ(i),
        indices.getW(i),
      ];
      if (
        w.some((x) => !Number.isFinite(x) || x < 0 || x > 1.001) ||
        Math.abs(w.reduce((a, b) => a + b, 0) - 1) > 0.025 ||
        j.some(
          (x) =>
            !Number.isInteger(x) || x < 0 || x >= object.skeleton.bones.length,
        )
      )
        throw new Error("Invalid skin weights or joint indices.");
    }
  });
  const bounds = new T.Box3().setFromObject(model, true);
  const size = bounds.getSize(new T.Vector3());
  if (
    !skinnedMeshes ||
    size.toArray().some((x) => !Number.isFinite(x) || x <= 0) ||
    size.y < 0.1 ||
    size.y > 500 ||
    size.x > size.y * 2 ||
    size.z > size.y * 2
  )
    throw new Error(
      "No valid skinned human bounds. Export a single upright character, not a scene.",
    );
  return {
    bounds,
    dimensions: size.toArray() as [number, number, number],
    skinnedMeshes,
    rigMatches: characterizeRig(intake.jointNames).filter((x) => x.joint)
      .length,
  };
}
const checks = [
  "Front and profile facial proportions, neutral expression and eyelids",
  "Shoulder, pelvis, elbow and knee alignment",
  "Hand anatomy, feet and natural resting posture",
  "Clothing fit, hair silhouette and surface transitions",
  "Neutral-pose silhouette without visible self-intersections",
] as const;
const panel = "rounded-xl border border-white/10 bg-[#17202b] p-4";
const button =
  "rounded-lg border border-white/15 px-3 py-2 text-sm font-medium transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300";

export function StadiumCharacterLab() {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{
    load: (buffer: ArrayBuffer, label: string) => Promise<void>;
    view: (v: View) => void;
    skeleton: (show: boolean) => void;
    wire: (show: boolean) => void;
  } | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [status, setStatus] = useState("Loading existing reference…");
  const [asset, setAsset] = useState("Original procedural reference");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [view, setView] = useState<View>("front");
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [showWire, setShowWire] = useState(false);
  const [license, setLicense] = useState(false);
  const [checked, setChecked] = useState<boolean[]>(checks.map(() => false));
  const [source, setSource] = useState("");

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      setError("WebGL is unavailable on this device.");
      setBusy(false);
      setStatus("Preview unavailable");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setClearColor("#1b2330");
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);
    const scene = new T.Scene();
    scene.add(new T.HemisphereLight("#e4ecff", "#7e6f60", 2.2));
    const key = new T.DirectionalLight("#fff2dc", 3);
    key.position.set(3, 5, 4);
    scene.add(key);
    const fill = new T.DirectionalLight("#b9d3ff", 1.5);
    fill.position.set(-3, 2, -3);
    scene.add(fill);
    const grid = new T.GridHelper(4, 16, "#607387", "#354658");
    scene.add(grid);
    const camera = new T.PerspectiveCamera(35, 1, 0.01, 50);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false;
    controls.minDistance = 0.2;
    controls.maxDistance = 8;
    let model: T.Object3D | undefined,
      helper: T.SkeletonHelper | undefined,
      alive = true,
      generation = 0;
    const group = new T.Group();
    scene.add(group);
    const render = () => {
      if (alive) renderer.render(scene, camera);
    };
    controls.addEventListener("change", render);
    function resize() {
      const w = container!.clientWidth,
        h = container!.clientHeight;
      if (w && h) {
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        render();
      }
    }
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    function setCamera(v: View) {
      const face = v === "face",
        y = face ? 1.62 : 0.91;
      const distance = face ? 0.72 : Math.max(3.45, 2.15 / camera.aspect);
      camera.position.set(
        v === "side" ? distance : 0,
        y,
        v === "back" ? -distance : v === "side" ? 0 : distance,
      );
      controls.target.set(0, y, 0);
      controls.update();
      render();
    }
    function clear() {
      if (helper) {
        scene.remove(helper);
        helper.dispose();
        helper = undefined;
      }
      if (model) {
        group.remove(model);
        disposeModel(model);
        model = undefined;
      }
    }
    async function load(buffer: ArrayBuffer, label: string) {
      const token = ++generation;
      setBusy(true);
      setError("");
      setStatus("Checking embedded geometry and skin weights…");
      let candidate: T.Object3D | undefined;
      try {
        const intake = preflightCharacterGlb(buffer);
        const hash = await crypto.subtle.digest("SHA-256", buffer);
        const sha = Array.from(new Uint8Array(hash), (x) =>
          x.toString(16).padStart(2, "0"),
        ).join("");
        const manager = new T.LoadingManager();
        manager.setURLModifier((url) => {
          if (!url.startsWith("blob:") && !url.startsWith("data:"))
            throw new Error("External asset requests are disabled.");
          return url;
        });
        const gltf = await new GLTFLoader(manager).parseAsync(buffer, "");
        candidate = gltf.scene;
        const report = inspectModel(candidate, intake);
        if (!alive || token !== generation) {
          disposeModel(candidate);
          return;
        }
        clear();
        model = candidate;
        candidate = undefined;
        // Normalize only the review display, never the original data or rig.
        const scale = 1.8 / report.dimensions[1];
        const center = report.bounds.getCenter(new T.Vector3());
        group.scale.setScalar(scale);
        group.position.set(
          -center.x * scale,
          -report.bounds.min.y * scale,
          -center.z * scale,
        );
        group.add(model);
        group.updateMatrixWorld(true);
        helper = new T.SkeletonHelper(model);
        helper.visible = false;
        scene.add(helper);
        setReview({ ...intake, ...report, sha });
        setAsset(label);
        setView("front");
        setShowSkeleton(false);
        setShowWire(false);
        setChecked(checks.map(() => false));
        setLicense(false);
        setSource(
          label === "Licensed home coach (CC0)"
            ? "Innerscene · CC0-1.0 · idle-standing-sam-3d-person-animated-1f9f1217"
            : "",
        );
        setStatus("Loaded for visual review");
        setCamera("front");
      } catch (e) {
        if (candidate) disposeModel(candidate);
        if (alive && token === generation) {
          setError(e instanceof Error ? e.message : "Unable to read GLB.");
          setStatus("Import rejected — previous preview retained");
        }
      } finally {
        if (alive && token === generation) setBusy(false);
      }
    }
    api.current = {
      load,
      view: setCamera,
      skeleton(show) {
        if (helper) {
          helper.visible = show;
          render();
        }
      },
      wire(show) {
        model?.traverse((object) => {
          if (object instanceof T.Mesh)
            for (const material of Array.isArray(object.material)
              ? object.material
              : [object.material])
              if (material instanceof T.MeshStandardMaterial)
                material.wireframe = show;
        });
        render();
      },
    };
    setCamera("front");
    resize();
    const abort = new AbortController();
    fetch("/stadium-assets/player-rig.glb", { signal: abort.signal })
      .then((response) => {
        if (!response.ok) throw Error("Reference unavailable");
        return response.arrayBuffer();
      })
      .then((buffer) => {
        if (alive && generation === 0)
          void load(buffer, "Original procedural reference");
      })
      .catch(() => {
        if (alive && generation === 0) {
          setBusy(false);
          setStatus("Import a local GLB to begin");
        }
      });
    return () => {
      alive = false;
      generation++;
      abort.abort();
      api.current = null;
      observer.disconnect();
      controls.dispose();
      clear();
      grid.geometry.dispose();
      (grid.material as T.Material).dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  const candidate = asset !== "Original procedural reference";
  const complete =
    license && source.trim().length > 0 && checked.every(Boolean);
  return (
    <main className="min-h-dvh bg-[#101721] px-4 py-6 text-[#edf2f6] sm:px-8">
      <div className="mx-auto max-w-[1440px]">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <a
              href="/demo/stadium-seat-explorer?experience=pitchside"
              className="text-sm text-slate-400 hover:text-white"
            >
              ← Pitchside
            </a>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              Character lab
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              H1 · Asset intake / H2 · Anatomy review
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              className={button}
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const response = await fetch(
                    "/stadium-assets/coach-human.glb",
                  );
                  if (!response.ok)
                    throw new Error("Licensed coach asset unavailable.");
                  await api.current?.load(
                    await response.arrayBuffer(),
                    "Licensed home coach (CC0)",
                  );
                } catch (error) {
                  setError(
                    error instanceof Error
                      ? error.message
                      : "Could not load coach.",
                  );
                  setBusy(false);
                }
              }}
            >
              Inspect licensed coach
            </button>
            <label
              className={
                button +
                " cursor-pointer bg-[#dce9f4] text-[#0e1722] hover:bg-white"
              }
              aria-disabled={busy}
            >
              Import local GLB
              <input
                type="file"
                accept=".glb,model/gltf-binary"
                className="sr-only"
                disabled={busy}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  e.target.value = "";
                  if (file.size > 32 * 1024 * 1024) {
                    setError("File exceeds the 32 MiB review limit.");
                    return;
                  }
                  try {
                    await api.current?.load(
                      await file.arrayBuffer(),
                      file.name,
                    );
                  } catch {
                    setError("Could not read this file.");
                  }
                }}
              />
            </label>
          </div>
        </header>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(320px,1fr)]">
          <section className="overflow-hidden rounded-xl border border-white/10 bg-[#1b2330]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
              <div>
                <div className="text-sm font-semibold">{asset}</div>
                <div role="status" className="mt-1 text-xs text-slate-400">
                  {status}
                </div>
              </div>
              <span className="rounded-full border border-white/10 px-2.5 py-1 text-xs text-slate-300">
                {candidate ? "Local candidate" : "Existing reference"}
              </span>
            </div>
            <div
              ref={host}
              className="h-[59vh] min-h-[360px] w-full touch-none overflow-hidden"
              aria-label="Interactive human model preview"
            />
            <div className="flex flex-wrap items-center gap-2 border-t border-white/10 p-3">
              {(["front", "side", "back", "face"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  className={button + (v === view ? " bg-white/15" : "")}
                  disabled={!review}
                  onClick={() => {
                    setView(v);
                    api.current?.view(v);
                  }}
                >
                  {v[0]!.toUpperCase() + v.slice(1)}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={showSkeleton}
                className={button + (showSkeleton ? " bg-white/15" : "")}
                disabled={!review}
                onClick={() => {
                  setShowSkeleton(!showSkeleton);
                  api.current?.skeleton(!showSkeleton);
                }}
              >
                Skeleton
              </button>
              <button
                type="button"
                aria-pressed={showWire}
                className={button + (showWire ? " bg-white/15" : "")}
                disabled={!review}
                onClick={() => {
                  setShowWire(!showWire);
                  api.current?.wire(!showWire);
                }}
              >
                Wireframe
              </button>
            </div>
            {error && (
              <p
                role="alert"
                className="border-t border-red-300/20 bg-red-950/40 px-4 py-3 text-sm text-red-200"
              >
                {error}
              </p>
            )}
          </section>
          <aside className="flex flex-col gap-4">
            <section className={panel}>
              <h2 className="mb-3 text-base font-semibold">
                Model diagnostics
              </h2>
              {review ? (
                <>
                  <dl className="grid grid-cols-2 gap-3 text-sm">
                    {[
                      ["Triangles", review.triangles.toLocaleString()],
                      ["Skeletal joints", String(review.joints)],
                      [
                        "Size",
                        (review.bytes / 1024 / 1024).toFixed(2) + " MiB",
                      ],
                      ["Embedded textures", String(review.textures)],
                      ["Source height", review.dimensions[1].toFixed(3) + " m"],
                      ["Rig name matches", review.rigMatches + "/15"],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-lg bg-black/15 p-3">
                        <dt className="text-xs text-slate-400">{label}</dt>
                        <dd className="mt-1 font-mono text-lg">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-3 text-xs text-slate-400">
                    Preview normalized to 1.80 m. Name matches are only a
                    mapping hint, not a retargeting or anatomy guarantee.
                  </p>
                  <details className="mt-3 text-xs text-slate-400">
                    <summary className="cursor-pointer text-slate-300">
                      Source SHA-256 and joint mapping
                    </summary>
                    <p className="my-2 break-all font-mono">{review.sha}</p>
                    <ul className="space-y-1">
                      {characterizeRig(review.jointNames).map((row) => (
                        <li key={row.role}>
                          {row.role}:{" "}
                          {row.joint ??
                            (row.ambiguous ? "Ambiguous" : "Unmapped")}
                        </li>
                      ))}
                    </ul>
                  </details>
                </>
              ) : (
                <p className="text-sm text-slate-400">No model loaded.</p>
              )}
            </section>
            <section className={panel}>
              <h2 className="text-base font-semibold">H1 · Provenance</h2>
              <p className="my-2 text-sm text-slate-400">
                Local files remain in this browser. No external asset requests
                or publication.
              </p>
              <label
                className="block text-xs text-slate-400"
                htmlFor="character-source"
              >
                Source and license evidence
              </label>
              <input
                id="character-source"
                className="mt-1 w-full rounded-md border border-white/15 bg-[#101721] px-3 py-2 text-sm"
                placeholder="Source URL · license identifier"
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
              <label className="mt-3 flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={license}
                  onChange={(e) => setLicense(e.target.checked)}
                />
                I verified this asset permits public redistribution and
                derivative use.
              </label>
            </section>
            <section className={panel}>
              <h2 className="mb-3 text-base font-semibold">
                H2 · Anatomical review
              </h2>
              <div className="space-y-2.5">
                {checks.map((label, i) => (
                  <label
                    key={label}
                    className="flex items-start gap-2 text-sm text-slate-300"
                  >
                    <input
                      type="checkbox"
                      disabled={!review}
                      checked={checked[i]}
                      className="mt-1"
                      onChange={(e) =>
                        setChecked((prev) =>
                          prev.map((v, k) => (k === i ? e.target.checked : v)),
                        )
                      }
                    />
                    {label}
                  </label>
                ))}
              </div>
              <div className="mt-4 border-t border-white/10 pt-3 text-sm text-slate-300">
                {candidate && complete
                  ? "Review checklist complete — still requires optimization and rig retargeting."
                  : candidate
                    ? "Candidate pending visual and license review."
                    : "Reference only — import a licensed digital human to begin."}
              </div>
            </section>
          </aside>
        </div>
        <p className="mt-4 text-xs text-slate-400">
          Development-only asset intake. The licensed pilot is available in
          pitchside; local candidate imports do not alter the stadium.
        </p>
      </div>
    </main>
  );
}
