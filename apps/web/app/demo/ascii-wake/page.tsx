"use client";
import { useEffect, useState } from "react";
import {
  AsciiWake,
  asciiWakeDefaultCharacters,
  wakeShapes,
  type WakeShape,
} from "@workspace/ui/components/ascii-wake";

export default function WakeDemo() {
  const [shape, setShape] = useState<WakeShape>("butterfly");
  const [mask, setMask] = useState("");
  const [invert, setInvert] = useState(false);
  const [color, setColor] = useState("#fafafa");
  const [characters, setCharacters] = useState<string>(
    asciiWakeDefaultCharacters,
  );
  const [font, setFont] = useState("monospace");
  const [width, setWidth] = useState(42);
  const [fade, setFade] = useState(850);
  const [tilt, setTilt] = useState(28);
  useEffect(
    () => () => {
      if (mask) URL.revokeObjectURL(mask);
    },
    [mask],
  );
  return (
    <main className="relative grid h-dvh w-full place-items-center overflow-hidden bg-[#050505] text-zinc-100">
      <div style={{ width: "min(100%, 672px)", height: "min(76dvh, 449px)" }}>
        <AsciiWake
          {...{ shape, invert, color, characters, tilt }}
          maskSrc={mask || undefined}
          fontFamily={font}
          trailWidth={width}
          fadeDuration={fade}
        />
      </div>
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-white/15 bg-zinc-950 px-3 py-2 text-xs">
        <label className="flex items-center gap-2 text-zinc-400">
          Shape
          <select
            value={mask ? "image" : shape}
            onChange={(e) => {
              setMask("");
              setShape(e.target.value as WakeShape);
            }}
            className="bg-zinc-950 capitalize text-white"
          >
            {mask && <option value="image">Image</option>}
            {wakeShapes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <details className="border-l border-white/15 pl-3">
          <summary className="cursor-pointer">Customize</summary>
          <div className="absolute bottom-full left-1/2 mb-2 grid max-h-[72dvh] w-[min(18rem,92vw)] -translate-x-1/2 gap-3 overflow-auto rounded-xl border border-white/15 bg-zinc-950 p-4">
            <label className="grid gap-1">
              Image or SVG mask
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setMask(URL.createObjectURL(file));
                  e.target.value = "";
                }}
              />
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={invert}
                onChange={(e) => setInvert(e.target.checked)}
              />
              Invert mask
            </label>
            <label className="flex items-center justify-between">
              Ink
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
            </label>
            <label className="grid gap-1">
              Characters
              <input
                className="rounded border border-white/20 p-1.5"
                value={characters}
                onChange={(e) => setCharacters(e.target.value)}
              />
            </label>
            <label className="grid gap-1">
              Font family
              <input
                className="rounded border border-white/20 p-1.5"
                value={font}
                onChange={(e) => setFont(e.target.value)}
              />
            </label>
            <label className="grid gap-1">
              Trail radius · {width}px
              <input
                type="range"
                min="10"
                max="120"
                value={width}
                onChange={(e) => setWidth(e.target.valueAsNumber)}
              />
            </label>
            <label className="grid gap-1">
              Fade · {fade}ms
              <input
                type="range"
                min="100"
                max="2200"
                step="50"
                value={fade}
                onChange={(e) => setFade(e.target.valueAsNumber)}
              />
            </label>
            <label className="grid gap-1">
              Tilt · {tilt}°
              <input
                type="range"
                min="0"
                max="70"
                value={tilt}
                onChange={(e) => setTilt(e.target.valueAsNumber)}
              />
            </label>
          </div>
        </details>
      </div>
    </main>
  );
}
