"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cn } from "@workspace/ui/lib/utils";

export const liquidMetalVariants = [
  "prism",
  "chrome",
  "mercury",
  "gold",
  "obsidian",
  "ice",
] as const;
export type LiquidMetalVariant = (typeof liquidMetalVariants)[number];

export type LiquidMetalTheme = "light" | "dark" | "system";

function resolveLiquidMetalTheme(
  theme: LiquidMetalTheme,
  target: HTMLElement | null,
): "light" | "dark" {
  if (theme !== "system") return theme;
  for (
    let node: HTMLElement | null = target?.parentElement ?? null;
    node;
    node = node.parentElement
  ) {
    const scope = node.dataset.previewTheme ?? node.dataset.theme;
    if (scope === "dark" || scope === "light") return scope;
    if (node.classList.contains("light") || node.classList.contains("dark")) {
      return node.classList.contains("dark") ? "dark" : "light";
    }
  }
  if (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  )
    return "dark";
  return "light";
}

type Metal = {
  tint: [number, number, number];
  shadow: [number, number, number];
  dispersion: number;
  edge: number;
  patternBlur: number;
  liquify: number;
  patternScale: number;
  reflectivity: number;
};

// Finishes share the same tonal range (tint luminance 0.84, shadow luminance
// 0.10) and geometry so the mark keeps constant size and contrast in every
// preset; only the hue of each metal changes.
export const liquidMetalPresets: Record<LiquidMetalVariant, Metal> = {
  prism: {
    tint: [0.86, 0.822, 0.956],
    shadow: [0.135, 0.074, 0.256],
    dispersion: 0.055,
    edge: 0.42,
    patternBlur: 0.038,
    liquify: 0.12,
    patternScale: 1.1,
    reflectivity: 1,
  },
  chrome: {
    tint: [0.833, 0.841, 0.85],
    shadow: [0.094, 0.1, 0.114],
    dispersion: 0.055,
    edge: 0.42,
    patternBlur: 0.038,
    liquify: 0.12,
    patternScale: 1.1,
    reflectivity: 1,
  },
  mercury: {
    tint: [0.758, 0.853, 0.948],
    shadow: [0.072, 0.103, 0.154],
    dispersion: 0.055,
    edge: 0.42,
    patternBlur: 0.038,
    liquify: 0.12,
    patternScale: 1.1,
    reflectivity: 1,
  },
  gold: {
    tint: [1, 0.83, 0.468],
    shadow: [0.19, 0.081, 0.02],
    dispersion: 0.055,
    edge: 0.42,
    patternBlur: 0.038,
    liquify: 0.12,
    patternScale: 1.1,
    reflectivity: 1,
  },
  obsidian: {
    tint: [0.774, 0.844, 1],
    shadow: [0.087, 0.101, 0.131],
    dispersion: 0.055,
    edge: 0.42,
    patternBlur: 0.038,
    liquify: 0.12,
    patternScale: 1.1,
    reflectivity: 1,
  },
  ice: {
    tint: [0.617, 0.89, 1],
    shadow: [0.036, 0.109, 0.194],
    dispersion: 0.055,
    edge: 0.42,
    patternBlur: 0.038,
    liquify: 0.12,
    patternScale: 1.1,
    reflectivity: 1,
  },
};

export interface LiquidMetalProps {
  /** A transparent SVG/PNG/WebP or a dark shape on a white background. Defaults to the Davinci UI logo. */
  imageSrc?: string;
  variant?: LiquidMetalVariant;
  /** Animation speed multiplier. Zero freezes the surface. */
  speed?: number;
  /** RGB separation in the reflected light. */
  dispersion?: number;
  /** Bevel sharpness, 0 (round) to 1 (sharp). */
  edge?: number;
  /** Softness of the light panels. */
  patternBlur?: number;
  /** Amount of flowing surface curvature. */
  liquify?: number;
  /** Density of reflections. */
  patternScale?: number;
  /** Fraction of the shorter stage dimension occupied by the logo. */
  scale?: number;
  /** Follow the surrounding page theme, or force a color scheme. */
  theme?: LiquidMetalTheme;
  /** CSS stage background; use transparent to place the effect over your own UI. */
  background?: string;
  /** Optional fine photographic grain on the stage. */
  grain?: boolean;
  ariaLabel?: string;
  className?: string;
  style?: CSSProperties;
}

