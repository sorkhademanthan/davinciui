"use client";

/**
 * Interactive3DSVG
 * -----------------------------------------------------------------------------
 * A holographic, liquid-glass 3D object built from any SVG. The SVG is parsed
 * into contours in the browser, triangulated with hole support, extruded into
 * real front/back/sidewall geometry, subdivided for GPU deformation, and
 * rendered with a custom WebGL2 material.
 *
 * The renderer is intentionally dependency-free: no Three.js, no physics
 * framework. High-frequency state lives in refs and a renderer-owned physics
 * model; React never re-renders on an animation frame.
 *
 * Usage
 *   <Interactive3DSVG svgUrl="/images/logo/davinci-logo.svg" />
 *
 * Browser support
 *   WebGL2. If WebGL2 or shader compilation fails, the original SVG is shown
 *   as a centered, proportion-preserving fallback.
 */

import * as React from "react";
import { cn } from "@workspace/ui/lib/utils";

/* =============================================================================
 * 1. PUBLIC TYPES
 * ===========================================================================*/

export type RenderQuality = "light" | "balanced" | "high";

export interface Interactive3DSVGProps {
  /** Inline SVG markup. Takes precedence over `svgUrl`. Scripts and unsafe nodes are stripped before parsing. */
  svg?: string;
  /** URL of an SVG file to fetch. Same-origin assets avoid CORS requirements. */
  svgUrl?: string;

  /** Classes applied to the outer stage. The stage fills its parent by default. */
  className?: string;
  /** Inline styles applied to the outer stage. */
  style?: React.CSSProperties;

  /** Opaque canvas colour. Ignored when `transparentBackground` is true. Hex, rgb, or hsl. Default `#000000`. */
  backgroundColor?: string;
  /** Leave the canvas transparent so the page shows through. Default `false`. */
  transparentBackground?: boolean;

  /** Framing multiplier. 1 fits the resting silhouette; values above 1 zoom in. Default `1`. */
  scale?: number;
  /** Extrusion depth in normalized mesh units (the logo's longest side is 1.6). Default `0.32`. */
  depth?: number;
  /** Chamfer size in normalized mesh units. 0 disables the chamfer. Default `0.006`. */
  bevelSize?: number;
  /** Resting camera tilt in degrees, applied as `[pitch, yaw, roll]`. Default `[-3, 10, 4]`. */
  restingTilt?: [number, number, number];

  /** Neutral dark glass tint. Hex, rgb, or hsl. Default `#8C8CA5`. */
  baseTint?: string;
  /** Overall surface opacity, 0–1. Default `0.72`. */
  opacity?: number;
  /** Fine optical grain, 0–1. Default `0.07`. */
  surfaceGrain?: number;

  /** Iridescent colour strength, 0–2. Default `0.85`. */
  iridescence?: number;
  /** Iridescent flow speed multiplier. Default `0.35`. */
  iridescenceSpeed?: number;

  /** Localized bloom strength, 0–1. Default `0.18`. */
  glowIntensity?: number;
  /** Bloom radius, 0–1. Default `0.25`. */
  glowSpread?: number;
  /** Screen-space RGB separation, 0–1 (mapped to roughly 0–5 CSS px). Default `0.3`. */
  chromaticAberration?: number;

  /** Draw a thin optical contour on the SVG silhouette. Default `true`. */
  showOutline?: boolean;
  /** Outline accent colour. Default `#8FE9FF`. */
  outlineColor?: string;
  /** Outline strength, 0–1. Default `0.4`. */
  outlineIntensity?: number;

  /** Vertex displacement amplitude in normalized mesh units. Default `0.18`. */
  flowIntensity?: number;
  /** Ambient surface flow speed multiplier. Default `0.4`. */
  flowSpeed?: number;
  /** Pointer ripple displacement strength, 0–1. Default `0.12`. */
  rippleStrength?: number;
  /** Pointer ripple spatial frequency (radians per normalized unit). Default `10`. */
  rippleFrequency?: number;

  /** Gentle autonomous sway around the resting pose (never spins fully away). Default `true`. */
  autoRotate?: boolean;
  /** Sway speed in radians per second. Default `0.35`. */
  spinRate?: number;

  /** Smooth pointer-following tilt. Default `true`. */
  enableHover?: boolean;
  /** Click-drag, touch-drag 360° rotation. Default `true`. */
  enableDrag?: boolean;
  /** Hover tilt multiplier, 0–2. Default `0.4`. */
  hoverSensitivity?: number;
  /** Drag rotation multiplier, 0–3. Default `1`. */
  dragSensitivity?: number;
  /** Frame-rate-independent smoothing coefficient in inverse seconds. Lower is smoother/slower. Default `6`. */
  damping?: number;
  /** Drag inertia decay coefficient in inverse seconds. Lower glides longer. Default `2.4`. */
  dragFriction?: number;

  /** Subtle volumetric particles around and inside the mesh. Default `true`. */
  enableParticles?: boolean;
  /** Maximum particle count. Default `300`. */
  particleCount?: number;
  /** Particle opacity, 0–1. Default `0.15`. */
  particleOpacity?: number;

  /** Rendering tier. `high` enables 4× MSAA, denser geometry, and richer noise. Default `"high"`. */
  quality?: RenderQuality;
  /** Device-pixel-ratio cap. Default `2`. */
  maxDpr?: number;

  /** Follow `prefers-reduced-motion`. Default `true`. */
  respectReducedMotion?: boolean;
  /** Stop the animation loop while the stage is offscreen. Default `true`. */
  pauseWhenOffscreen?: boolean;
  /** Render once and only redraw for deliberate interaction or size changes. Default `false`. */
  staticMode?: boolean;

  /** Accessible name for the stage. Default `"Interactive 3D logo"`. */
  ariaLabel?: string;
  /** Called with parse, shader, or context errors. The fallback SVG remains visible. */
  onError?: (error: Error) => void;
}

/* =============================================================================
 * 2. DEFAULTS & CONSTANTS
 * ===========================================================================*/

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const FOV = 34 * DEG;
const MAX_RIPPLES = 8;
const RIPPLE_LIFETIME = 2.6;
const RIPPLE_COOLDOWN_MS = 70;
const SAMPLES: Record<RenderQuality, number> = {
  light: 0,
  balanced: 2,
  high: 4,
};
const DPR_CAP: Record<RenderQuality, number> = {
  light: 1.2,
  balanced: 1.5,
  high: 2,
};
const MAX_EDGE: Record<RenderQuality, number> = {
  light: 0.14,
  balanced: 0.09,
  high: 0.06,
};
const SUBDIVISION_PASSES: Record<RenderQuality, number> = {
  light: 2,
  balanced: 3,
  high: 4,
};

/**
 * The DavinciUI mark, traced from the brand asset. Kept inline so the component
 * is useful with no asset wiring at all; previews can override with svgUrl.
 */
const DEFAULT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 5000 5000"><g transform="translate(0 5000) scale(1 -1)"><path fill="#fff" d="M1520 3854c0-85 32-241 71-346 78-211 206-405 389-588 129-130 243-221 415-330 379-241 496-331 600-465 175-224 220-471 128-703-14-35-23-65-21-68 10-10 170 121 242 197 126 134 207 282 264 486 25 91 27 111 27 288-1 178-2 197-29 295-49 177-109 300-207 425-190 243-495 395-889 444-47 6-150 15-230 21-252 18-379 51-500 128-71 45-156 133-210 216-24 36-44 66-46 66-2 0-4-30-4-66z"/><path fill="#fff" d="M1424 2944c3-26 6-424 6-886l0-839 638 3 637 4 95 26c98 27 150 47 150 57 0 3-13 20-28 36-38 42-289 321-332 369-19 22-64 72-100 111-36 39-162 178-280 310-561 623-773 855-783 855-6 0-7-20-3-46z"/></g></svg>`;

/* =============================================================================
 * 3. MATH
 * ===========================================================================*/

type Vec3 = [number, number, number];
type Quat = [number, number, number, number];
type Mat4 = Float32Array;

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function quatIdentity(): Quat {
  return [0, 0, 0, 1];
}

function quatNormalize(q: Quat): Quat {
  const len = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / len, q[1] / len, q[2] / len, q[3] / len];
}

function quatFromAxisAngle(axis: Vec3, angle: number): Quat {
  const half = angle * 0.5;
  const s = Math.sin(half);
  const len = Math.hypot(axis[0], axis[1], axis[2]) || 1;
  return [
    (axis[0] / len) * s,
    (axis[1] / len) * s,
    (axis[2] / len) * s,
    Math.cos(half),
  ];
}

function quatMultiply(a: Quat, b: Quat): Quat {
  const ax = a[0],
    ay = a[1],
    az = a[2],
    aw = a[3];
  const bx = b[0],
    by = b[1],
    bz = b[2],
    bw = b[3];
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

function quatSlerp(a: Quat, b: Quat, t: number): Quat {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  let bx = b[0],
    by = b[1],
    bz = b[2],
    bw = b[3];
  if (dot < 0) {
    dot = -dot;
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
  }
  if (dot > 0.9995) {
    return quatNormalize([
      a[0] + (bx - a[0]) * t,
      a[1] + (by - a[1]) * t,
      a[2] + (bz - a[2]) * t,
      a[3] + (bw - a[3]) * t,
    ]);
  }
  const theta = Math.acos(clamp(dot, -1, 1));
  const sinTheta = Math.sin(theta);
  const wa = Math.sin((1 - t) * theta) / sinTheta;
  const wb = Math.sin(t * theta) / sinTheta;
  return quatNormalize([
    a[0] * wa + bx * wb,
    a[1] * wa + by * wb,
    a[2] * wa + bz * wb,
    a[3] * wa + bw * wb,
  ]);
}

function quatRotateVec(q: Quat, v: Vec3): Vec3 {
  const [x, y, z, w] = q;
  const vx = v[0],
    vy = v[1],
    vz = v[2];
  const tx = 2 * (y * vz - z * vy);
  const ty = 2 * (z * vx - x * vz);
  const tz = 2 * (x * vy - y * vx);
  return [
    vx + w * tx + (y * tz - z * ty),
    vy + w * ty + (z * tx - x * tz),
    vz + w * tz + (x * ty - y * tx),
  ];
}

function quatToMat4(q: Quat): Mat4 {
  const [x, y, z, w] = q;
  const x2 = x + x,
    y2 = y + y,
    z2 = z + z;
  const xx = x * x2,
    xy = x * y2,
    xz = x * z2;
  const yy = y * y2,
    yz = y * z2,
    zz = z * z2;
  const wx = w * x2,
    wy = w * y2,
    wz = w * z2;
  return new Float32Array([
    1 - (yy + zz),
    xy + wz,
    xz - wy,
    0,
    xy - wz,
    1 - (xx + zz),
    yz + wx,
    0,
    xz + wy,
    yz - wx,
    1 - (xx + yy),
    0,
    0,
    0,
    0,
    1,
  ]);
}

function mat4Multiply(out: Mat4, a: Mat4, b: Mat4): Mat4 {
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4]!,
      b1 = b[col * 4 + 1]!,
      b2 = b[col * 4 + 2]!,
      b3 = b[col * 4 + 3]!;
    out[col * 4] = a[0]! * b0 + a[4]! * b1 + a[8]! * b2 + a[12]! * b3;
    out[col * 4 + 1] = a[1]! * b0 + a[5]! * b1 + a[9]! * b2 + a[13]! * b3;
    out[col * 4 + 2] = a[2]! * b0 + a[6]! * b1 + a[10]! * b2 + a[14]! * b3;
    out[col * 4 + 3] = a[3]! * b0 + a[7]! * b1 + a[11]! * b2 + a[15]! * b3;
  }
  return out;
}

function mat4Perspective(
  fovy: number,
  aspect: number,
  near: number,
  far: number,
): Mat4 {
  const f = 1 / Math.tan(fovy * 0.5);
  const out = new Float32Array(16);
  out[0] = f / Math.max(aspect, 0.0001);
  out[5] = f;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
  return out;
}

function mat4TranslationZ(z: number): Mat4 {
  const out = new Float32Array(16);
  out[0] = 1;
  out[5] = 1;
  out[10] = 1;
  out[15] = 1;
  out[14] = z;
  return out;
}

function hexToRgb(hex: string): Vec3 {
  let value = hex.trim();
  const rgbMatch = value.match(/^rgba?\(([^)]+)\)$/i);
  if (rgbMatch) {
    const parts = rgbMatch[1]!
      .split(",")
      .map((p) => parseFloat(p.trim()) / 255);
    return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
  }
  value = value.replace(/^#/, "");
  if (value.length === 3) {
    value =
      value[0]! + value[0]! + value[1]! + value[1]! + value[2]! + value[2]!;
  }
  if (value.length >= 6) {
    const n = Number.parseInt(value.slice(0, 6), 16);
    if (Number.isFinite(n)) {
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    }
  }
  return [0.55, 0.55, 0.65];
}

