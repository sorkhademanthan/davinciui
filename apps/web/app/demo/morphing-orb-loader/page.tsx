"use client";

import { useState } from "react";
import {
  MorphingOrbLoader,
  orbPresets,
  orbShapes,
  type OrbShape,
  type OrbPreset,
} from "@workspace/ui/components/morphing-orb-loader";

export default function OrbDemo() {
  const [preset, setPreset] = useState<OrbPreset>("thermal");
  const [shape, setShape] = useState<OrbShape>("classic");
  const [scale, setScale] = useState(0.8);
  const [speed, setSpeed] = useState(1);
  const [background, setBackground] = useState("#050505");
  return (
    <main className="relative h-dvh w-full">
      <MorphingOrbLoader
        {...{ preset, shape, scale, speed, background }}
        label=""
      />
      <div className="absolute inset-x-0 bottom-3 mx-auto flex w-fit max-w-full items-center rounded-full border border-white/15 bg-zinc-950 p-1 text-xs text-white">
        <label className="grid gap-0.5 px-3 py-1 text-[10px] text-zinc-400">
          Palette
          <select
            className="cursor-pointer bg-zinc-950 text-xs capitalize text-white"
            value={preset}
            onChange={(e) => setPreset(e.target.value as OrbPreset)}
          >
            {orbPresets.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-0.5 border-l border-white/15 px-3 py-1 text-[10px] text-zinc-400">
          Shape
          <select
            className="cursor-pointer bg-zinc-950 text-xs capitalize text-white"
            value={shape}
            onChange={(e) => setShape(e.target.value as OrbShape)}
          >
            <optgroup label="Morph loops">
              <option value="classic">Classic loop</option>
              <option value="extended">All shapes loop</option>
            </optgroup>
            <optgroup label="Single shape">
              {orbShapes.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <details className="relative">
          <summary className="cursor-pointer rounded-full px-2 py-2">
            Adjust
          </summary>
          <div className="absolute right-0 bottom-full mb-3 grid w-48 gap-3 rounded-xl border border-white/15 bg-zinc-950 p-4">
            <label className="grid gap-1">
              Scale {scale.toFixed(2)}×
              <input
                type="range"
                min=".2"
                max="1.5"
                step=".05"
                value={scale}
                onChange={(e) => setScale(e.target.valueAsNumber)}
              />
            </label>
            <label className="grid gap-1">
              Speed {speed.toFixed(1)}×
              <input
                type="range"
                min="0"
                max="3"
                step=".1"
                value={speed}
                onChange={(e) => setSpeed(e.target.valueAsNumber)}
              />
            </label>
            <label className="flex items-center justify-between">
              Background
              <input
                type="color"
                value={background}
                onChange={(e) => setBackground(e.target.value)}
              />
            </label>
          </div>
        </details>
      </div>
    </main>
  );
}
