"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverTitle,
  PopoverClose,
} from "@workspace/ui/components/popover";
import {
  Check,
  ChevronDown,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  MorphingOrbLoader,
  orbPresets,
  orbShapes,
  type OrbShape,
  type OrbPreset,
} from "@workspace/ui/components/morphing-orb-loader";

const swatches: Record<OrbPreset, string> = {
  thermal: "#4a42ff, #ff522a",
  aurora: "#6334d8, #28e4a3",
  ember: "#aa1745, #ff951e",
  glacier: "#1953c1, #50e3ff",
  orchid: "#7830dc, #ff56ab",
  solar: "#e14315, #ffd64a",
};

const presetLabels: Record<OrbPreset, string> = {
  thermal: "Thermal",
  aurora: "Aurora",
  ember: "Ember",
  glacier: "Glacier",
  orchid: "Orchid",
  solar: "Solar",
};

const defaults = { scale: 0.8, speed: 1 };

const focus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
const microLabel = "text-[11px] font-medium leading-none text-muted-foreground";
const valueText = "text-[13px] font-medium leading-none text-foreground";

function shapeLabel(shape: OrbShape) {
  if (shape === "classic") return "Classic loop";
  if (shape === "extended") return "All shapes loop";
  return shape[0]!.toUpperCase() + shape.slice(1);
}