/* =============================================================================
 * 4. SVG NORMALIZATION
 * ===========================================================================*/

interface Contour {
  /** Flat [x, y, x, y, …] in normalized object space, y-up. */
  points: number[];
  /** Signed area. Positive is counter-clockwise. */
  area: number;
}

const SKIP_TAGS = new Set([
  "script",
  "style",
  "defs",
  "clippath",
  "mask",
  "pattern",
  "marker",
  "symbol",
  "metadata",
  "title",
  "desc",
  "image",
  "use",
  "foreignobject",
  "iframe",
  "object",
  "embed",
  "video",
  "audio",
  "canvas",
]);

function sanitizeSvgAttributes(node: Element) {
  for (const attr of Array.from(node.attributes)) {
    const name = attr.name.toLowerCase();
    if (name.startsWith("on")) node.removeAttribute(attr.name);
    if (name === "href" || name === "xlink:href") {
      const value = attr.value.trim();
      if (!value.startsWith("#")) node.removeAttribute(attr.name);
    }
  }
}

function sanitizeSvgNode(node: Element) {
  sanitizeSvgAttributes(node);
  const children = Array.from(node.children);
  for (const child of children) {
    const tag = child.tagName.toLowerCase();
    if (SKIP_TAGS.has(tag)) {
      child.remove();
      continue;
    }
    sanitizeSvgAttributes(child);
    sanitizeSvgNode(child);
  }
}

function contourArea(points: number[]): number {
  let sum = 0;
  const n = points.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + n - 1) % n;
    const xi = points[i * 2]!,
      yi = points[i * 2 + 1]!;
    const xj = points[j * 2]!,
      yj = points[j * 2 + 1]!;
    sum += xj * yi - xi * yj;
  }
  return sum * 0.5;
}

function pointInContour(x: number, y: number, points: number[]): boolean {
  let inside = false;
  const n = points.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = points[i * 2]!,
      yi = points[i * 2 + 1]!;
    const xj = points[j * 2]!,
      yj = points[j * 2 + 1]!;
    if (
      yi > y !== yj > y &&
      x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-12) + xi
    ) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Decimate a dense sampled contour to roughly `maxEdge` spacing, keeping
 * sharp corners. The path sampler emits a point every few source units, so
 * this is what actually controls final geometry density.
 */
function resampleContour(points: number[], maxEdge: number): number[] {
  const n = points.length / 2;
  if (n < 3) return points.slice();
  const out: number[] = [points[0]!, points[1]!];
  let lastX = points[0]!;
  let lastY = points[1]!;
  let travelled = 0;
  const cornerCos = Math.cos(38 * DEG);

  for (let i = 1; i < n; i++) {
    const x = points[i * 2]!;
    const y = points[i * 2 + 1]!;
    travelled += Math.hypot(x - lastX, y - lastY);

    const prev = (i + n - 1) % n;
    const next = (i + 1) % n;
    const inX = x - points[prev * 2]!;
    const inY = y - points[prev * 2 + 1]!;
    const outX = points[next * 2]! - x;
    const outY = points[next * 2 + 1]! - y;
    const inLen = Math.hypot(inX, inY) || 1;
    const outLen = Math.hypot(outX, outY) || 1;
    const turn = (inX * outX + inY * outY) / (inLen * outLen);
    const sharp = turn < cornerCos;

    if (travelled >= maxEdge || sharp) {
      out.push(x, y);
      travelled = 0;
    }

    lastX = x;
    lastY = y;
  }

  // Drop a redundant closing point sitting on top of the first vertex.
  const m = out.length / 2;
  if (m > 3) {
    const lastIndex = (m - 1) * 2;
    if (
      Math.hypot(out[lastIndex]! - out[0]!, out[lastIndex + 1]! - out[1]!) <
      maxEdge * 0.5
    ) {
      out.length = lastIndex;
    }
  }

  return out;
}

function ensureOrientation(
  points: number[],
  counterClockwise: boolean,
): number[] {
  const area = contourArea(points);
  const isCCW = area > 0;
  if ((counterClockwise && !isCCW) || (!counterClockwise && isCCW)) {
    const out: number[] = [];
    const n = points.length / 2;
    for (let i = n - 1; i >= 0; i--)
      out.push(points[i * 2]!, points[i * 2 + 1]!);
    return out;
  }
  return points.slice();
}

interface ParsedSvg {
  contours: Contour[];
  /** Sanitized inline markup used for the static fallback. */
  markup: string;
}

function parseSvgDocument(markup: string): ParsedSvg {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error("Interactive3DSVG requires a browser environment.");
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(markup, "image/svg+xml");
  const parserError = doc.querySelector("parsererror");
  if (parserError) throw new Error("The supplied SVG could not be parsed.");
  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== "svg") {
    throw new Error("The supplied markup is not an SVG document.");
  }

  sanitizeSvgNode(root);
  const sanitizedMarkup = new XMLSerializer().serializeToString(root);

  const viewBox = (root.getAttribute("viewBox") ?? "")
    .split(/[\s,]+/)
    .map(Number)
    .filter((v) => Number.isFinite(v));
  const vbW =
    viewBox.length === 4
      ? viewBox[2]!
      : parseFloat(root.getAttribute("width") ?? "500") || 500;
  const vbH =
    viewBox.length === 4
      ? viewBox[3]!
      : parseFloat(root.getAttribute("height") ?? "500") || 500;
  const rootDiag = Math.hypot(vbW, vbH) || 500;

  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText =
    "position:fixed;left:-100000px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;contain:strict;";
  const liveSvg = document.importNode(root, true) as unknown as SVGSVGElement;
  liveSvg.setAttribute("width", String(vbW));
  liveSvg.setAttribute("height", String(vbH));
  host.appendChild(liveSvg);
  document.body.appendChild(host);

  const geometryTags = new Set([
    "path",
    "rect",
    "circle",
    "ellipse",
    "polygon",
    "polyline",
    "line",
  ]);

  try {
    const rootCtm = liveSvg.getCTM();
    const rootInv = rootCtm ? rootCtm.inverse() : new DOMMatrix();
    const spacing = Math.max(rootDiag / 1100, 0.02);
    const rawContours: number[][] = [];

    const sampleElement = (el: Element) => {
      const tag = el.tagName.toLowerCase();
      if (!geometryTags.has(tag) && tag !== "g" && tag !== "a" && tag !== "svg")
        return;
      if (tag === "g" || tag === "a" || tag === "svg") {
        for (const child of Array.from(el.children)) sampleElement(child);
        return;
      }

      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return;
      if (parseFloat(style.opacity || "1") <= 0.001) return;
      if (style.fill === "none") return;

      const geo = el as SVGGeometryElement;
      if (typeof geo.getTotalLength !== "function") return;
      let total = 0;
      try {
        total = geo.getTotalLength();
      } catch {
        return;
      }
      if (!Number.isFinite(total) || total <= 0.01) return;

      const ctm = geo.getCTM();
      if (!ctm) return;
      const matrix = rootInv.multiply(ctm);
      const count = clamp(Math.ceil(total / spacing), 24, 6000);
      const step = total / count;
      const jump = Math.max(spacing * 6, step * 8, rootDiag / 900);

      let current: number[] = [];
      let prevX = Number.NaN,
        prevY = Number.NaN;
      const flush = () => {
        if (current.length >= 6) {
          if (Math.abs(contourArea(current)) > rootDiag * rootDiag * 2e-7) {
            rawContours.push(current);
          }
        }
        current = [];
        prevX = Number.NaN;
        prevY = Number.NaN;
      };

      for (let i = 0; i < count; i++) {
        const point = geo.getPointAtLength(i * step);
        const tx = matrix.a * point.x + matrix.c * point.y + matrix.e;
        const ty = matrix.b * point.x + matrix.d * point.y + matrix.f;
        if (Number.isFinite(prevX)) {
          const d = Math.hypot(tx - prevX, ty - prevY);
          if (d > jump) flush();
          else if (d < spacing * 0.04) continue;
        }
        current.push(tx, ty);
        prevX = tx;
        prevY = ty;
      }
      flush();
    };

    sampleElement(liveSvg);

    if (rawContours.length === 0)
      throw new Error("The SVG contains no filled vector geometry.");

    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const contour of rawContours) {
      for (let i = 0; i < contour.length; i += 2) {
        minX = Math.min(minX, contour[i]!);
        maxX = Math.max(maxX, contour[i]!);
        minY = Math.min(minY, contour[i + 1]!);
        maxY = Math.max(maxY, contour[i + 1]!);
      }
    }
    const width = Math.max(maxX - minX, 1e-6);
    const height = Math.max(maxY - minY, 1e-6);
    const centerX = (minX + maxX) * 0.5;
    const centerY = (minY + maxY) * 0.5;
    const scale = 1.6 / Math.max(width, height);

    const contours: Contour[] = [];
    for (const raw of rawContours) {
      const points: number[] = [];
      for (let i = 0; i < raw.length; i += 2) {
        points.push(
          (raw[i]! - centerX) * scale,
          -(raw[i + 1]! - centerY) * scale,
        );
      }
      const area = contourArea(points);
      if (Math.abs(area) > 1e-7) contours.push({ points, area });
    }
    return { contours, markup: sanitizedMarkup };
  } finally {
    host.remove();
  }
}

/* =============================================================================
 * 5. TRIANGULATION (ear clipping with hole bridging)
 * ===========================================================================*/

class EarNode {
  i: number;
  x: number;
  y: number;
  prev: EarNode;
  next: EarNode;
  steiner = false;

  constructor(i: number, x: number, y: number) {
    this.i = i;
    this.x = x;
    this.y = y;
    this.prev = this;
    this.next = this;
  }
}

const earSign = (v: number) => (v > 0 ? 1 : v < 0 ? -1 : 0);
const earArea = (p: EarNode, q: EarNode, r: EarNode) =>
  (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y);

function earInsertNode(
  i: number,
  x: number,
  y: number,
  last: EarNode | null,
): EarNode {
  const node = new EarNode(i, x, y);
  if (!last) return node;
  node.next = last.next;
  node.prev = last;
  last.next.prev = node;
  last.next = node;
  return node;
}

function earRemoveNode(node: EarNode) {
  node.next.prev = node.prev;
  node.prev.next = node.next;
}

function earEquals(a: EarNode, b: EarNode) {
  return a.x === b.x && a.y === b.y;
}

function earSignedArea(
  data: number[],
  start: number,
  end: number,
  dim: number,
): number {
  let sum = 0;
  for (let i = start, j = end - dim; i < end; i += dim) {
    sum += (data[j]! - data[i]!) * (data[i + 1]! + data[j + 1]!);
    j = i;
  }
  return sum;
}

function earLinkedList(
  data: number[],
  start: number,
  end: number,
  dim: number,
  clockwise: boolean,
): EarNode | null {
  let last: EarNode | null = null;
  if (clockwise === earSignedArea(data, start, end, dim) > 0) {
    for (let i = start; i < end; i += dim)
      last = earInsertNode(i / dim, data[i]!, data[i + 1]!, last);
  } else {
    for (let i = end - dim; i >= start; i -= dim)
      last = earInsertNode(i / dim, data[i]!, data[i + 1]!, last);
  }
  if (last && earEquals(last, last.next)) {
    earRemoveNode(last);
    last = last.next;
  }
  return last;
}

function earPointInTriangle(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  px: number,
  py: number,
): boolean {
  return (
    (cx - px) * (ay - py) - (ax - px) * (cy - py) >= 0 &&
    (ax - px) * (by - py) - (bx - px) * (ay - py) >= 0 &&
    (bx - px) * (cy - py) - (cx - px) * (by - py) >= 0
  );
}

function earIsEar(ear: EarNode): boolean {
  const a = ear.prev;
  const b = ear;
  const c = ear.next;
  if (earArea(a, b, c) >= 0) return false;
  let p = ear.next.next;
  while (p !== ear.prev) {
    if (
      earPointInTriangle(a.x, a.y, b.x, b.y, c.x, c.y, p.x, p.y) &&
      earArea(p.prev, p, p.next) >= 0
    ) {
      return false;
    }
    p = p.next;
  }
  return true;
}

function earFilterPoints(
  start: EarNode | null,
  end?: EarNode | null,
): EarNode | null {
  if (!start) return start;
  let p = start;
  let e = end ?? start;
  let again: boolean;
  do {
    again = false;
    if (
      !p.steiner &&
      (earEquals(p, p.next) || earArea(p.prev, p, p.next) === 0)
    ) {
      earRemoveNode(p);
      p = e = p.prev;
      if (p === p.next) break;
      again = true;
    } else {
      p = p.next;
    }
  } while (again || p !== e);
  return e;
}

function earLocallyInside(a: EarNode, b: EarNode): boolean {
  return earArea(a.prev, a, a.next) < 0
    ? earArea(a, b, a.next) >= 0 && earArea(a, a.prev, b) >= 0
    : earArea(a, b, a.prev) < 0 || earArea(a, a.next, b) < 0;
}