// The library's original mark; embedded so CLI installs need no extra asset.
const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="1350 1000 2370 2900"><g transform="translate(0 5000) scale(1 -1)" fill="white"><path d="M1520 3854 c0 -85 32 -241 71 -346 78 -211 206 -405 389 -588 129 -130 243 -221 415 -330 379 -241 496 -331 600 -465 175 -224 220 -471 128 -703 -14 -35 -23 -65 -21 -68 10 -10 170 121 242 197 126 134 207 282 264 486 25 91 27 111 27 288 -1 178 -2 197 -29 295 -49 177 -109 300 -207 425 -190 243 -495 395 -889 444 -47 6 -150 15 -230 21 -252 18 -379 51 -500 128 -71 45 -156 133 -210 216 -24 36 -44 66 -46 66 -2 0 -4 -30 -4 -66z"/><path d="M1424 2944 c3 -26 6 -424 6 -886 l0 -839 638 3 637 4 95 26 c98 27 150 47 150 57 0 3 -13 20 -28 36 -38 42 -289 321 -332 369 -19 22 -64 72 -100 111 -36 39 -162 178 -280 310 -561 623 -773 855 -783 855 -6 0 -7 -20 -3 -46z"/></g></svg>`;
export const DAVINCI_METAL_LOGO =
  "data:image/svg+xml," + encodeURIComponent(LOGO);
const SIZE = 512;
const RANGE = 64;
const clamp = (n: number, min: number, max: number) =>
  Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;

// Distance to a binary region, using a two-pass chamfer transform. The signed
// field subsequently gives us a rounded bevel without modifying the silhouette.
function distanceField(mask: Uint8ClampedArray, inside: boolean) {
  const d = new Float32Array(SIZE * SIZE);
  for (let i = 0; i < d.length; i++)
    d[i] = mask[i]! >= 128 === inside ? 0 : 1e5;
  const diagonal = Math.SQRT2;
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      let v = d[i]!;
      if (x) v = Math.min(v, d[i - 1]! + 1);
      if (y) {
        v = Math.min(v, d[i - SIZE]! + 1);
        if (x) v = Math.min(v, d[i - SIZE - 1]! + diagonal);
        if (x < SIZE - 1) v = Math.min(v, d[i - SIZE + 1]! + diagonal);
      }
      d[i] = v;
    }
  for (let y = SIZE - 1; y >= 0; y--)
    for (let x = SIZE - 1; x >= 0; x--) {
      const i = y * SIZE + x;
      let v = d[i]!;
      if (x < SIZE - 1) v = Math.min(v, d[i + 1]! + 1);
      if (y < SIZE - 1) {
        v = Math.min(v, d[i + SIZE]! + 1);
        if (x) v = Math.min(v, d[i + SIZE - 1]! + diagonal);
        if (x < SIZE - 1) v = Math.min(v, d[i + SIZE + 1]! + diagonal);
      }
      d[i] = v;
    }
  return d;
}

function makeMask(image: HTMLImageElement) {
  const scratch = document.createElement("canvas");
  scratch.width = scratch.height = SIZE;
  const ctx = scratch.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");
  const fit = Math.min(SIZE / image.naturalWidth, SIZE / image.naturalHeight);
  const w = Math.max(1, Math.round(image.naturalWidth * fit));
  const h = Math.max(1, Math.round(image.naturalHeight * fit));
  ctx.drawImage(image, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  let transparent = 0;
  let borderLight = 0;
  let borderCount = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (data[i + 3]! < 240) transparent++;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        borderLight += (data[i]! + data[i + 1]! + data[i + 2]!) / 765;
        borderCount++;
      }
    }
  const useAlpha = transparent > w * h * 0.005;
  const invert = borderLight / borderCount > 0.5;
  let left = w,
    top = h,
    right = -1,
    bottom = -1;
  const alphaImage = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const lum =
        (data[i]! * 0.2126 + data[i + 1]! * 0.7152 + data[i + 2]! * 0.0722) /
        255;
      const a = useAlpha
        ? data[i + 3]!
        : Math.round((invert ? 1 - lum : lum) * 255);
      alphaImage.data[i] =
        alphaImage.data[i + 1] =
        alphaImage.data[i + 2] =
          255;
      alphaImage.data[i + 3] = a;
      if (a > 32) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
    }
  if (right < left || bottom < top)
    throw new Error("Image contains no visible shape");
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.putImageData(alphaImage, 0, 0);
  const normalized = document.createElement("canvas");
  normalized.width = normalized.height = SIZE;
  const nc = normalized.getContext("2d", { willReadFrequently: true })!;
  const sw = right - left + 1,
    sh = bottom - top + 1;
  const ratio = (SIZE - 48) / Math.max(sw, sh);
  const dw = sw * ratio,
    dh = sh * ratio;
  nc.drawImage(
    scratch,
    left,
    top,
    sw,
    sh,
    (SIZE - dw) / 2,
    (SIZE - dh) / 2,
    dw,
    dh,
  );
  const rgba = nc.getImageData(0, 0, SIZE, SIZE).data;
  const mask = new Uint8ClampedArray(SIZE * SIZE);
  for (let i = 0; i < mask.length; i++) mask[i] = rgba[i * 4 + 3]!;
  const toInside = distanceField(mask, true);
  const toOutside = distanceField(mask, false);
  // Smooth the distance field before differentiating. Differentiating the
  // quantized texture on the GPU causes visible ripples along diagonal edges.
  const field = new Float32Array(mask.length);
  const temporary = new Float32Array(mask.length);
  for (let i = 0; i < field.length; i++)
    field[i] = toOutside[i]! - toInside[i]!;
  const radius = 5;
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < SIZE; y++) {
      let sum = 0;
      for (let x = -radius; x <= radius; x++)
        sum += field[y * SIZE + Math.max(0, x)]!;
      for (let x = 0; x < SIZE; x++) {
        temporary[y * SIZE + x] = sum / (radius * 2 + 1);
        sum +=
          field[y * SIZE + Math.min(SIZE - 1, x + radius + 1)]! -
          field[y * SIZE + Math.max(0, x - radius)]!;
      }
    }
    for (let x = 0; x < SIZE; x++) {
      let sum = 0;
      for (let y = -radius; y <= radius; y++)
        sum += temporary[Math.max(0, y) * SIZE + x]!;
      for (let y = 0; y < SIZE; y++) {
        field[y * SIZE + x] = sum / (radius * 2 + 1);
        sum +=
          temporary[Math.min(SIZE - 1, y + radius + 1) * SIZE + x]! -
          temporary[Math.max(0, y - radius) * SIZE + x]!;
      }
    }
  }
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      const dx =
        (field[y * SIZE + Math.min(SIZE - 1, x + 1)]! -
          field[y * SIZE + Math.max(0, x - 1)]!) *
        0.5;
      const dy =
        (field[Math.min(SIZE - 1, y + 1) * SIZE + x]! -
          field[Math.max(0, y - 1) * SIZE + x]!) *
        0.5;
      pixels[i * 4] = Math.round(
        255 * clamp(0.5 + field[i]! / (2 * RANGE), 0, 1),
      );
      pixels[i * 4 + 1] = Math.round(255 * clamp(0.5 + dx * 0.45, 0, 1));
      pixels[i * 4 + 2] = Math.round(255 * clamp(0.5 + dy * 0.45, 0, 1));
      pixels[i * 4 + 3] = mask[i]!;
    }
  return { pixels, fallback: normalized.toDataURL() };
}

const VERT = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = vec2(aPosition.x * .5 + .5, .5 - aPosition.y * .5);
  gl_Position = vec4(aPosition, 0., 1.);
}`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uMask;
uniform float uTime, uRatio, uScale, uEdge, uBlur, uLiquid, uPattern, uDispersion, uReflectivity;
uniform vec3 uTint, uShadow;

