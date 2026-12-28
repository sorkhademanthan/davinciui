"use client";
import { useEffect, useState } from "react";
import {
  GlassPixelMosaic,
  type GlassMode,
  type GlassPixelMosaicProps,
} from "@workspace/ui/components/glass-pixel-mosaic";

const controls = [
  ["tileSize", "Tile size", 5, 56, 1, 17],
  ["grout", "Grout", 0, 5, 0.05, 0.85],
  ["bevel", "Bevel", 0, 2, 0.01, 0.82],
  ["refraction", "Refraction", 0, 1, 0.02, 0.22],
  ["bloom", "Bloom", 0, 2, 0.05, 0.7],
  ["trailLength", "Wake length", 0, 1.8, 0.05, 0.65],
  ["trailAngle", "Wake angle", -180, 180, 1, 15],
  ["grain", "Grain", 0, 1, 0.02, 0.18],
  ["cursorRadius", "Radius", 24, 240, 1, 96],
  ["force", "Force", 0, 2, 0.05, 1],
  ["prism", "Prism split", 0, 12, 0.25, 2.5],
  ["waveSpeed", "Wave speed", 0, 3, 0.1, 1],
] as const;

export default function GlassPixelDemo() {
  const [mode, setMode] = useState<GlassMode>("liquid");
  const [options, setOptions] = useState<GlassPixelMosaicProps>({
    fit: "contain",
  });
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!file) {
      setUrl("");
      return;
    }
    const src = URL.createObjectURL(file);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  const source = url || "/images/editorial-studies/saffron-turn.webp";
  return (
    <main className="relative h-svh w-full overflow-hidden bg-[#080c13] text-white">
      <GlassPixelMosaic
        {...options}
        mode={mode}
        src={source}
        mediaType={file?.type.startsWith("video/") ? "video" : "image"}
        alt={file?.name ?? "Saffron silk and teal light through beveled glass"}
      />
      <div className="absolute inset-x-0 bottom-4 mx-auto flex w-fit max-w-full items-center gap-0.5 rounded-full border border-white/20 bg-black/75 p-1 text-xs backdrop-blur-xl">
        {(["liquid", "kinetic", "pulse", "static"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            className="rounded-full px-2.5 py-2 capitalize aria-pressed:bg-white aria-pressed:text-black sm:px-4"
            onClick={() => setMode(m)}
          >
            {m}
          </button>
        ))}
        <button
          type="button"
          aria-expanded={open}
          aria-controls="glass-controls"
          className="rounded-full px-3 py-2"
          onClick={() => setOpen(!open)}
        >
          Adjust
        </button>
      </div>
      {open && (
        <aside
          id="glass-controls"
          aria-label="Glass controls"
          className="absolute bottom-18 right-3 max-h-[70svh] w-72 max-w-[92%] space-y-3 overflow-auto rounded-xl border border-white/20 bg-[#11161a]/95 p-4 text-xs"
        >
          <label className="block">
            Image or video
            <input
              className="mt-1 block w-full"
              type="file"
              accept="image/*,video/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <label className="flex justify-between">
            Fit
            <select
              className="bg-black"
              value={options.fit ?? "cover"}
              onChange={(e) =>
                setOptions({
                  ...options,
                  fit: e.target.value as "cover" | "contain",
                })
              }
            >
              <option>cover</option>
              <option>contain</option>
            </select>
          </label>
          <label className="flex justify-between">
            Glass preview
            <input
              type="checkbox"
              checked={options.livePreview ?? true}
              onChange={(e) =>
                setOptions({ ...options, livePreview: e.target.checked })
              }
            />
          </label>
          {controls.map(([key, title, min, max, step, initial]) => (
            <label
              key={key}
              className="grid grid-cols-[1fr_6rem_3ch] items-center gap-2"
            >
              {title}
              <input
                className="w-full"
                type="range"
                min={min}
                max={max}
                step={step}
                value={options[key] ?? initial}
                onChange={(e) =>
                  setOptions({ ...options, [key]: Number(e.target.value) })
                }
              />
              <output>{options[key] ?? initial}</output>
            </label>
          ))}
          <label className="flex justify-between">
            Tinted glow
            <input
              type="checkbox"
              checked={!!options.tint}
              onChange={(e) =>
                setOptions({
                  ...options,
                  tint: e.target.checked ? "#77eadd" : undefined,
                })
              }
            />
          </label>
          {options.tint && (
            <label className="flex justify-between">
              Glow color
              <input
                type="color"
                value={options.tint}
                onChange={(e) =>
                  setOptions({ ...options, tint: e.target.value })
                }
              />
            </label>
          )}
          <label className="flex justify-between">
            Background
            <input
              type="color"
              value={options.background ?? "#080c13"}
              onChange={(e) =>
                setOptions({ ...options, background: e.target.value })
              }
            />
          </label>
        </aside>
      )}
    </main>
  );
}