function earSectorContainsSector(m: EarNode, p: EarNode): boolean {
  return earArea(m.prev, m, p.prev) < 0 && earArea(p.next, m, m.next) < 0;
}

function earOnSegment(p: EarNode, q: EarNode, r: EarNode): boolean {
  return (
    q.x <= Math.max(p.x, r.x) &&
    q.x >= Math.min(p.x, r.x) &&
    q.y <= Math.max(p.y, r.y) &&
    q.y >= Math.min(p.y, r.y)
  );
}

function earIntersects(
  p1: EarNode,
  q1: EarNode,
  p2: EarNode,
  q2: EarNode,
): boolean {
  const o1 = earSign(earArea(p1, q1, p2));
  const o2 = earSign(earArea(p1, q1, q2));
  const o3 = earSign(earArea(p2, q2, p1));
  const o4 = earSign(earArea(p2, q2, q1));
  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && earOnSegment(p1, p2, q1)) return true;
  if (o2 === 0 && earOnSegment(p1, q2, q1)) return true;
  if (o3 === 0 && earOnSegment(p2, p1, q2)) return true;
  if (o4 === 0 && earOnSegment(p2, q1, q2)) return true;
  return false;
}

function earIntersectsPolygon(a: EarNode, b: EarNode): boolean {
  let p = a;
  do {
    if (
      p.i !== a.i &&
      p.next.i !== a.i &&
      p.i !== b.i &&
      p.next.i !== b.i &&
      earIntersects(p, p.next, a, b)
    ) {
      return true;
    }
    p = p.next;
  } while (p !== a);
  return false;
}

function earMiddleInside(a: EarNode, b: EarNode): boolean {
  let p = a;
  let inside = false;
  const px = (a.x + b.x) / 2;
  const py = (a.y + b.y) / 2;
  do {
    if (
      p.y > py !== p.next.y > py &&
      p.next.y !== p.y &&
      px < ((p.next.x - p.x) * (py - p.y)) / (p.next.y - p.y) + p.x
    ) {
      inside = !inside;
    }
    p = p.next;
  } while (p !== a);
  return inside;
}

function earIsValidDiagonal(a: EarNode, b: EarNode): boolean {
  return (
    a.next.i !== b.i &&
    a.prev.i !== b.i &&
    !earIntersectsPolygon(a, b) &&
    ((earLocallyInside(a, b) &&
      earLocallyInside(b, a) &&
      earMiddleInside(a, b) &&
      (earArea(a.prev, a, b.prev) !== 0 || earArea(a, b.prev, b) !== 0)) ||
      (earEquals(a, b) &&
        earArea(a.prev, a, a.next) > 0 &&
        earArea(b.prev, b, b.next) > 0))
  );
}

function earSplitPolygon(a: EarNode, b: EarNode): EarNode {
  const a2 = new EarNode(a.i, a.x, a.y);
  const b2 = new EarNode(b.i, b.x, b.y);
  const an = a.next;
  const bp = b.prev;
  a.next = b;
  b.prev = a;
  a2.next = an;
  an.prev = a2;
  b2.next = a2;
  a2.prev = b2;
  bp.next = b2;
  b2.prev = bp;
  return b2;
}

function earCureLocalIntersections(
  start: EarNode,
  triangles: number[],
): EarNode | null {
  let p = start;
  do {
    const a = p.prev;
    const b = p.next.next;
    if (
      !earEquals(a, b) &&
      earIntersects(a, p, p.next, b) &&
      earLocallyInside(a, b) &&
      earLocallyInside(b, a)
    ) {
      triangles.push(a.i, p.i, b.i);
      earRemoveNode(p);
      earRemoveNode(p.next);
      p = start = b;
    }
    p = p.next;
  } while (p !== start);
  return earFilterPoints(p);
}

function earSplitEarcut(start: EarNode, triangles: number[]): void {
  let a: EarNode = start;
  do {
    let b = a.next.next;
    while (b !== a.prev) {
      if (a.i !== b.i && earIsValidDiagonal(a, b)) {
        let c: EarNode = earSplitPolygon(a, b);
        a = earFilterPoints(a, a.next) ?? a;
        c = earFilterPoints(c, c.next) ?? c;
        earLinked(a, triangles, 0);
        earLinked(c, triangles, 0);
        return;
      }
      b = b.next;
    }
    a = a.next;
  } while (a !== start);
}

function earLinked(
  ear: EarNode | null,
  triangles: number[],
  pass: number,
): void {
  if (!ear) return;
  let stop: EarNode = ear;
  let current: EarNode = ear;
  while (current.prev !== current.next) {
    const prev = current.prev;
    const next = current.next;
    if (earIsEar(current)) {
      triangles.push(prev.i, current.i, next.i);
      earRemoveNode(current);
      current = next.next;
      stop = next.next;
      continue;
    }
    current = next;
    if (current === stop) {
      if (!pass) earLinked(earFilterPoints(current), triangles, 1);
      else if (pass === 1) {
        const cured = earCureLocalIntersections(
          earFilterPoints(current) ?? current,
          triangles,
        );
        earLinked(cured, triangles, 2);
      } else if (pass === 2) {
        earSplitEarcut(current, triangles);
      }
      break;
    }
  }
}

function earLeftmost(start: EarNode): EarNode {
  let p = start;
  let leftmost = start;
  do {
    if (p.x < leftmost.x || (p.x === leftmost.x && p.y < leftmost.y))
      leftmost = p;
    p = p.next;
  } while (p !== start);
  return leftmost;
}

function earFindHoleBridge(hole: EarNode, outerNode: EarNode): EarNode | null {
  let p = outerNode;
  const hx = hole.x;
  const hy = hole.y;
  let qx = -Infinity;
  let m: EarNode | null = null;
  do {
    if (hy <= p.y && hy >= p.next.y && p.next.y !== p.y) {
      const x = p.x + ((hy - p.y) * (p.next.x - p.x)) / (p.next.y - p.y);
      if (x <= hx && x > qx) {
        qx = x;
        m = p.x < p.next.x ? p : p.next;
        if (x === hx) return m;
      }
    }
    p = p.next;
  } while (p !== outerNode);
  if (!m) return null;

  const stop = m;
  const mx = m.x;
  const my = m.y;
  let tanMin = Infinity;
  p = m;
  do {
    if (
      hx >= p.x &&
      p.x >= mx &&
      hx !== p.x &&
      earPointInTriangle(
        hy < my ? hx : qx,
        hy,
        mx,
        my,
        hy < my ? qx : hx,
        hy,
        p.x,
        p.y,
      )
    ) {
      const tan = Math.abs(hy - p.y) / (hx - p.x);
      if (
        earLocallyInside(p, hole) &&
        (tan < tanMin ||
          (tan === tanMin &&
            (p.x > m!.x || (p.x === m!.x && earSectorContainsSector(m!, p)))))
      ) {
        m = p;
        tanMin = tan;
      }
    }
    p = p.next;
  } while (p !== stop);
  return m;
}

function earEliminateHole(hole: EarNode, outerNode: EarNode): EarNode {
  const bridge = earFindHoleBridge(hole, outerNode);
  if (!bridge) return outerNode;
  const bridgeReverse = earSplitPolygon(bridge, hole);
  earFilterPoints(bridgeReverse, bridgeReverse.next);
  return earFilterPoints(bridge, bridge.next) ?? outerNode;
}

function earcut(data: number[], holeIndices: number[]): number[] {
  const hasHoles = holeIndices.length > 0;
  const outerLen = hasHoles ? holeIndices[0]! * 2 : data.length;
  let outerNode = earLinkedList(data, 0, outerLen, 2, true);
  const triangles: number[] = [];
  if (!outerNode || outerNode.next === outerNode.prev) return triangles;

  if (hasHoles) {
    const queue: EarNode[] = [];
    for (let i = 0; i < holeIndices.length; i++) {
      const start = holeIndices[i]! * 2;
      const end =
        i < holeIndices.length - 1 ? holeIndices[i + 1]! * 2 : data.length;
      const list = earLinkedList(data, start, end, 2, false);
      if (!list) continue;
      if (list === list.next) list.steiner = true;
      queue.push(earLeftmost(list));
    }
    queue.sort((a, b) => a.x - b.x || a.y - b.y);
    for (const hole of queue) outerNode = earEliminateHole(hole, outerNode);
  }

  earLinked(outerNode, triangles, 0);
  return triangles;
}

/* =============================================================================
 * 6. GEOMETRY CONSTRUCTION
 * ===========================================================================*/

interface ParticleData {
  positions: Float32Array;
  phases: Float32Array;
  sizes: Float32Array;
  count: number;
}

interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  edges: Float32Array;
  surfaces: Float32Array;
  count: number;
  radius: number;
  hitContours: number[][];
  particles: ParticleData;
}

interface ShapeGroup {
  outer: number[];
  holes: number[][];
}

function contourVertexNormal(
  points: number[],
  index: number,
): [number, number] {
  const n = points.length / 2;
  const iPrev = (index + n - 1) % n;
  const iNext = (index + 1) % n;
  const ax = points[index * 2]!,
    ay = points[index * 2 + 1]!;
  const px = points[iPrev * 2]!,
    py = points[iPrev * 2 + 1]!;
  const qx = points[iNext * 2]!,
    qy = points[iNext * 2 + 1]!;
  const d1x = ax - px,
    d1y = ay - py;
  const d2x = qx - ax,
    d2y = qy - ay;
  const l1 = Math.hypot(d1x, d1y) || 1;
  const l2 = Math.hypot(d2x, d2y) || 1;
  const n1x = d1y / l1,
    n1y = -d1x / l1;
  const n2x = d2y / l2,
    n2y = -d2x / l2;
  const nx = n1x + n2x,
    ny = n1y + n2y;
  const len = Math.hypot(nx, ny) || 1;
  return [nx / len, ny / len];
}

function insetContour(points: number[], bevel: number): number[] {
  if (bevel <= 1e-6) return points.slice();
  const out: number[] = [];
  const n = points.length / 2;
  for (let i = 0; i < n; i++) {
    const [nx, ny] = contourVertexNormal(points, i);
    out.push(points[i * 2]! - nx * bevel, points[i * 2 + 1]! - ny * bevel);
  }
  return out;
}

function buildShapeGroups(contours: Contour[]): ShapeGroup[] {
  const n = contours.length;
  const parent = new Array<number>(n).fill(-1);
  for (let i = 0; i < n; i++) {
    const probeX = contours[i]!.points[0]!;
    const probeY = contours[i]!.points[1]!;
    let best = -1;
    let bestArea = Infinity;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const cj = contours[j]!;
      const area = Math.abs(cj.area);
      if (area <= Math.abs(contours[i]!.area) + 1e-9 || area >= bestArea)
        continue;
      if (pointInContour(probeX, probeY, cj.points)) {
        best = j;
        bestArea = area;
      }
    }
    parent[i] = best;
  }

  const depth = new Array<number>(n).fill(0);
  const resolveDepth = (i: number, guard = 0): number => {
    if (guard > 32) return 0;
    const p = parent[i]!;
    if (p < 0) return 0;
    if (depth[i]! > 0) return depth[i]!;
    depth[i] = resolveDepth(p, guard + 1) + 1;
    return depth[i]!;
  };
  for (let i = 0; i < n; i++) resolveDepth(i);

  const groups: ShapeGroup[] = [];
  for (let i = 0; i < n; i++) {
    if (depth[i]! % 2 !== 0) continue;
    const holes: number[][] = [];
    for (let j = 0; j < n; j++) {
      if (parent[j] === i && depth[j]! === depth[i]! + 1)
        holes.push(contours[j]!.points);
    }
    groups.push({ outer: contours[i]!.points, holes });
  }
  return groups;
}