float lightPanel(float x, float center, float width, float softness) {
  return 1. - smoothstep(width, width + softness, abs(x-center));
}
float environment(vec2 p, float softness) {
  // A softbox, a thin strip and a diffuse fill seen in the curved surface.
  float sweep = p.x + .32*p.y + .12*sin(p.y*3.2);
  float key = lightPanel(sweep, -.24, .22, softness);
  float rim = lightPanel(sweep, .33, .018, softness*.65);
  float fill = exp(-1.9 * pow(abs(p.y - .32*p.x - .88), 2.));
  float silver = .035 + .42*fill + .12*smoothstep(-.65,.65,-sweep);
  float sheen = .98 - .16*smoothstep(.08, .55, abs(p.y+.2));
  return mix(silver, sheen, max(key, .7*rim));
}
void main() {
  vec2 p = vUv - .5;
  if (uRatio > 1.) p.x *= uRatio; else p.y /= uRatio;
  p = p / (max(.05,uScale) * 1.104) + .5;
  if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1.) { gl_FragColor = vec4(0.); return; }
  vec4 sampleMask = texture2D(uMask,p);
  float alpha = sampleMask.a;
  if (alpha < .003) { gl_FragColor = vec4(0.); return; }

  float d = max(0.,(sampleMask.r-.5)*128.);
  vec2 grad = (sampleMask.gb-.5)/.45;
  float bevel = mix(32.,10.,uEdge);
  float shoulder = exp(-d/bevel);
  vec2 xy = p - .5;
  float t = uTime;
  // All movement comes from elapsed playback time, including the studio lights.
  vec2 waves = vec2(
    sin(xy.y*7.5 + xy.x*4.2 + t*.73 + sin(xy.x*5.0-t*.38)),
    cos(xy.x*8.0-xy.y*3.4-t*.59 + sin(xy.y*5.2+t*.31))
  );
  vec2 curvature = -xy*.95 + waves*uLiquid*1.75;
  vec3 normal = normalize(vec3(-grad*shoulder*1.25 + curvature*(1.-shoulder*.40), 1.));
  vec3 reflected = reflect(vec3(0.,0.,-1.),normal);
  float angle = .55 + .36*sin(t*.36);
  mat2 rot = mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
  vec2 env = rot * (reflected.xy * .88 + xy*.65) * uPattern;
  // Stagger the sweeps so the fill keeps moving as the key light turns.
  env += vec2(.46*sin(t*.61) + .11*sin(t*1.07), .46*cos(t*.47));

  float blur = .032 + uBlur * 2.6;
  float spectral = uDispersion*(.62 + shoulder*.7);
  vec3 lighting = vec3(environment(env+vec2(spectral,0.),blur),
                       environment(env,blur),
                       environment(env-vec2(spectral,0.),blur));
  // A grazing light adds a smooth silver fillet rather than a hard stroke.
  float rim = pow(max(0.,1.-normal.z),1.7);
  float spec = max(0., dot(normalize(vec3(-.6,-.8,1.)),normal));
  lighting = clamp(lighting * uReflectivity + rim*spec*.38, 0., 1.);
  vec3 color = mix(uShadow,uTint,lighting);
  float softShade = .77 + .23*smoothstep(-.45,.4,-xy.y-xy.x*.4);
  color *= mix(softShade,1.,max(lighting.r,max(lighting.g,lighting.b)));
  gl_FragColor = vec4(color*alpha,alpha);
}`;

export function LiquidMetal({
  imageSrc = DAVINCI_METAL_LOGO,
  variant = "prism",
  speed = 0.7,
  dispersion,
  edge,
  patternBlur,
  liquify,
  patternScale,
  scale = 0.58,
  theme = "system",
  background,
  grain = false,
  ariaLabel = "Liquid metal graphic",
  className,
  style,
}: LiquidMetalProps) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [fallback, setFallback] = useState<string | null>(null);
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(
    theme === "light" ? "light" : "dark",
  );
  const settings = useRef({
    variant,
    speed,
    dispersion,
    edge,
    patternBlur,
    liquify,
    patternScale,
    scale,
  });
  const wake = useRef<() => void>(() => {});

  useEffect(() => {
    if (theme !== "system") {
      setResolvedTheme(theme);
      return;
    }
    const target = stage.current;
    if (!target) return;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const resolve = () =>
      setResolvedTheme(resolveLiquidMetalTheme(theme, target));
    const observer = new MutationObserver(resolve);
    for (
      let node: HTMLElement | null = target.parentElement;
      node;
      node = node.parentElement
    ) {
      observer.observe(node, {
        attributes: true,
        attributeFilter: ["class", "data-theme", "data-preview-theme"],
      });
    }
    resolve();
    mediaQuery.addEventListener("change", resolve);
    return () => {
      observer.disconnect();
      mediaQuery.removeEventListener("change", resolve);
    };
  }, [theme]);

  useEffect(() => {
    settings.current = {
      variant,
      speed,
      dispersion,
      edge,
      patternBlur,
      liquify,
      patternScale,
      scale,
    };
    wake.current();
  }, [
    variant,
    speed,
    dispersion,
    edge,
    patternBlur,
    liquify,
    patternScale,
    scale,
  ]);

  useEffect(() => {
    const el = stage.current,
      c = canvas.current;
    if (!el || !c) return;
    let stopped = false;
    let loaded = false;
    let visible = true;
    let raf = 0;
    let time = 1.3;
    let last = 0;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const gl = c.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
    });
    setReady(false);
    setFallback(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    const compile = (type: number, source: string) => {
      if (!gl) return null;
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };
    const vs = gl && compile(gl.VERTEX_SHADER, VERT);
    const fs = gl && compile(gl.FRAGMENT_SHADER, FRAG);
    const program = gl && gl.createProgram();
    const texture = gl && gl.createTexture();
    const buffer = gl && gl.createBuffer();
    let linked = false;
    if (gl && vs && fs && program && texture && buffer) {
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      linked = Boolean(gl.getProgramParameter(program, gl.LINK_STATUS));
    }
    const loc = (name: string) =>
      linked && gl && program ? gl.getUniformLocation(program, name) : null;
    const u = Object.fromEntries(
      [
        "Mask",
        "Time",
        "Ratio",
        "Scale",
        "Edge",
        "Blur",
        "Liquid",
        "Pattern",
        "Dispersion",
        "Reflectivity",
        "Tint",
        "Shadow",
      ].map((name) => [name, loc("u" + name)]),
    );
    if (gl && program && buffer && texture && linked) {
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 3, -1, -1, 3]),
        gl.STATIC_DRAW,
      );
      const position = gl.getAttribLocation(program, "aPosition");
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(u.Mask ?? null, 0);
    }
    const resize = () => {
      if (!gl || !linked) return;
      // Layout metrics ignore ancestor transforms so FLIP-style fullscreen
      // animations never resize the drawing buffer to a mid-scale rect.
      const width = el.clientWidth;
      const height = el.clientHeight;
      if (width < 1 || height < 1) return;
      const dpr = Math.min(
        window.devicePixelRatio || 1,
        1.75,
        1200 / Math.max(1, width, height),
      );
      c.width = Math.max(1, Math.round(width * dpr));
      c.height = Math.max(1, Math.round(height * dpr));
      gl.viewport(0, 0, c.width, c.height);
      schedule();
    };
    function schedule() {
      if (!stopped && loaded && visible && !document.hidden && !raf)
        raf = requestAnimationFrame(render);
    }
    function render(now: number) {
      raf = 0;
      if (!gl || !linked || !loaded || stopped || !visible || document.hidden) {
        last = 0;
        return;
      }
      const s = settings.current;
      const preset = liquidMetalPresets[s.variant] ?? liquidMetalPresets.prism;
      const dt = last ? clamp((now - last) / 1000, 0, 0.1) : 0;
      last = now;
      const playbackRate = media.matches ? 0 : clamp(s.speed, 0, 4);
      time += dt * playbackRate;
      const set1 = (key: string, value: number) =>
        gl.uniform1f(u[key] ?? null, value);
      set1("Time", time);
      set1(
        "Ratio",
        gl.drawingBufferWidth / Math.max(1, gl.drawingBufferHeight),
      );
      set1("Scale", clamp(s.scale, 0.05, 1));
      set1("Edge", clamp(s.edge ?? preset.edge, 0, 1));
      set1("Blur", clamp(s.patternBlur ?? preset.patternBlur, 0.001, 0.3));
      set1("Liquid", clamp(s.liquify ?? preset.liquify, 0, 0.55));
      set1("Pattern", clamp(s.patternScale ?? preset.patternScale, 0.3, 4));
      set1("Dispersion", clamp(s.dispersion ?? preset.dispersion, 0, 0.2));
      set1("Reflectivity", preset.reflectivity);
      gl.uniform3fv(u.Tint ?? null, preset.tint);
      gl.uniform3fv(u.Shadow ?? null, preset.shadow);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (playbackRate > 0) schedule();
      else last = 0;
    }
    const stopFrame = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    };
    const onVisibility = () => {
      if (document.hidden) stopFrame();
      else schedule();
    };
    const lost = (e: Event) => {
      e.preventDefault();
      loaded = false;
      stopFrame();
      setReady(false);
    };
    const restored = () => setGeneration((value) => value + 1);
    const onMotion = () => {
      stopFrame();
      schedule();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    const io = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible) schedule();
      else stopFrame();
    });
    io.observe(el);
    c.addEventListener("webglcontextlost", lost);
    c.addEventListener("webglcontextrestored", restored);
    document.addEventListener("visibilitychange", onVisibility);
    media.addEventListener("change", onMotion);
    wake.current = schedule;
    img.onload = () => {
      if (stopped) return;
      try {
        const mask = makeMask(img);
        setFallback(mask.fallback);
        if (!gl || !linked || !texture) return;
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          SIZE,
          SIZE,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          mask.pixels,
        );
        loaded = true;
        resize();
        // Draw synchronously before removing the static fallback.
        if (visible && !document.hidden) {
          stopFrame();
          render(performance.now());
        }
        setReady(true);
      } catch {
        /* CSS image fallback is left visible for invalid/CORS images. */
      }
    };
    img.src = imageSrc;
    resize();
    return () => {
      stopped = true;
      stopFrame();
      img.onload = null;
      img.onerror = null;
      ro.disconnect();
      io.disconnect();
      c.removeEventListener("webglcontextlost", lost);
      c.removeEventListener("webglcontextrestored", restored);
      document.removeEventListener("visibilitychange", onVisibility);
      media.removeEventListener("change", onMotion);
      wake.current = () => {};
      if (gl) {
        gl.deleteTexture(texture);
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      }
    };
  }, [imageSrc, generation]);

  const material = liquidMetalPresets[variant] ?? liquidMetalPresets.prism;
  const isDark = resolvedTheme === "dark";
  const resolvedBackground =
    background ?? (isDark ? "#050506" : "#e8e9ec");
  const rgb = (v: number[]) =>
    `rgb(${v.map((x) => Math.round(x * 255)).join(" ")})`;
  const maskUrl = `url("${fallback ?? imageSrc.replace(/["\\\n\r]/g, "")}")`;
  return (
    <div
      ref={stage}
      role={ariaLabel ? "img" : undefined}
      aria-label={ariaLabel || undefined}
      aria-hidden={!ariaLabel || undefined}
      data-variant={variant}
      data-theme={resolvedTheme}
      data-renderer={ready ? "webgl" : "fallback"}
      className={cn(
        "relative isolate grid h-full w-full place-items-center overflow-hidden",
        className,
      )}
      style={{ background: resolvedBackground, ...style }}
    >
      {grain && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: isDark
              ? "linear-gradient(123deg, transparent 59%, #cdd3df12 69%, transparent 73%, #cdd3df0c 78%, transparent 85%)"
              : "linear-gradient(123deg, transparent 59%, #ffffff8c 69%, transparent 73%, #ffffff66 78%, transparent 85%)",
          }}
        />
      )}
      {!ready && (
        <div
          aria-hidden
          className="pointer-events-none absolute"
          style={{
            height: `${clamp(scale, 0.05, 1) * 110.4}%`,
            width: `${clamp(scale, 0.05, 1) * 110.4}%`,
            maskImage: maskUrl,
            WebkitMaskImage: maskUrl,
            maskSize: "contain",
            WebkitMaskSize: "contain",
            maskPosition: "center",
            WebkitMaskPosition: "center",
            maskRepeat: "no-repeat",
            WebkitMaskRepeat: "no-repeat",
            background: `linear-gradient(140deg,${rgb(material.shadow)} 12%,${rgb(material.tint)} 35%,${rgb(material.shadow)} 52%,${rgb(material.tint)} 70%,${rgb(material.shadow)} 92%)`,
          }}
        />
      )}
      <canvas
        ref={canvas}
        aria-hidden
        className="pointer-events-none absolute inset-0 block h-full w-full"
        style={{ opacity: ready ? 1 : 0 }}
      />
      {grain && (
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0",
            isDark ? "opacity-[0.075]" : "opacity-[0.05]",
          )}
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 180 180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.92' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Cpath fill='${isDark ? "%23fff" : "%23000"}' filter='url(%23n)' d='M0 0h180v180H0z' opacity='.52'/%3E%3C/svg%3E")`,
            backgroundSize: "180px 180px",
            mixBlendMode: "normal",
          }}
        />
      )}
    </div>
  );
}

export default LiquidMetal;