export default function OrbDemo() {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [preset, setPreset] = useState<OrbPreset>("thermal");
  const [shape, setShape] = useState<OrbShape>("classic");
  const [scale, setScale] = useState(defaults.scale);
  const [speed, setSpeed] = useState(defaults.speed);
  const [background, setBackground] = useState<string | null>(null);

  const isLight = mounted && resolvedTheme === "light";
  const themeBackground = isLight ? "#ffffff" : "#050505";
  const effectiveBackground = background ?? themeBackground;

  const lastSpeed = useRef(defaults.speed > 0 ? defaults.speed : 1);
  useEffect(() => {
    if (speed > 0) lastSpeed.current = speed;
  }, [speed]);

  const paused = speed === 0;
  const adjusted =
    scale !== defaults.scale ||
    speed !== defaults.speed ||
    background !== null;

  const togglePause = () => {
    setSpeed(paused ? lastSpeed.current || 1 : 0);
  };

  return (
    <main className="relative h-dvh w-full">
      <MorphingOrbLoader
        {...{ preset, shape, scale, speed }}
        background={background ?? undefined}
        label=""
      />
      <div
        aria-label="Orb controls"
        role="group"
        className="absolute inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] mx-auto grid w-fit max-w-[calc(100%-1.5rem)] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1 rounded-2xl border border-border bg-card/85 px-2 py-2 text-sm text-foreground shadow-[0_24px_60px_-28px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.7)] backdrop-blur-xl animate-in fade-in slide-in-from-bottom-3 duration-500 motion-reduce:animate-none dark:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.06)] sm:flex sm:items-stretch sm:gap-0 sm:px-2.5"
      >
        <fieldset className="col-span-2 flex min-w-0 items-center justify-between gap-3 border-b border-border px-1 pb-2 sm:col-auto sm:gap-4 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-4">
          <legend className="sr-only">Palette</legend>
          <div aria-hidden="true" className="min-w-16">
            <div className={microLabel}>Palette</div>
            <div className={`mt-1.5 ${valueText}`}>{presetLabels[preset]}</div>
          </div>
          <div className="flex items-center">
            {orbPresets.map((value) => (
              <label
                key={value}
                title={presetLabels[value]}
                className="group relative grid h-10 w-7 cursor-pointer place-items-center sm:w-8"
              >
                <input
                  type="radio"
                  name="orb-palette"
                  aria-label={presetLabels[value]}
                  checked={preset === value}
                  onChange={() => setPreset(value)}
                  className="peer sr-only"
                />
                <span
                  style={{
                    backgroundImage: `linear-gradient(135deg,${swatches[value]})`,
                  }}
                  className="grid size-5 place-items-center rounded-full ring-1 ring-inset ring-black/15 transition-[transform,box-shadow] duration-150 ease-out group-hover:scale-110 peer-checked:ring-2 peer-checked:ring-foreground peer-checked:ring-offset-2 peer-checked:ring-offset-card peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-foreground motion-reduce:transition-none dark:ring-white/25"
                >
                  {preset === value && (
                    <Check
                      aria-hidden
                      className="size-3 text-white drop-shadow"
                      strokeWidth={3}
                    />
                  )}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="relative col-span-1 grid min-h-11 min-w-0 cursor-pointer content-center gap-1.5 rounded-xl px-2 transition-colors duration-150 hover:bg-accent has-[:focus-visible]:bg-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-foreground motion-reduce:transition-none sm:min-h-0 sm:px-4">
          <span className={microLabel}>Shape</span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className={valueText}>
              {shapeLabel(shape)}
            </span>
            <ChevronDown
              aria-hidden="true"
              className="size-3.5 text-muted-foreground"
            />
          </span>
          <select
            value={shape}
            onChange={(e) => setShape(e.target.value as OrbShape)}
            className="absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-xl opacity-0"
          >
            <optgroup label="Morph loops">
              <option value="classic">Classic loop</option>
              <option value="extended">All shapes loop</option>
            </optgroup>
            <optgroup label="Single shapes">
              {orbShapes.map((value) => (
                <option value={value} key={value}>
                  {shapeLabel(value)}
                </option>
              ))}
            </optgroup>
          </select>
        </label>

        <span
          aria-hidden="true"
          className="hidden w-px self-stretch bg-border sm:block"
        />

        <Popover>
          <PopoverTrigger
            className={`group relative col-span-1 flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 text-[13px] font-medium text-foreground/80 transition-colors duration-150 hover:bg-accent hover:text-accent-foreground data-[popup-open]:bg-accent data-[popup-open]:text-accent-foreground motion-reduce:transition-none sm:min-h-0 sm:px-4 ${focus}`}
          >
            <SlidersHorizontal aria-hidden="true" className="size-4" />
            <span>Adjust</span>
            {adjusted && (
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-foreground"
              />
            )}
          </PopoverTrigger>
          <PopoverContent
            aria-label="Adjust orb"
            align="end"
            sideOffset={12}
            className="w-[19rem] max-w-[calc(100vw-1rem)] overflow-hidden rounded-2xl border border-border bg-popover p-0 text-popover-foreground shadow-2xl ring-0"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <PopoverTitle className="text-[13px] font-medium text-popover-foreground">
                Adjust orb
              </PopoverTitle>
              <PopoverClose
                aria-label="Close adjustments"
                className={`grid size-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground ${focus}`}
              >
                <X aria-hidden="true" size={15} />
              </PopoverClose>
            </div>

            <div className="grid gap-4 p-4">
              <label className="grid gap-2">
                <span className="flex items-center justify-between text-[13px] text-muted-foreground">
                  <span>Scale</span>
                  <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-foreground/80">
                    {Math.round(scale * 100)}%
                  </span>
                </span>
                <input
                  aria-label="Scale"
                  aria-valuetext={`${Math.round(scale * 100)} percent`}
                  type="range"
                  min=".2"
                  max="1.5"
                  step=".05"
                  value={scale}
                  onChange={(e) => setScale(e.target.valueAsNumber)}
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-foreground/15 accent-foreground"
                />
              </label>

              <div className="grid gap-2">
                <div className="flex items-center justify-between text-[13px] text-muted-foreground">
                  <span>Speed</span>
                  <span className="flex items-center gap-1.5">
                    <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-foreground/80">
                      {paused ? "Paused" : `${speed.toFixed(1)}×`}
                    </span>
                    <button
                      type="button"
                      onClick={togglePause}
                      aria-label={paused ? "Resume animation" : "Pause animation"}
                      aria-pressed={paused}
                      className={`grid size-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground ${focus}`}
                    >
                      {paused ? (
                        <Play aria-hidden="true" size={14} />
                      ) : (
                        <Pause aria-hidden="true" size={14} />
                      )}
                    </button>
                  </span>
                </div>
                <input
                  aria-label="Speed"
                  aria-valuetext={paused ? "Paused" : `${speed} times`}
                  type="range"
                  min="0"
                  max="3"
                  step=".1"
                  value={speed}
                  onChange={(e) => setSpeed(e.target.valueAsNumber)}
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-foreground/15 accent-foreground"
                />
              </div>

              <label className="relative flex min-h-10 cursor-pointer items-center justify-between rounded-lg border border-border px-2.5 text-[13px] text-muted-foreground transition-colors hover:border-foreground/20 focus-within:border-foreground/30 focus-within:ring-1 focus-within:ring-foreground/20">
                <span>Background</span>
                <span className="flex items-center gap-2 font-mono text-[11px] uppercase text-muted-foreground">
                  {effectiveBackground}
                  <span
                    style={{ background: effectiveBackground }}
                    className="size-5 rounded-md border border-border"
                  />
                </span>
                <input
                  aria-label="Background color"
                  type="color"
                  value={effectiveBackground}
                  onChange={(e) => setBackground(e.target.value)}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </label>
            </div>

            <div className="border-t border-border p-2">
              <button
                type="button"
                disabled={!adjusted}
                onClick={() => {
                  setScale(defaults.scale);
                  setSpeed(defaults.speed);
                  setBackground(null);
                }}
                className={`flex min-h-8 w-full items-center justify-center gap-2 rounded-lg px-2 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-40 ${focus}`}
              >
                <RotateCcw aria-hidden="true" size={13} />
                Reset adjustments
              </button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </main>
  );
}