function splitMesh(points: number[], tris: number[], maxEdge: number) {
  const midpoint = new Map<string, number>();
  const nextPoints = points.slice();
  const getMid = (a: number, b: number): number => {
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const key = `${lo}:${hi}`;
    const cached = midpoint.get(key);
    if (cached !== undefined) return cached;
    const ax = nextPoints[a * 2]!,
      ay = nextPoints[a * 2 + 1]!;
    const bx = nextPoints[b * 2]!,
      by = nextPoints[b * 2 + 1]!;
    const index = nextPoints.length / 2;
    nextPoints.push((ax + bx) * 0.5, (ay + by) * 0.5);
    midpoint.set(key, index);
    return index;
  };

  const out: number[] = [];
  const limit = maxEdge * 1.001;
  for (let t = 0; t < tris.length; t += 3) {
    const a = tris[t]!,
      b = tris[t + 1]!,
      c = tris[t + 2]!;
    const abLen = Math.hypot(
      points[b * 2]! - points[a * 2]!,
      points[b * 2 + 1]! - points[a * 2 + 1]!,
    );
    const bcLen = Math.hypot(
      points[c * 2]! - points[b * 2]!,
      points[c * 2 + 1]! - points[b * 2 + 1]!,
    );
    const caLen = Math.hypot(
      points[a * 2]! - points[c * 2]!,
      points[a * 2 + 1]! - points[c * 2 + 1]!,
    );
    const splitAB = abLen > limit;
    const splitBC = bcLen > limit;
    const splitCA = caLen > limit;
    const count = Number(splitAB) + Number(splitBC) + Number(splitCA);
    if (count === 0) {
      out.push(a, b, c);
      continue;
    }
    const mAB = splitAB ? getMid(a, b) : -1;
    const mBC = splitBC ? getMid(b, c) : -1;
    const mCA = splitCA ? getMid(c, a) : -1;
    if (count === 1) {
      if (splitAB) {
        out.push(a, mAB, c, mAB, b, c);
      } else if (splitBC) {
        out.push(b, mBC, a, mBC, c, a);
      } else {
        out.push(c, mCA, b, mCA, a, b);
      }
    } else if (count === 2) {
      if (!splitCA) {
        out.push(mAB, b, mBC, a, mAB, mBC, a, mBC, c);
      } else if (!splitAB) {
        out.push(mBC, c, mCA, a, mBC, mCA, a, mCA, b);
      } else {
        out.push(mCA, a, mAB, b, mCA, mAB, b, mBC, mCA);
      }
    } else {
      out.push(a, mAB, mCA, mAB, b, mBC, mCA, mBC, c, mAB, mBC, mCA);
    }
  }
  return { points: nextPoints, tris: out };
}

function buildMesh(
  contours: Contour[],
  depth: number,
  bevelSize: number,
  quality: RenderQuality,
  particleCount: number,
  enableParticles: boolean,
): MeshData {
  const maxEdge = MAX_EDGE[quality];
  const resampled: Contour[] = contours.map((contour) => {
    const points = resampleContour(contour.points, maxEdge * 0.96);
    return { points, area: contourArea(points) };
  });
  const groups = buildShapeGroups(resampled);

  const positions: number[] = [];
  const normals: number[] = [];
  const edges: number[] = [];
  // Surface IDs shared with the mesh shaders: bevel -1, wall 0, front 1, back 2.
  const surfaces: number[] = [];
  let radius = 0.001;

  const halfDepth = depth * 0.5;
  const bevel = Math.max(0, Math.min(bevelSize, Math.min(depth * 0.45, 0.04)));

  const addVertex = (
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    edge: number,
    surface: number,
  ) => {
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(z) ||
      !Number.isFinite(nx) ||
      !Number.isFinite(ny) ||
      !Number.isFinite(nz)
    ) {
      return;
    }
    positions.push(x, y, z);
    normals.push(nx, ny, nz);
    edges.push(edge);
    surfaces.push(surface);
    radius = Math.max(radius, Math.hypot(x, y, z));
  };

  const emitQuad = (
    a: Vec3,
    b: Vec3,
    c: Vec3,
    d: Vec3,
    desired: Vec3,
    edge: number,
    surface: number,
  ) => {
    const e1: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const e2: Vec3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let nx = e1[1] * e2[2] - e1[2] * e2[1];
    let ny = e1[2] * e2[0] - e1[0] * e2[2];
    let nz = e1[0] * e2[1] - e1[1] * e2[0];
    const flip = nx * desired[0] + ny * desired[1] + nz * desired[2] < 0;
    if (flip) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    const tri = flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d];
    for (const p of tri) addVertex(p[0], p[1], p[2], nx, ny, nz, edge, surface);
  };

  // Front and back faces from the inset contours.
  for (const group of groups) {
    const faceOuter = insetContour(group.outer, bevel);
    const faceHoles = group.holes.map((hole) => insetContour(hole, bevel));
    const outer = ensureOrientation(faceOuter, true);
    const holes = faceHoles.map((hole) => ensureOrientation(hole, false));

    const data = outer.slice();
    const holeIndices: number[] = [];
    for (const hole of holes) {
      holeIndices.push(data.length / 2);
      for (let i = 0; i < hole.length; i++) data.push(hole[i]!);
    }

    let tris = earcut(data, holeIndices);
    let points = data;
    const passes = SUBDIVISION_PASSES[quality];
    for (let pass = 0; pass < passes; pass++) {
      const next = splitMesh(points, tris, maxEdge);
      points = next.points;
      tris = next.tris;
    }

    // Subdivision creates new vertices on straight edges. Measure to
    // segments so those vertices stay pinned to the chamfer during flow.
    const boundaries = [outer, ...holes];
    const distances: number[] = [];
    const edgeDistance = (index: number): number => {
      if (distances[index] !== undefined) return distances[index];
      const x = points[index * 2]!;
      const y = points[index * 2 + 1]!;
      let best = 0.2 ** 2;
      for (const ring of boundaries) {
        for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
          const ax = ring[j]!,
            ay = ring[j + 1]!;
          const dx = ring[i]! - ax,
            dy = ring[i + 1]! - ay;
          const t = clamp(
            ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1),
            0,
            1,
          );
          best = Math.min(
            best,
            (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2,
          );
        }
      }
      distances[index] = Math.sqrt(best);
      return distances[index];
    };

    const pointCount = points.length / 2;
    for (let t = 0; t < tris.length; t += 3) {
      const a = tris[t]!,
        b = tris[t + 1]!,
        c = tris[t + 2]!;
      if (
        !Number.isInteger(a) ||
        !Number.isInteger(b) ||
        !Number.isInteger(c) ||
        a < 0 ||
        b < 0 ||
        c < 0 ||
        a >= pointCount ||
        b >= pointCount ||
        c >= pointCount
      ) {
        continue;
      }
      addVertex(
        points[a * 2]!,
        points[a * 2 + 1]!,
        halfDepth,
        0,
        0,
        1,
        edgeDistance(a),
        1,
      );
      addVertex(
        points[b * 2]!,
        points[b * 2 + 1]!,
        halfDepth,
        0,
        0,
        1,
        edgeDistance(b),
        1,
      );
      addVertex(
        points[c * 2]!,
        points[c * 2 + 1]!,
        halfDepth,
        0,
        0,
        1,
        edgeDistance(c),
        1,
      );
      addVertex(
        points[a * 2]!,
        points[a * 2 + 1]!,
        -halfDepth,
        0,
        0,
        -1,
        edgeDistance(a),
        2,
      );
      addVertex(
        points[c * 2]!,
        points[c * 2 + 1]!,
        -halfDepth,
        0,
        0,
        -1,
        edgeDistance(c),
        2,
      );
      addVertex(
        points[b * 2]!,
        points[b * 2 + 1]!,
        -halfDepth,
        0,
        0,
        -1,
        edgeDistance(b),
        2,
      );
    }
  }

  // Sidewalls and chamfers.
  for (const contour of resampled) {
    const points =
      contour.area >= 0
        ? ensureOrientation(contour.points, true)
        : ensureOrientation(contour.points, false);
    const n = points.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = points[i * 2]!,
        ay = points[i * 2 + 1]!;
      const bx = points[j * 2]!,
        by = points[j * 2 + 1]!;
      const [nax, nay] = contourVertexNormal(points, i);
      const [nbx, nby] = contourVertexNormal(points, j);
      const outerZ = bevel > 0 ? halfDepth - bevel : halfDepth;
      const innerZ = halfDepth;
      const backOuterZ = bevel > 0 ? -halfDepth + bevel : -halfDepth;
      const backInnerZ = -halfDepth;

      const fi: Vec3 = [ax - nax * bevel, ay - nay * bevel, innerZ];
      const fj: Vec3 = [bx - nbx * bevel, by - nby * bevel, innerZ];
      const foi: Vec3 = [ax, ay, outerZ];
      const foj: Vec3 = [bx, by, outerZ];
      const boi: Vec3 = [ax, ay, backOuterZ];
      const boj: Vec3 = [bx, by, backOuterZ];
      const bi: Vec3 = [ax - nax * bevel, ay - nay * bevel, backInnerZ];
      const bj: Vec3 = [bx - nbx * bevel, by - nby * bevel, backInnerZ];
      const outward: Vec3 = [nax + nbx, nay + nby, 0];

      if (bevel > 0) {
        emitQuad(fi, foi, foj, fj, [outward[0], outward[1], 1], 0, -1);
        emitQuad(bi, boi, boj, bj, [outward[0], outward[1], -1], 0, -1);
      }
      emitQuad(foi, boi, boj, foj, outward, 0, 0);
    }
  }

  // Subtle particle field, biased to the interior of the silhouette.
  const particlePositions: number[] = [];
  const particlePhases: number[] = [];
  const particleSizes: number[] = [];
  if (enableParticles && particleCount > 0) {
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const contour of contours) {
      for (let i = 0; i < contour.points.length; i += 2) {
        minX = Math.min(minX, contour.points[i]!);
        maxX = Math.max(maxX, contour.points[i]!);
        minY = Math.min(minY, contour.points[i + 1]!);
        maxY = Math.max(maxY, contour.points[i + 1]!);
      }
    }
    const insideLogo = (x: number, y: number) => {
      for (const contour of contours) {
        if (pointInContour(x, y, contour.points)) return true;
      }
      return false;
    };
    const limit =
      quality === "light" ? Math.min(particleCount, 140) : particleCount;
    let attempts = 0;
    while (particlePositions.length / 3 < limit && attempts < limit * 30) {
      attempts++;
      const x = lerp(minX, maxX, Math.random());
      const y = lerp(minY, maxY, Math.random());
      if (!insideLogo(x, y) && Math.random() > 0.12) continue;
      particlePositions.push(x, y, lerp(-halfDepth, halfDepth, Math.random()));
      particlePhases.push(Math.random() * TAU);
      particleSizes.push(lerp(0.6, 1.8, Math.random()));
    }
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    edges: new Float32Array(edges),
    surfaces: new Float32Array(surfaces),
    count: positions.length / 3,
    radius,
    hitContours: contours.map((c) => c.points),
    particles: {
      positions: new Float32Array(particlePositions),
      phases: new Float32Array(particlePhases),
      sizes: new Float32Array(particleSizes),
      count: particlePhases.length,
    },
  };
}

/* =============================================================================
 * 7. SHADERS
 * ===========================================================================*/

const NOISE_GLSL = `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
    i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

float fbm(vec3 p) {
  float f = 0.0;
  float amp = 0.52;
  f += amp * snoise(p); p = p * 2.03 + vec3(1.7, -2.1, 0.9); amp *= 0.5;
  f += amp * snoise(p); p = p * 2.01 + vec3(-1.1, 2.4, 0.4); amp *= 0.5;
  f += amp * snoise(p); p = p * 2.05 + vec3(0.6, -1.6, 2.2); amp *= 0.5;
  f += amp * snoise(p); p = p * 2.02 + vec3(2.3, 1.2, -1.7); amp *= 0.5;
  f += amp * snoise(p);
  return f / 0.98;
}
`;

const MESH_VERT = `#version 300 es
precision highp float;
precision highp int;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aEdge;
layout(location = 3) in float aSurface;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform vec3 uCameraPos;
uniform float uTime;
uniform float uFlowIntensity;
uniform float uFlowSpeed;
uniform float uRippleStrength;
uniform float uRippleFrequency;
uniform int uRippleCount;
uniform vec4 uRipples[8];
uniform float uReducedMotion;

out vec3 vWorldPos;
out vec3 vNormalW;
out vec3 vLocalPos;
out float vEdge;
out float vSurface;
out float vFlow;
out vec3 vViewDir;

${NOISE_GLSL}

void main() {
  vec3 p = aPosition;
  vec3 n = normalize(aNormal);
  float face = step(0.5, aSurface);
  float edgeWeight = smoothstep(0.0, 0.17, aEdge) * face;
  float motion = 1.0 - uReducedMotion * 0.85;
  float t = uTime * max(uFlowSpeed, 0.001);

  float n1 = fbm(p * 2.35 + vec3(t * 0.71, -t * 0.43, t * 0.32));
  float n2 = fbm(p * 5.2 + vec3(-t * 0.29, t * 0.51, -t * 0.26));
  float directional = sin(p.y * 7.0 + p.x * 3.0 + t * 1.55) * 0.32
    + sin(p.x * 12.0 - p.y * 4.7 - t * 2.15) * 0.16;
  float ambient = (n1 * 0.95 + n2 * 0.48 + directional) * uFlowIntensity;

  float ripple = 0.0;
  for (int i = 0; i < 8; i++) {
    if (i >= uRippleCount) break;
    vec4 r = uRipples[i];
    float d = distance(aPosition.xy, r.xy);
    float spatial = exp(-d * 3.1);
    float temporal = exp(-r.z * 1.85);
    float wave = sin(d * uRippleFrequency - r.z * 8.5);
    ripple += wave * spatial * temporal * r.w;
  }

  p += n * (ambient * 0.28 + ripple * uRippleStrength * 0.62) * edgeWeight * motion;

  vec4 world = uModel * vec4(p, 1.0);
  vWorldPos = world.xyz;
  vNormalW = normalize(mat3(uModel) * n);
  vLocalPos = aPosition;
  vEdge = aEdge;
  vSurface = aSurface;
  vFlow = n1 * 0.7 + n2 * 0.3 + ripple * 0.42;
  vViewDir = normalize(uCameraPos - world.xyz);
  gl_Position = uViewProj * world;
}
`;

const MESH_FRAG = `#version 300 es
precision highp float;
precision highp int;

in vec3 vWorldPos;
in vec3 vNormalW;
in vec3 vLocalPos;
in float vEdge;
in float vSurface;
in float vFlow;
in vec3 vViewDir;

uniform vec3 uBaseTint;
uniform float uOpacity;
uniform float uIridescence;
uniform float uIridescenceSpeed;
uniform float uTime;
uniform float uSurfaceGrain;
uniform float uOutlineIntensity;
uniform vec3 uOutlineColor;
uniform float uRippleStrength;
uniform float uRippleFrequency;
uniform int uRippleCount;
uniform vec4 uRipples[8];

out vec4 outColor;

${NOISE_GLSL}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

vec3 spectrum(float t) {
  t = fract(t);
  // Cyan -> magenta -> indigo: a holographic range rather than a full rainbow.
  float k = t * 3.0;
  vec3 c0 = vec3(0.05, 0.98, 0.64);
  vec3 c1 = vec3(1.0, 0.06, 0.58);
  vec3 c2 = vec3(0.08, 0.26, 1.0);
  if (k < 1.0) return mix(c0, c1, smoothstep(0.0, 1.0, k));
  if (k < 2.0) return mix(c1, c2, smoothstep(0.0, 1.0, k - 1.0));
  return mix(c2, c0, smoothstep(0.0, 1.0, k - 2.0));
}

void main() {
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(vViewDir);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.2);
  float face = step(0.5, vSurface);
  float t = uTime * uIridescenceSpeed;
  vec3 p = vLocalPos * 2.2;
  float cloud = fbm(p + vec3(t * 0.19, -t * 0.13, t * 0.27));
  float film = snoise(p * 1.7 + cloud + vec3(0.0, t * 0.3, 0.0));
  vec3 irid = spectrum(film * 0.55 + vFlow * 0.4 + fresnel + t * 0.08);
  float ripple = 0.0;
  for (int i = 0; i < uRippleCount; i++) {
    vec4 r = uRipples[i];
    float d = distance(vLocalPos.xy, r.xy);
    ripple += sin(d * uRippleFrequency - r.z * 8.5) * exp(-d * 3.4 - r.z * 2.0) * r.w;
  }
  float veil = smoothstep(0.02, 0.65, cloud + film * 0.28);
  vec3 glass = uBaseTint * 0.45 + irid * uIridescence * (0.012 + veil * 0.24 + abs(ripple) * uRippleStrength * 4.0);

  // Independent RGB grains on both panes. Anchor them to the object so
  // their parallax follows the extrusion as it turns.
  vec2 uv = vLocalPos.xy + vLocalPos.z * vec2(0.61, 0.38);
  vec2 cell = floor(uv * 245.0);
  vec3 grain = vec3(hash21(cell), hash21(cell + 17.3), hash21(cell + 51.8));
  vec3 sparks = pow(grain, vec3(11.0));
  float scan = 0.5 + 0.5 * cos(vLocalPos.y * 640.0 + film * 2.0);
  glass += sparks * uSurfaceGrain * (7.0 + 7.0 * scan) * (1.0 + veil) * mix(0.35, 1.0, face);

  // Trace both rims, leaving the space between them optically thin.
  float rim = face * (1.0 - smoothstep(0.0, 0.014, vEdge));
  float bevel = step(0.5, -vSurface);
  float bands = pow(0.5 + 0.5 * cos(vLocalPos.z * 142.0), 6.0);
  float wall = (1.0 - face) * (0.016 + bands * 0.09 + fresnel * 0.19);
  float contour = (rim + bevel * 1.8) * uOutlineIntensity;
  glass += (wall + contour) * (0.77 + scan) * (irid * uIridescence + uOutlineColor);
  // Keep the rear contour visible through overlapping walls.
  float alpha = uOpacity * clamp(0.18 + veil * 0.12 + wall + contour, 0.0, 1.0);
  vec3 emission = glass * uOpacity * (0.44 + contour * 0.5);
  outColor = vec4(emission, alpha);
}
`;

const PARTICLE_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in float aPhase;
layout(location = 2) in float aSize;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform vec3 uCameraPos;
uniform float uTime;
uniform float uFlowSpeed;
uniform float uPixelRatio;

out float vPhase;
out vec3 vViewDir;
out float vDepth;

${NOISE_GLSL}

void main() {
  vec3 p = aPosition;
  float t = uTime * max(uFlowSpeed, 0.001);
  float drift = snoise(p * 4.0 + vec3(t * 0.35 + aPhase, -t * 0.27, aPhase * 0.5));
  p.x += sin(t * 0.7 + aPhase) * 0.012 + drift * 0.006;
  p.y += cos(t * 0.53 + aPhase * 1.7) * 0.01;
  p.z += drift * 0.02;
  vec4 world = uModel * vec4(p, 1.0);
  vPhase = aPhase;
  vViewDir = normalize(uCameraPos - world.xyz);
  vDepth = length(uCameraPos - world.xyz);
  gl_Position = uViewProj * world;
  gl_PointSize = clamp(aSize * uPixelRatio * (3.0 / max(vDepth, 0.6)), 1.0, 3.6);
}
`;

const PARTICLE_FRAG = `#version 300 es
precision highp float;
in float vPhase;
in vec3 vViewDir;
in float vDepth;
uniform float uTime;
uniform float uParticleOpacity;
uniform float uIridescence;
out vec4 outColor;

vec3 spectrum(float t) {
  t = fract(t);
  vec3 c = 0.5 + 0.5 * cos(6.28318530718 * (t + vec3(0.0, 0.31, 0.63)));
  return pow(max(c, 0.0), vec3(0.82));
}

void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p);
  if (d > 0.5) discard;
  float soft = smoothstep(0.5, 0.0, d);
  float t = fract(vPhase * 0.159 + uTime * 0.045);
  vec3 col = spectrum(t) * 0.75 + vec3(0.2);
  float alpha = soft * uParticleOpacity * (0.25 + 0.75 * smoothstep(0.0, 0.5, soft)) * uIridescence;
  outColor = vec4(col * alpha, alpha);
}
`;

const QUAD_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const BRIGHT_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
uniform float uThreshold;
out vec4 outColor;
void main() {
  vec4 c = texture(uScene, vUv);
  float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
  float mask = smoothstep(uThreshold, uThreshold + 0.32, l);
  outColor = vec4(c.rgb * mask, mask);
}
`;

const BLUR_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTexture;
uniform vec2 uTexel;
uniform vec2 uDirection;
uniform float uRadius;
out vec4 outColor;
void main() {
  float weights[5] = float[5](0.2270270270, 0.1945945946, 0.1216216216, 0.0540540541, 0.0162162162);
  vec4 sum = texture(uTexture, vUv) * weights[0];
  for (int i = 1; i < 5; i++) {
    vec2 offset = uDirection * uTexel * float(i) * uRadius;
    sum += texture(uTexture, vUv + offset) * weights[i];
    sum += texture(uTexture, vUv - offset) * weights[i];
  }
  outColor = sum;
}
`;

const COMPOSITE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uResolution;
uniform float uAberrationPx;
uniform float uBloomIntensity;
uniform float uTransparent;
out vec4 outColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 texel = 1.0 / max(uResolution, vec2(1.0));
  vec2 dir = normalize(vUv - 0.5 + vec2(0.0001));
  vec2 offset = (dir * 0.7 + vec2(1.0, 0.0) * 0.3) * uAberrationPx * texel;
  // Stagger the colour separation slightly between scanlines.
  float jitter = hash21(vec2(floor(gl_FragCoord.y), 3.7)) - 0.5;
  offset.x += jitter * uAberrationPx * texel.x;
  vec4 center = texture(uScene, vUv);
  vec4 red = texture(uScene, vUv + offset);
  vec4 blue = texture(uScene, vUv - offset);
  vec3 col = vec3(red.r, center.g, blue.b);
  float alpha = center.a;
  col += texture(uBloom, vUv).rgb * uBloomIntensity;
  col += (hash21(gl_FragCoord.xy + 17.0) - 0.5) / 255.0;
  if (uTransparent < 0.5) alpha = 1.0;
  outColor = vec4(col, clamp(alpha, 0.0, 1.0));
}
`;

/* =============================================================================
 * 8. RENDER CONFIGURATION
 * ===========================================================================*/

interface ResolvedConfig {
  transparentBackground: boolean;
  backgroundColor: Vec3;
  scale: number;
  depth: number;
  bevelSize: number;
  restingTilt: [number, number, number];
  baseTint: Vec3;
  opacity: number;
  surfaceGrain: number;
  iridescence: number;
  iridescenceSpeed: number;
  glowIntensity: number;
  glowSpread: number;
  chromaticAberration: number;
  showOutline: boolean;
  outlineColor: Vec3;
  outlineIntensity: number;
  flowIntensity: number;
  flowSpeed: number;
  rippleStrength: number;
  rippleFrequency: number;
  autoRotate: boolean;
  spinRate: number;
  enableHover: boolean;
  enableDrag: boolean;
  hoverSensitivity: number;
  dragSensitivity: number;
  damping: number;
  dragFriction: number;
  enableParticles: boolean;
  particleCount: number;
  particleOpacity: number;
  quality: RenderQuality;
  maxDpr: number;
  pauseWhenOffscreen: boolean;
  staticMode: boolean;
  reducedMotion: boolean;
}

function resolveConfig(
  props: Interactive3DSVGProps,
  systemReducedMotion: boolean,
): ResolvedConfig {
  const reducedMotion =
    (props.respectReducedMotion ?? true) && systemReducedMotion;
  return {
    transparentBackground: props.transparentBackground ?? false,
    backgroundColor: hexToRgb(props.backgroundColor ?? "#000000"),
    scale: clamp(props.scale ?? 1, 0.15, 6),
    depth: clamp(props.depth ?? 0.32, 0.01, 0.6),
    bevelSize: clamp(props.bevelSize ?? 0.006, 0, 0.04),
    restingTilt: props.restingTilt ?? [-3, 10, 4],
    baseTint: hexToRgb(props.baseTint ?? "#8C8CA5"),
    opacity: clamp(props.opacity ?? 0.72, 0, 1),
    surfaceGrain: clamp(props.surfaceGrain ?? 0.07, 0, 1),
    iridescence: clamp(props.iridescence ?? 0.85, 0, 2),
    iridescenceSpeed: clamp(props.iridescenceSpeed ?? 0.35, 0, 4),
    glowIntensity: clamp(props.glowIntensity ?? 0.18, 0, 1),
    glowSpread: clamp(props.glowSpread ?? 0.25, 0, 1),
    chromaticAberration: clamp(props.chromaticAberration ?? 0.3, 0, 1),
    showOutline: props.showOutline ?? true,
    outlineColor: hexToRgb(props.outlineColor ?? "#8FE9FF"),
    outlineIntensity: clamp(props.outlineIntensity ?? 0.4, 0, 1),
    flowIntensity: clamp(props.flowIntensity ?? 0.18, 0, 1),
    flowSpeed: clamp(props.flowSpeed ?? 0.4, 0, 4),
    rippleStrength: clamp(props.rippleStrength ?? 0.12, 0, 1),
    rippleFrequency: clamp(props.rippleFrequency ?? 10, 0.5, 60),
    autoRotate: (props.autoRotate ?? true) && !reducedMotion,
    spinRate: props.spinRate ?? 0.35,
    enableHover: (props.enableHover ?? true) && !reducedMotion,
    enableDrag: props.enableDrag ?? true,
    hoverSensitivity: clamp(props.hoverSensitivity ?? 0.4, 0, 2),
    dragSensitivity: clamp(props.dragSensitivity ?? 1, 0, 3),
    damping: clamp(props.damping ?? 6, 0.1, 40),
    dragFriction: clamp(props.dragFriction ?? 2.4, 0.1, 30),
    enableParticles: props.enableParticles ?? true,
    particleCount: Math.max(0, Math.floor(props.particleCount ?? 300)),
    particleOpacity: clamp(props.particleOpacity ?? 0.15, 0, 1),
    quality: props.quality ?? "high",
    maxDpr: clamp(props.maxDpr ?? 2, 0.5, 4),
    pauseWhenOffscreen: props.pauseWhenOffscreen ?? true,
    staticMode: props.staticMode ?? false,
    reducedMotion,
  };
}

/* =============================================================================
 * 9. WEBGL HELPERS
 * ===========================================================================*/

type UniformMap = Record<string, WebGLUniformLocation | null>;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Unable to allocate a WebGL shader.");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? "Unknown shader error";
    gl.deleteShader(shader);
    throw new Error(`Shader compilation failed: ${log}`);
  }
  return shader;
}

function createProgram(
  gl: WebGL2RenderingContext,
  vertexSource: string,
  fragmentSource: string,
): WebGLProgram {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (!program) throw new Error("Unable to allocate a WebGL program.");
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) ?? "Unknown link error";
    gl.deleteProgram(program);
    throw new Error(`Program link failed: ${log}`);
  }
  return program;
}

function getUniforms(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  names: string[],
): UniformMap {
  const map: UniformMap = {};
  for (const name of names) map[name] = gl.getUniformLocation(program, name);
  return map;
}

function createTexture(
  gl: WebGL2RenderingContext,
  width: number,
  height: number,
): WebGLTexture {
  const texture = gl.createTexture();
  if (!texture) throw new Error("Unable to allocate a WebGL texture.");
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA8,
    width,
    height,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null,
  );
  return texture;
}

interface QuadTarget {
  fbo: WebGLFramebuffer;
  texture: WebGLTexture;
  width: number;
  height: number;
}

function createQuadTarget(
  gl: WebGL2RenderingContext,
  width: number,
  height: number,
): QuadTarget {
  const texture = createTexture(gl, width, height);
  const fbo = gl.createFramebuffer();
  if (!fbo) throw new Error("Unable to allocate a WebGL framebuffer.");
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    texture,
    0,
  );
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error(`Framebuffer is incomplete (0x${status.toString(16)}).`);
  }
  return { fbo, texture, width, height };
}

/* =============================================================================
 * 10. RENDERER
 * ===========================================================================*/

const MESH_UNIFORMS = [
  "uModel",
  "uViewProj",
  "uCameraPos",
  "uTime",
  "uFlowIntensity",
  "uFlowSpeed",
  "uRippleStrength",
  "uRippleFrequency",
  "uRippleCount",
  "uRipples[0]",
  "uReducedMotion",
  "uBaseTint",
  "uOpacity",
  "uIridescence",
  "uIridescenceSpeed",
  "uSurfaceGrain",
  "uOutlineIntensity",
  "uOutlineColor",
];
const PARTICLE_UNIFORMS = [
  "uModel",
  "uViewProj",
  "uCameraPos",
  "uTime",
  "uFlowSpeed",
  "uPixelRatio",
  "uParticleOpacity",
  "uIridescence",
];
const BRIGHT_UNIFORMS = ["uScene", "uThreshold"];
const BLUR_UNIFORMS = ["uTexture", "uTexel", "uDirection", "uRadius"];
const COMPOSITE_UNIFORMS = [
  "uScene",
  "uBloom",
  "uResolution",
  "uAberrationPx",
  "uBloomIntensity",
  "uTransparent",
];

class HologramRenderer {
  config: ResolvedConfig;
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private disposed = false;

  private mesh: MeshData | null = null;
  private meshVao: WebGLVertexArrayObject | null = null;
  private meshBuffers: WebGLBuffer[] = [];
  private particleVao: WebGLVertexArrayObject | null = null;
  private particleBuffers: WebGLBuffer[] = [];

  private readonly meshProgram: WebGLProgram;
  private readonly particleProgram: WebGLProgram;
  private readonly brightProgram: WebGLProgram;
  private readonly blurProgram: WebGLProgram;
  private readonly compositeProgram: WebGLProgram;
  private readonly meshUniforms: UniformMap;
  private readonly particleUniforms: UniformMap;
  private readonly brightUniforms: UniformMap;
  private readonly blurUniforms: UniformMap;
  private readonly compositeUniforms: UniformMap;

  private quadVao: WebGLVertexArrayObject | null = null;
  private quadBuffer: WebGLBuffer | null = null;

  private sceneTarget: QuadTarget | null = null;
  private msaaFbo: WebGLFramebuffer | null = null;
  private msaaColor: WebGLRenderbuffer | null = null;
  private bloomA: QuadTarget | null = null;
  private bloomB: QuadTarget | null = null;
  private samples = 0;
  private targetQuality: RenderQuality | null = null;

  private width = 1;
  private height = 1;
  private aspect = 1;
  private dpr = 1;
  private camDist = 5;
  private proj: Mat4 = mat4Perspective(FOV, 1, 0.1, 50);
  private viewProj: Mat4 = new Float32Array(16);
  private modelMatrix: Mat4 = new Float32Array(16);
  private modelQuat: Quat = quatIdentity();
  private lastTime = 0;

  private orientation: Quat = quatNormalize(
    quatMultiply(
      quatFromAxisAngle([0, 1, 0], -0.16),
      quatFromAxisAngle([1, 0, 0], 0.035),
    ),
  );
  private hover: Quat = quatIdentity();
  private sway: Quat = quatIdentity();
  private swayTime = 0;
  private dragging = false;
  private pointerInside = false;
  private pointerX = 0;
  private pointerY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lastPointerTime = 0;
  private lastRippleTime = 0;
  private dragVelX = 0;
  private dragVelY = 0;
  private ripples: Array<{
    x: number;
    y: number;
    age: number;
    strength: number;
  }> = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("WebGL2 is not available in this browser.");
    this.gl = gl;
    this.config = resolveConfig({}, false);

    this.meshProgram = createProgram(gl, MESH_VERT, MESH_FRAG);
    this.particleProgram = createProgram(gl, PARTICLE_VERT, PARTICLE_FRAG);
    this.brightProgram = createProgram(gl, QUAD_VERT, BRIGHT_FRAG);
    this.blurProgram = createProgram(gl, QUAD_VERT, BLUR_FRAG);
    this.compositeProgram = createProgram(gl, QUAD_VERT, COMPOSITE_FRAG);
    this.meshUniforms = getUniforms(gl, this.meshProgram, MESH_UNIFORMS);
    this.particleUniforms = getUniforms(
      gl,
      this.particleProgram,
      PARTICLE_UNIFORMS,
    );
    this.brightUniforms = getUniforms(gl, this.brightProgram, BRIGHT_UNIFORMS);
    this.blurUniforms = getUniforms(gl, this.blurProgram, BLUR_UNIFORMS);
    this.compositeUniforms = getUniforms(
      gl,
      this.compositeProgram,
      COMPOSITE_UNIFORMS,
    );

    this.quadBuffer = gl.createBuffer();
    this.quadVao = gl.createVertexArray();
    if (!this.quadBuffer || !this.quadVao)
      throw new Error("Unable to allocate the quad geometry.");
    gl.bindVertexArray(this.quadVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerUp);
    this.canvas.addEventListener("pointercancel", this.onPointerUp);
    this.canvas.addEventListener("pointerleave", this.onPointerLeave);
    this.canvas.addEventListener("contextmenu", this.onContextMenu);
    this.canvas.style.cursor = this.config.enableDrag ? "grab" : "default";
  }

  setConfig(config: ResolvedConfig) {
    this.config = config;
    this.canvas.style.cursor = config.enableDrag
      ? this.dragging
        ? "grabbing"
        : "grab"
      : "default";
    if (config.staticMode || config.reducedMotion) {
      this.dragVelX = 0;
      this.dragVelY = 0;
      this.ripples = [];
    }
    this.requestStaticFrame();
  }

  renderOnce() {
    if (!this.disposed) this.render(performance.now() / 1000, 0);
  }

  setGeometry(mesh: MeshData) {
    const gl = this.gl;
    this.mesh = mesh;
    this.orientation = quatNormalize(
      quatMultiply(
        quatFromAxisAngle([0, 1, 0], -0.16),
        quatFromAxisAngle([1, 0, 0], 0.035),
      ),
    );
    this.hover = quatIdentity();
    this.sway = quatIdentity();
    this.swayTime = 0;
    this.ripples = [];
    this.dragVelX = 0;
    this.dragVelY = 0;

    if (this.meshVao) gl.deleteVertexArray(this.meshVao);
    for (const buffer of this.meshBuffers) gl.deleteBuffer(buffer);
    this.meshBuffers = [];
    this.meshVao = gl.createVertexArray();
    if (!this.meshVao)
      throw new Error("Unable to allocate the mesh vertex array.");
    gl.bindVertexArray(this.meshVao);

    const attach = (data: Float32Array, location: number, size: number) => {
      const buffer = gl.createBuffer();
      if (!buffer) throw new Error("Unable to allocate a mesh buffer.");
      this.meshBuffers.push(buffer);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
    };
    attach(mesh.positions, 0, 3);
    attach(mesh.normals, 1, 3);
    attach(mesh.edges, 2, 1);
    attach(mesh.surfaces, 3, 1);
    gl.bindVertexArray(null);

    if (this.particleVao) gl.deleteVertexArray(this.particleVao);
    for (const buffer of this.particleBuffers) gl.deleteBuffer(buffer);
    this.particleBuffers = [];
    this.particleVao = gl.createVertexArray();
    if (!this.particleVao)
      throw new Error("Unable to allocate the particle vertex array.");
    gl.bindVertexArray(this.particleVao);
    const attachParticle = (
      data: Float32Array,
      location: number,
      size: number,
    ) => {
      const buffer = gl.createBuffer();
      if (!buffer) throw new Error("Unable to allocate a particle buffer.");
      this.particleBuffers.push(buffer);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
    };
    attachParticle(mesh.particles.positions, 0, 3);
    attachParticle(mesh.particles.phases, 1, 1);
    attachParticle(mesh.particles.sizes, 2, 1);
    gl.bindVertexArray(null);
  }

  resize(cssWidth: number, cssHeight: number, dpr: number) {
    const gl = this.gl;
    const quality = this.config.quality;
    const effectiveDpr = Math.min(dpr, this.config.maxDpr, DPR_CAP[quality]);
    const width = Math.max(1, Math.floor(cssWidth * effectiveDpr));
    const height = Math.max(1, Math.floor(cssHeight * effectiveDpr));
    if (
      width === this.width &&
      height === this.height &&
      this.targetQuality === quality &&
      this.sceneTarget
    ) {
      return;
    }
    this.width = width;
    this.height = height;
    this.dpr = effectiveDpr;
    this.aspect = width / height;
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    this.targetQuality = quality;

    this.deleteTargets();
    this.sceneTarget = createQuadTarget(gl, width, height);
    const maxSamples = gl.getParameter(gl.MAX_SAMPLES) as number;
    this.samples = Math.min(SAMPLES[quality], maxSamples);
    if (this.samples > 0) {
      this.msaaFbo = gl.createFramebuffer();
      this.msaaColor = gl.createRenderbuffer();
      if (!this.msaaFbo || !this.msaaColor)
        throw new Error("Unable to allocate multisample targets.");
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.msaaColor);
      gl.renderbufferStorageMultisample(
        gl.RENDERBUFFER,
        this.samples,
        gl.RGBA8,
        width,
        height,
      );
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.msaaFbo);
      gl.framebufferRenderbuffer(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.RENDERBUFFER,
        this.msaaColor,
      );
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (status !== gl.FRAMEBUFFER_COMPLETE) this.samples = 0;
    }
    const bw = Math.max(1, Math.floor(width * 0.5));
    const bh = Math.max(1, Math.floor(height * 0.5));
    this.bloomA = createQuadTarget(gl, bw, bh);
    this.bloomB = createQuadTarget(gl, bw, bh);
  }

  render(time: number, dt: number) {
    if (this.disposed || !this.mesh || !this.sceneTarget) return;
    this.lastTime = time;
    if (dt > 0) this.updatePhysics(dt);
    this.computeMatrices();

    const gl = this.gl;
    const target =
      this.samples > 0 && this.msaaFbo ? this.msaaFbo : this.sceneTarget.fbo;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, this.width, this.height);
    if (this.config.transparentBackground) {
      gl.clearColor(0, 0, 0, 0);
    } else {
      const c = this.config.backgroundColor;
      gl.clearColor(c[0], c[1], c[2], 1);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clear(gl.COLOR_BUFFER_BIT);

    this.drawMesh(time);
    this.drawParticles(time);

    gl.disable(gl.BLEND);
    if (this.samples > 0 && this.msaaFbo) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msaaFbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.sceneTarget.fbo);
      gl.blitFramebuffer(
        0,
        0,
        this.width,
        this.height,
        0,
        0,
        this.width,
        this.height,
        gl.COLOR_BUFFER_BIT,
        gl.NEAREST,
      );
    }
    this.postProcess();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    const gl = this.gl;
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointercancel", this.onPointerUp);
    this.canvas.removeEventListener("pointerleave", this.onPointerLeave);
    this.canvas.removeEventListener("contextmenu", this.onContextMenu);

    if (this.meshVao) gl.deleteVertexArray(this.meshVao);
    for (const buffer of this.meshBuffers) gl.deleteBuffer(buffer);
    if (this.particleVao) gl.deleteVertexArray(this.particleVao);
    for (const buffer of this.particleBuffers) gl.deleteBuffer(buffer);
    if (this.quadVao) gl.deleteVertexArray(this.quadVao);
    if (this.quadBuffer) gl.deleteBuffer(this.quadBuffer);
    this.deleteTargets();
    gl.deleteProgram(this.meshProgram);
    gl.deleteProgram(this.particleProgram);
    gl.deleteProgram(this.brightProgram);
    gl.deleteProgram(this.blurProgram);
    gl.deleteProgram(this.compositeProgram);
    this.mesh = null;
  }

  private deleteTargets() {
    const gl = this.gl;
    const del = (target: QuadTarget | null) => {
      if (!target) return;
      gl.deleteFramebuffer(target.fbo);
      gl.deleteTexture(target.texture);
    };
    del(this.sceneTarget);
    del(this.bloomA);
    del(this.bloomB);
    this.sceneTarget = null;
    this.bloomA = null;
    this.bloomB = null;
    if (this.msaaFbo) gl.deleteFramebuffer(this.msaaFbo);
    if (this.msaaColor) gl.deleteRenderbuffer(this.msaaColor);
    this.msaaFbo = null;
    this.msaaColor = null;
    this.samples = 0;
  }

  private updatePhysics(dt: number) {
    const c = this.config;
    if (c.reducedMotion) {
      this.dragVelX = 0;
      this.dragVelY = 0;
      this.ripples = [];
      return;
    }
    // Autonomous motion is a gentle sway around the resting pose rather
    // than a continuous full spin: the mark stays readable (never edge-on
    // or backwards) while still feeling alive. Dragging owns the base
    // orientation; sway eases back to neutral while the user is in control.
    if (c.autoRotate && !this.dragging) {
      this.swayTime += dt;
      const phase = this.swayTime * c.spinRate;
      const swayTarget = quatMultiply(
        quatFromAxisAngle([0, 1, 0], Math.sin(phase) * 0.5),
        quatFromAxisAngle([1, 0, 0], Math.sin(phase * 0.63) * 0.14),
      );
      this.sway = quatSlerp(this.sway, swayTarget, 1 - Math.exp(-3 * dt));
    } else {
      this.sway = quatSlerp(
        this.sway,
        quatIdentity(),
        1 - Math.exp(-2.5 * dt),
      );
    }
    const velocity = Math.hypot(this.dragVelX, this.dragVelY);
    if (!this.dragging && velocity > 0.004) {
      const delta = quatMultiply(
        quatFromAxisAngle([0, 1, 0], this.dragVelY * dt),
        quatFromAxisAngle([1, 0, 0], this.dragVelX * dt),
      );
      this.orientation = quatNormalize(quatMultiply(delta, this.orientation));
    }
    const friction = Math.exp(-c.dragFriction * dt);
    this.dragVelX *= friction;
    this.dragVelY *= friction;

    // Decay the stored pointer back to centre while outside so re-entry
    // starts from neutral instead of snapping to the entry edge.
    if (!this.pointerInside) {
      const decay = Math.exp(-8 * dt);
      this.pointerX *= decay;
      this.pointerY *= decay;
    }

    const target =
      c.enableHover && !this.dragging && this.pointerInside
        ? this.computeHoverTarget()
        : quatIdentity();
    const smoothing = 1 - Math.exp(-c.damping * dt);
    this.hover = quatSlerp(this.hover, target, smoothing);

    for (const ripple of this.ripples) ripple.age += dt;
    this.ripples = this.ripples.filter(
      (ripple) => ripple.age < RIPPLE_LIFETIME,
    );
  }

  private computeHoverTarget(): Quat {
    const c = this.config;
    const yaw = -this.pointerX * 0.54 * c.hoverSensitivity;
    const pitch = this.pointerY * 0.38 * c.hoverSensitivity;
    return quatMultiply(
      quatFromAxisAngle([0, 1, 0], yaw),
      quatFromAxisAngle([1, 0, 0], pitch),
    );
  }

  private computeMatrices() {
    const c = this.config;
    const tilt = quatMultiply(
      quatMultiply(
        quatFromAxisAngle([0, 1, 0], c.restingTilt[1] * DEG),
        quatFromAxisAngle([1, 0, 0], c.restingTilt[0] * DEG),
      ),
      quatFromAxisAngle([0, 0, 1], c.restingTilt[2] * DEG),
    );
    const final = quatNormalize(
      quatMultiply(
        this.sway,
        quatMultiply(quatMultiply(this.hover, tilt), this.orientation),
      ),
    );
    this.modelQuat = final;
    this.modelMatrix = quatToMat4(final);

    const radius = this.mesh?.radius ?? 1.2;
    const tan = Math.tan(FOV * 0.5);
    let dist = Math.max(
      radius / (tan * 0.68),
      radius / (tan * this.aspect * 0.68),
    );
    dist /= Math.max(c.scale, 0.15);
    this.camDist = dist;
    const near = Math.max(0.05, dist - radius * 2.5);
    const far = dist + radius * 3.5 + 6;
    this.proj = mat4Perspective(FOV, this.aspect, near, far);
    const view = mat4TranslationZ(-dist);
    this.viewProj = mat4Multiply(new Float32Array(16), this.proj, view);
  }

  private drawMesh(time: number) {
    const gl = this.gl;
    const c = this.config;
    const mesh = this.mesh!;
    gl.useProgram(this.meshProgram);
    gl.bindVertexArray(this.meshVao);
    const u = this.meshUniforms;
    gl.uniformMatrix4fv(u.uModel ?? null, false, this.modelMatrix);
    gl.uniformMatrix4fv(u.uViewProj ?? null, false, this.viewProj);
    gl.uniform3f(u.uCameraPos ?? null, 0, 0, this.camDist);
    gl.uniform1f(u.uTime ?? null, time);
    gl.uniform1f(
      u.uFlowIntensity ?? null,
      c.reducedMotion ? 0.015 : c.flowIntensity,
    );
    gl.uniform1f(u.uFlowSpeed ?? null, c.reducedMotion ? 0.08 : c.flowSpeed);
    gl.uniform1f(
      u.uRippleStrength ?? null,
      c.reducedMotion ? 0 : c.rippleStrength,
    );
    gl.uniform1f(u.uRippleFrequency ?? null, c.rippleFrequency);
    gl.uniform1i(u.uRippleCount ?? null, this.ripples.length);
    gl.uniform1f(u.uReducedMotion ?? null, c.reducedMotion ? 1 : 0);
    gl.uniform3f(
      u.uBaseTint ?? null,
      c.baseTint[0],
      c.baseTint[1],
      c.baseTint[2],
    );
    gl.uniform1f(u.uOpacity ?? null, c.opacity);
    gl.uniform1f(u.uIridescence ?? null, c.iridescence);
    gl.uniform1f(u.uIridescenceSpeed ?? null, c.iridescenceSpeed);
    gl.uniform1f(u.uSurfaceGrain ?? null, c.surfaceGrain);
    gl.uniform1f(
      u.uOutlineIntensity ?? null,
      c.showOutline ? c.outlineIntensity : 0,
    );
    gl.uniform3f(
      u.uOutlineColor ?? null,
      c.outlineColor[0],
      c.outlineColor[1],
      c.outlineColor[2],
    );
    const rippleData = new Float32Array(32);
    for (let i = 0; i < Math.min(MAX_RIPPLES, this.ripples.length); i++) {
      const ripple = this.ripples[i]!;
      rippleData[i * 4] = ripple.x;
      rippleData[i * 4 + 1] = ripple.y;
      rippleData[i * 4 + 2] = ripple.age;
      rippleData[i * 4 + 3] = ripple.strength;
    }
    gl.uniform4fv(u["uRipples[0]"] ?? null, rippleData);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  private drawParticles(time: number) {
    if (
      !this.config.enableParticles ||
      !this.mesh ||
      this.mesh.particles.count === 0
    )
      return;
    const gl = this.gl;
    const u = this.particleUniforms;
    gl.useProgram(this.particleProgram);
    gl.bindVertexArray(this.particleVao);
    gl.uniformMatrix4fv(u.uModel ?? null, false, this.modelMatrix);
    gl.uniformMatrix4fv(u.uViewProj ?? null, false, this.viewProj);
    gl.uniform3f(u.uCameraPos ?? null, 0, 0, this.camDist);
    gl.uniform1f(u.uTime ?? null, time);
    gl.uniform1f(u.uFlowSpeed ?? null, this.config.flowSpeed);
    gl.uniform1f(u.uPixelRatio ?? null, this.dpr);
    gl.uniform1f(u.uParticleOpacity ?? null, this.config.particleOpacity);
    gl.uniform1f(u.uIridescence ?? null, this.config.iridescence);
    gl.drawArrays(gl.POINTS, 0, this.mesh.particles.count);
  }

  private drawQuad() {
    const gl = this.gl;
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  private postProcess() {
    const gl = this.gl;
    if (!this.sceneTarget || !this.bloomA || !this.bloomB) return;

    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.fbo);
    gl.viewport(0, 0, this.bloomA.width, this.bloomA.height);
    gl.useProgram(this.brightProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTarget.texture);
    gl.uniform1i(this.brightUniforms.uScene ?? null, 0);
    gl.uniform1f(this.brightUniforms.uThreshold ?? null, 0.78);
    this.drawQuad();

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomB.fbo);
    gl.viewport(0, 0, this.bloomB.width, this.bloomB.height);
    gl.useProgram(this.blurProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.bloomA.texture);
    gl.uniform1i(this.blurUniforms.uTexture ?? null, 0);
    gl.uniform2f(
      this.blurUniforms.uTexel ?? null,
      1 / this.bloomA.width,
      1 / this.bloomA.height,
    );
    gl.uniform2f(this.blurUniforms.uDirection ?? null, 1, 0);
    gl.uniform1f(
      this.blurUniforms.uRadius ?? null,
      1 + this.config.glowSpread * 12,
    );
    this.drawQuad();

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.fbo);
    gl.viewport(0, 0, this.bloomA.width, this.bloomA.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.bloomB.texture);
    gl.uniform1i(this.blurUniforms.uTexture ?? null, 0);
    gl.uniform2f(this.blurUniforms.uDirection ?? null, 0, 1);
    this.drawQuad();

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(this.compositeProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTarget.texture);
    gl.uniform1i(this.compositeUniforms.uScene ?? null, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.bloomA.texture);
    gl.uniform1i(this.compositeUniforms.uBloom ?? null, 1);
    gl.uniform2f(
      this.compositeUniforms.uResolution ?? null,
      this.width,
      this.height,
    );
    gl.uniform1f(
      this.compositeUniforms.uAberrationPx ?? null,
      this.config.chromaticAberration * 5.2 * this.dpr,
    );
    gl.uniform1f(
      this.compositeUniforms.uBloomIntensity ?? null,
      this.config.glowIntensity * 1.5,
    );
    gl.uniform1f(
      this.compositeUniforms.uTransparent ?? null,
      this.config.transparentBackground ? 1 : 0,
    );
    this.drawQuad();
    gl.activeTexture(gl.TEXTURE0);
  }

  private onContextMenu = (event: Event) => {
    event.preventDefault();
  };

  private onPointerDown = (event: PointerEvent) => {
    if (!this.config.enableDrag || event.button !== 0) return;
    event.preventDefault();
    this.dragging = true;
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;
    this.lastPointerTime = event.timeStamp;
    this.dragVelX = 0;
    this.dragVelY = 0;
    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch {
      /* pointer capture can fail on synthetic events */
    }
    this.canvas.style.cursor = "grabbing";
    this.requestStaticFrame();
  };

  private onPointerMove = (event: PointerEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    // First move after (re-)entering: reset drag/ripple deltas so the jump
    // from the stale exit position cannot inject a velocity/ripple burst,
    // and soften the raw pointer so hover eases in instead of snapping.
    const entered =
      !this.pointerInside ||
      Math.hypot(event.clientX - this.lastPointerX, event.clientY - this.lastPointerY) > 120;
    if (entered) {
      this.lastPointerX = event.clientX;
      this.lastPointerY = event.clientY;
      this.lastPointerTime = event.timeStamp;
    }
    const rawX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const rawY = 1 - ((event.clientY - rect.top) / rect.height) * 2;
    const pointerSmoothing = entered ? 0.22 : 0.45;
    this.pointerX += (rawX - this.pointerX) * pointerSmoothing;
    this.pointerY += (rawY - this.pointerY) * pointerSmoothing;
    this.pointerInside = true;

    const dx = event.clientX - this.lastPointerX;
    const dy = event.clientY - this.lastPointerY;
    const dt = clamp(
      (event.timeStamp - this.lastPointerTime) / 1000,
      0.001,
      0.06,
    );

    if (this.dragging) this.applyDrag(dx, dy, dt);
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;
    this.lastPointerTime = event.timeStamp;

    if (
      !this.config.reducedMotion &&
      this.config.rippleStrength > 0 &&
      Math.hypot(dx, dy) > 1.5 &&
      event.timeStamp - this.lastRippleTime > RIPPLE_COOLDOWN_MS
    ) {
      this.spawnRipple(event.clientX, event.clientY, dx, dy, dt);
    }

    if (this.config.staticMode || this.config.reducedMotion) {
      if (this.config.enableHover && this.pointerInside && !this.dragging) {
        this.hover = this.computeHoverTarget();
      }
      this.requestStaticFrame();
    }
  };

  private onPointerUp = (event: PointerEvent) => {
    if (!this.dragging) return;
    this.dragging = false;
    try {
      this.canvas.releasePointerCapture(event.pointerId);
    } catch {
      /* pointer capture may already be released */
    }
    this.canvas.style.cursor = this.config.enableDrag ? "grab" : "default";
    if (this.config.staticMode || this.config.reducedMotion) {
      this.dragVelX = 0;
      this.dragVelY = 0;
      this.requestStaticFrame();
    }
  };

  private onPointerLeave = () => {
    this.pointerInside = false;
    if (this.config.staticMode || this.config.reducedMotion) {
      this.hover = quatIdentity();
      this.requestStaticFrame();
    }
  };

  /** Clear transient pointer/drag state (stage offscreen or tab hidden). */
  resetPointerState() {
    this.pointerInside = false;
    this.pointerX = 0;
    this.pointerY = 0;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.lastPointerTime = 0;
    this.dragVelX = 0;
    this.dragVelY = 0;
    if (this.dragging) {
      this.dragging = false;
      this.canvas.style.cursor = this.config.enableDrag ? "grab" : "default";
    }
  }

  private applyDrag(dx: number, dy: number, dt: number) {
    const c = this.config;
    const scale = 0.0045 * c.dragSensitivity;
    const ax = dy * scale;
    const ay = dx * scale;
    const delta = quatMultiply(
      quatFromAxisAngle([0, 1, 0], ay),
      quatFromAxisAngle([1, 0, 0], ax),
    );
    this.orientation = quatNormalize(quatMultiply(delta, this.orientation));
    const safeDt = Math.max(dt, 0.008);
    this.dragVelX = lerp(this.dragVelX, clamp(ax / safeDt, -14, 14), 0.42);
    this.dragVelY = lerp(this.dragVelY, clamp(ay / safeDt, -14, 14), 0.42);
    this.requestStaticFrame();
  }

  private spawnRipple(
    clientX: number,
    clientY: number,
    dx: number,
    dy: number,
    dt: number,
  ) {
    const local = this.pointerToLocal(clientX, clientY);
    if (!local) return;
    let inside = false;
    for (const contour of this.mesh?.hitContours ?? []) {
      if (pointInContour(local[0], local[1], contour)) {
        inside = true;
        break;
      }
    }
    if (!inside) return;
    const speed = Math.hypot(dx, dy) / Math.max(dt, 0.008);
    const strength = clamp(speed / 1500, 0.22, 1.25);
    this.ripples.push({ x: local[0], y: local[1], age: 0, strength });
    if (this.ripples.length > MAX_RIPPLES) this.ripples.shift();
    this.lastRippleTime = performance.now();
  }

  private pointerToLocal(
    clientX: number,
    clientY: number,
  ): [number, number] | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = 1 - ((clientY - rect.top) / rect.height) * 2;
    const tan = Math.tan(FOV * 0.5);
    const dir: Vec3 = [nx * Math.max(this.aspect, 0.1) * tan, ny * tan, -1];
    const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    dir[0] /= len;
    dir[1] /= len;
    dir[2] /= len;
    const inv: Quat = [
      -this.modelQuat[0],
      -this.modelQuat[1],
      -this.modelQuat[2],
      this.modelQuat[3],
    ];
    const origin = quatRotateVec(inv, [0, 0, this.camDist]);
    const localDir = quatRotateVec(inv, dir);
    if (Math.abs(localDir[2]) < 1e-5) return null;
    const t = -origin[2] / localDir[2];
    if (t <= 0) return null;
    return [origin[0] + localDir[0] * t, origin[1] + localDir[1] * t];
  }

  private requestStaticFrame() {
    if (
      (this.config.staticMode || this.config.reducedMotion) &&
      !this.disposed
    ) {
      this.render(performance.now() / 1000, 0);
    }
  }
}

/* =============================================================================
 * 11. REACT COMPONENT
 * ===========================================================================*/

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = React.useState(false);

  React.useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    )
      return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", update);
      return () => query.removeEventListener("change", update);
    }
    query.addListener(update);
    return () => query.removeListener(update);
  }, []);

  return reduced;
}

export function Interactive3DSVG(
  rawProps: Interactive3DSVGProps,
): React.ReactElement {
  const props = rawProps;
  const {
    svg,
    svgUrl,
    className,
    style,
    backgroundColor = "#000000",
    transparentBackground = false,
    enableDrag = true,
    ariaLabel = "Interactive 3D logo",
  } = props;

  const reducedMotion = usePrefersReducedMotion();
  const config = resolveConfig(props, reducedMotion);
  const geometryDepth = config.depth;
  const geometryBevel = config.bevelSize;
  const geometryQuality = config.quality;
  const geometryParticleCount = config.particleCount;
  const geometryParticles = config.enableParticles;

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const rendererRef = React.useRef<HologramRenderer | null>(null);
  const configRef = React.useRef<ResolvedConfig>(config);
  const onErrorRef = React.useRef(props.onError);
  const visibleRef = React.useRef(true);
  const webglFailedRef = React.useRef(false);
  const rafRef = React.useRef(0);
  const lastFrameRef = React.useRef(0);

  const [source, setSource] = React.useState<ParsedSvg | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [ready, setReady] = React.useState(false);
  const [epoch, setEpoch] = React.useState(0);

  React.useEffect(() => {
    onErrorRef.current = props.onError;
  });

  const stopLoop = React.useCallback(() => {
    if (rafRef.current !== 0) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    lastFrameRef.current = 0;
  }, []);

  const tick = React.useCallback((now: number) => {
    rafRef.current = 0;
    const renderer = rendererRef.current;
    if (!renderer) return;
    const current = configRef.current;
    if (current.staticMode || current.reducedMotion) return;
    if (typeof document !== "undefined" && document.hidden) return;
    if (current.pauseWhenOffscreen && !visibleRef.current) return;

    const previous = lastFrameRef.current;
    const dt =
      previous > 0 ? Math.min(0.05, Math.max(0, (now - previous) / 1000)) : 0;
    lastFrameRef.current = now;
    renderer.render(now / 1000, dt);
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const startLoop = React.useCallback(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const current = configRef.current;
    if (current.staticMode || current.reducedMotion) {
      renderer.renderOnce();
      return;
    }
    if (typeof document !== "undefined" && document.hidden) return;
    if (current.pauseWhenOffscreen && !visibleRef.current) return;
    if (rafRef.current !== 0) return;
    lastFrameRef.current = 0;
    rafRef.current = requestAnimationFrame(tick);
  }, [tick]);

  const reportFailure = React.useCallback((error: Error) => {
    onErrorRef.current?.(error);
  }, []);

  const failWebGL = React.useCallback(
    (error: Error) => {
      webglFailedRef.current = true;
      stopLoop();
      setFailed(true);
      setReady(false);
      reportFailure(error);
    },
    [reportFailure, stopLoop],
  );

  // Load, sanitize, and sample the source SVG. Failures fall back to the
  // built-in mark so the component still has something meaningful to show.
  React.useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const load = async () => {
      let markup = svg?.trim();
      if (!markup && svgUrl) {
        let response: Response;
        try {
          response = await fetch(svgUrl, { signal: controller.signal });
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError")
            throw error;
          throw new Error(
            `Unable to load SVG from "${svgUrl}". ${error instanceof Error ? error.message : ""}`.trim(),
          );
        }
        if (!response.ok) {
          throw new Error(
            `Unable to load SVG from "${svgUrl}" (HTTP ${response.status}).`,
          );
        }
        markup = await response.text();
      }
      if (cancelled) return;
      const parsed = parseSvgDocument(
        markup && markup.length > 0 ? markup : DEFAULT_SVG,
      );
      if (cancelled) return;
      setReady(false);
      setSource(parsed);
    };

    void load().catch((error: unknown) => {
      if (cancelled) return;
      if (error instanceof DOMException && error.name === "AbortError") return;
      reportFailure(error instanceof Error ? error : new Error(String(error)));
      try {
        const fallback = parseSvgDocument(DEFAULT_SVG);
        if (!cancelled) {
          setReady(false);
          setSource(fallback);
        }
      } catch {
        if (!cancelled) setSource(null);
      }
    });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [reportFailure, svg, svgUrl]);

  // Create the renderer for the current canvas. A context restore swaps the
  // canvas via `epoch`, so this effect owns the whole GL lifetime.
  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: HologramRenderer;
    try {
      renderer = new HologramRenderer(canvas);
    } catch (error) {
      failWebGL(error instanceof Error ? error : new Error(String(error)));
      return;
    }

    webglFailedRef.current = false;
    rendererRef.current = renderer;
    renderer.setConfig(configRef.current);

    const onLost = (event: Event) => {
      event.preventDefault();
      stopLoop();
    };
    const onRestored = () => {
      setFailed(false);
      setReady(false);
      setEpoch((value) => value + 1);
    };

    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    startLoop();

    return () => {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      stopLoop();
      renderer.dispose();
      if (rendererRef.current === renderer) rendererRef.current = null;
    };
  }, [epoch, failWebGL, startLoop, stopLoop]);

  // Keep the renderer's config in sync and start/stop the loop as the motion
  // mode changes. Runs cheaply on every commit; the loop itself guards itself.
  React.useEffect(() => {
    configRef.current = config;
    const renderer = rendererRef.current;
    if (!renderer) return;
    renderer.setConfig(config);
    if (config.staticMode || config.reducedMotion) {
      stopLoop();
      renderer.renderOnce();
      return;
    }
    startLoop();
  });

  // Rebuild CPU geometry only when geometry-affecting props change.
  React.useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer || !source || webglFailedRef.current) return;
    try {
      const mesh = buildMesh(
        source.contours,
        geometryDepth,
        geometryBevel,
        geometryQuality,
        geometryParticleCount,
        geometryParticles,
      );
      renderer.setGeometry(mesh);
      const container = containerRef.current;
      if (container) {
        const rect = container.getBoundingClientRect();
        if (rect.width >= 1 && rect.height >= 1) {
          renderer.resize(
            rect.width,
            rect.height,
            window.devicePixelRatio || 1,
          );
        }
      }
      setFailed(false);
      setReady(true);
      startLoop();
    } catch (error) {
      setFailed(true);
      setReady(false);
      reportFailure(error instanceof Error ? error : new Error(String(error)));
    }
  }, [
    epoch,
    geometryBevel,
    geometryDepth,
    geometryParticleCount,
    geometryParticles,
    geometryQuality,
    reportFailure,
    source,
    startLoop,
  ]);

  // Size the backing store with the layout box, and re-fit on DPR changes.
  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const applySize = () => {
      const renderer = rendererRef.current;
      if (!renderer) return;
      const rect = container.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      renderer.resize(rect.width, rect.height, window.devicePixelRatio || 1);
      startLoop();
    };

    applySize();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(applySize);
      observer.observe(container);
    }
    window.addEventListener("resize", applySize);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", applySize);
    };
  }, [epoch, startLoop]);

  // Pause when the tab is hidden or the stage leaves the viewport.
  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const onVisibility = () => {
      if (document.hidden) {
        rendererRef.current?.resetPointerState();
        stopLoop();
      } else {
        startLoop();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (!entry) return;
          visibleRef.current = entry.isIntersecting;
          if (entry.isIntersecting) {
            startLoop();
          } else {
            rendererRef.current?.resetPointerState();
            if (configRef.current.pauseWhenOffscreen) stopLoop();
          }
        },
        { rootMargin: "200px" },
      );
      observer.observe(container);
    }

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      observer?.disconnect();
    };
  }, [startLoop, stopLoop]);

  const fallbackVisible = Boolean(source) && (failed || !ready);

  return (
    <div
      ref={containerRef}
      data-slot="interactive-3d-svg"
      role="img"
      aria-label={ariaLabel}
      aria-busy={!ready && !failed ? true : undefined}
      className={cn("relative isolate select-none overflow-hidden", className)}
      style={{
        backgroundColor: transparentBackground
          ? "transparent"
          : backgroundColor,
        ...style,
      }}
    >
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 flex items-center justify-center p-[12%] transition-opacity duration-700 ease-out [&>svg]:h-full [&>svg]:w-full",
          fallbackVisible ? "opacity-100" : "opacity-0",
        )}
        dangerouslySetInnerHTML={source ? { __html: source.markup } : undefined}
      />
      <canvas
        key={epoch}
        ref={canvasRef}
        aria-hidden="true"
        className={cn(
          "absolute inset-0 block h-full w-full transition-opacity duration-700 ease-out",
          ready && !failed ? "opacity-100" : "opacity-0",
          failed && "pointer-events-none",
        )}
        style={{ touchAction: enableDrag ? "pan-y" : "auto" }}
      />
    </div>
  );
}
