"use client";

import * as React from "react";
import { cn } from "@workspace/ui/lib/utils";
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  PerspectiveCamera,
  Plane,
  Points,
  Raycaster,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

export type ParticleShape =
  | "sphere"
  | "cube"
  | "pyramid"
  | "torus"
  | "galaxy"
  | "wave";

export type ParticleColorPreset =
  | "gold"
  | "ice"
  | "purple"
  | "emerald"
  | "white"
  | "amber"
  | "bronze"
  | "custom";

export interface ParticleMorphHandle {
  /** Morph to the next formation in the configured sequence. */
  nextShape: () => void;
  /** Morph to the previous formation in the configured sequence. */
  previousShape: () => void;
  /** Morph directly to a formation. */
  morphTo: (shape: ParticleShape) => void;
  /** Ease the camera back to its initial distance. */
  resetZoom: () => void;
}

export interface ParticleMorphProps {
  /** Extra classes for the stage. It fills its parent. */
  className?: string;

  /** Follow the surrounding page theme, or force a colour scheme. */
  theme?: "light" | "dark" | "system";

  /** Number of particles. Higher is denser and costlier. */
  particleCount?: number;
  /** World-space particle diameter, projected into framebuffer pixels. */
  particleSize?: number;
  /** How strongly individual particle sizes vary, 0 to 1.5. */
  particleSizeVariation?: number;

  /** Formation shown on first paint. */
  initialShape?: ParticleShape;
  /** Cycle order used by click, keyboard, and autoplay. */
  shapes?: ParticleShape[];
  /** Controlled formation. When set, changes morph the scene. */
  shape?: ParticleShape;

  /** Transition length in milliseconds. */
  morphDuration?: number;
  /** How far particles spread during the middle of a morph. */
  morphDispersion?: number;
  /** Rotational strength applied along the morph arc. */
  swirlStrength?: number;

  /** Idle particle drift amplitude. */
  idleNoiseStrength?: number;
  /** Mid-morph organic drift amplitude. */
  morphNoiseStrength?: number;
  /** Noise spatial frequency. */
  noiseFrequency?: number;
  /** Noise temporal speed. */
  noiseSpeed?: number;

  /** Built-in colour palette. */
  colorPreset?: ParticleColorPreset;
  /** Override for the main particle colour. */
  primaryColor?: string;
  /** Override for the outer/warm particle colour. */
  secondaryColor?: string;
  /** Override for the brightest particle colour. */
  highlightColor?: string;
  /** Canvas background colour. Defaults to the resolved theme background. */
  backgroundColor?: string;

  /** Bloom strength (controlled, restrained). */
  glowIntensity?: number;
  /** Bloom spread (focused, not washing). */
  bloomRadius?: number;
  /** Luminance threshold that starts blooming (high, only brightest). */
  bloomThreshold?: number;

  /** Orbit the camera slowly while idle. */
  autoRotate?: boolean;
  /** Camera orbit speed in radians per second. */
  rotationSpeed?: number;
  /** Initial camera distance from the formation. */
  cameraDistance?: number;
  /** Camera field of view in degrees. */
  cameraFov?: number;

  /** Allow wheel/trackpad zoom inside the stage. */
  enableZoom?: boolean;
  /** Wheel zoom sensitivity. */
  zoomSensitivity?: number;
  /** Closest camera distance. */
  minCameraDistance?: number;
  /** Farthest camera distance. */
  maxCameraDistance?: number;

  /** Click/tap morphs to the next formation. */
  enableClickMorph?: boolean;
  /** Enable a subtle pointer repulsion inside the formation. */
  enablePointerInteraction?: boolean;
  /** Pointer repulsion strength. */
  pointerStrength?: number;

  /** Render the background starfield. */
  showStarfield?: boolean;
  /** Number of background stars. */
  starCount?: number;
  /** Background star opacity. */
  starOpacity?: number;

  /** Advance formations automatically. */
  autoplay?: boolean;
  /** Milliseconds between autoplay morphs. */
  autoplayInterval?: number;

  /** Show the formation status pill. */
  showStatus?: boolean;
  /** Show the top-left scroll instruction. */
  showInstructions?: boolean;

  /** Upper bound for device pixel ratio. */
  maxDpr?: number;
  /** Honour prefers-reduced-motion. */
  respectReducedMotion?: boolean;

  /** Fired when a morph settles. */
  onShapeChange?: (shape: ParticleShape) => void;
  /** Fired when a morph begins. */
  onMorphStart?: (from: ParticleShape, to: ParticleShape) => void;
  /** Fired when a morph settles. */
  onMorphComplete?: (shape: ParticleShape) => void;
}

const SHAPE_SEQUENCE: ParticleShape[] = [
  "sphere",
  "cube",
  "pyramid",
  "torus",
  "galaxy",
  "wave",
];

const SHAPE_LABELS: Record<ParticleShape, string> = {
  sphere: "Sphere",
  cube: "Cube",
  pyramid: "Pyramid",
  torus: "Torus",
  galaxy: "Galaxy",
  wave: "Wave",
};

const DEFAULT_PARTICLE_COUNT = 32000;
const DEFAULT_MAX_DPR = 1.75;
const DRAG_MORPH_DELAY_FRACTION = 0.16;

/** Approximate camera elevation used to show the top of each formation. */
const CAMERA_ELEVATION = 0.35;

/* -------------------------------------------------------------------------- */
/* Deterministic random                                                       */
/* -------------------------------------------------------------------------- */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(random: () => number) {
  const u = Math.max(random(), 1e-6);
  const v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(Math.PI * 2 * v);
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

type Vec3 = [number, number, number];

/**
 * Typed reads for flat XYZ buffers. `noUncheckedIndexedAccess` treats every
 * numeric index as possibly missing, which is correct in general but noisy for
 * buffers where we own the allocation.
 */
function read3(buffer: Float32Array, index: number): Vec3 {
  return [
    buffer[index * 3] as number,
    buffer[index * 3 + 1] as number,
    buffer[index * 3 + 2] as number,
  ];
}

function readNumber(buffer: Float32Array, index: number) {
  return buffer[index] as number;
}

/* -------------------------------------------------------------------------- */
/* Colour                                                                     */
/* -------------------------------------------------------------------------- */

interface Palette {
  primary: [number, number, number];
  secondary: [number, number, number];
  highlight: [number, number, number];
  core: [number, number, number];
}

const PALETTES: Record<Exclude<ParticleColorPreset, "custom">, Palette> = {
  gold: {
    primary: [1, 0.62, 0.02],
    secondary: [0.95, 0.19, 0.012],
    highlight: [1, 0.9, 0.4],
    core: [1, 0.043, 0.009],
  },
  ice: {
    primary: [0.28, 0.72, 1],
    secondary: [0.12, 0.38, 1],
    highlight: [0.8, 0.96, 1],
    core: [1, 1, 1],
  },
  purple: {
    primary: [0.64, 0.4, 1],
    secondary: [0.38, 0.16, 0.94],
    highlight: [0.9, 0.82, 1],
    core: [1, 1, 1],
  },
  emerald: {
    primary: [0.16, 0.86, 0.56],
    secondary: [0.02, 0.56, 0.36],
    highlight: [0.78, 1, 0.92],
    core: [1, 1, 1],
  },
  white: {
    primary: [0.82, 0.87, 0.95],
    secondary: [0.5, 0.56, 0.66],
    highlight: [1, 1, 1],
    core: [1, 1, 1],
  },
  amber: {
    primary: [0.8, 0.48, 0.12],
    secondary: [0.6, 0.3, 0.05],
    highlight: [1, 0.75, 0.2],
    core: [1, 0.92, 0.6],
  },
  bronze: {
    primary: [0.6, 0.3, 0.1],
    secondary: [0.4, 0.2, 0.08],
    highlight: [0.8, 0.5, 0.25],
    core: [0.85, 0.55, 0.3],
  },
};

function srgbToLinearHex(hex: string): [number, number, number] {
  const color = new Color();
  color.setStyle(hex);
  return [color.r, color.g, color.b];
}

function resolvePalette(
  preset: ParticleColorPreset,
  primary?: string,
  secondary?: string,
  highlight?: string,
): Palette {
  const base = preset === "custom" ? PALETTES.gold : PALETTES[preset];
  return {
    primary: primary ? srgbToLinearHex(primary) : base.primary,
    secondary: secondary ? srgbToLinearHex(secondary) : base.secondary,
    highlight: highlight ? srgbToLinearHex(highlight) : base.highlight,
    core: base.core,
  };
}

function paletteSignature(palette: Palette) {
  return [
    palette.primary.join(","),
    palette.secondary.join(","),
    palette.highlight.join(","),
    palette.core.join(","),
  ].join("|");
}

function mix3(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function scale3(
  color: [number, number, number],
  amount: number,
): [number, number, number] {
  return [color[0] * amount, color[1] * amount, color[2] * amount];
}

/* -------------------------------------------------------------------------- */
/* Shape geometry                                                             */
/* -------------------------------------------------------------------------- */

const SPHERE_RADIUS = 2.24;
const CUBE_HALF = 1.28;
const PYRAMID_BASE = 1.24;
const PYRAMID_HEIGHT = 2.7;
const PYRAMID_CENTER_Y = -0.08;
const TORUS_MAJOR = 1.46;
const TORUS_MINOR = 0.52;
const GALAXY_RADIUS = 2.2;
const WAVE_HALF = 2.62;
const WAVE_AMPLITUDE = 0.42;

function waveHeight(x: number, z: number) {
  const h =
    Math.sin(x * 1.08 + 1.7) * 0.36 +
    Math.cos(z * 1.32 - 0.8) * 0.24 +
    Math.sin((x + z) * 0.86 + 2.3) * 0.17 +
    Math.cos((x - z) * 1.42 + 0.4) * 0.1;
  const bump =
    Math.exp(-((x + 0.15) ** 2 + (z + 0.55) ** 2) / 0.7) * 0.55 +
    Math.exp(-((x - 1.05) ** 2 + (z - 0.95) ** 2) / 0.45) * 0.3;
  const ripple =
    Math.cos(Math.hypot(x, z) * 4.4) * Math.exp(-(x * x + z * z) * 0.28);
  return (h + bump + ripple) * WAVE_AMPLITUDE;
}

function buildRawShape(shape: ParticleShape, count: number, seed: number) {
  const random = mulberry32(seed);
  const positions = new Float32Array(count * 3);

  if (shape === "sphere") {
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i += 1) {
      const y = 1 - (2 * (i + 0.5)) / count;
      const radial = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      const shell = SPHERE_RADIUS * (1 + (random() - 0.5) * 0.003);
      positions[i * 3] = Math.cos(theta) * radial * shell;
      positions[i * 3 + 1] = y * shell;
      positions[i * 3 + 2] = Math.sin(theta) * radial * shell;
    }
    return positions;
  }

  if (shape === "cube") {
    const faceCount = Math.round(count * 0.83);
    const edgeCount = Math.round(count * 0.12);
    const innerCount = count - faceCount - edgeCount;
    for (let i = 0; i < faceCount; i += 1) {
      const normalAxis = Math.floor(random() * 3);
      const side = random() < 0.5 ? -1 : 1;
      positions[i * 3 + normalAxis] =
        side * CUBE_HALF + (random() - 0.5) * 0.016;
      positions[i * 3 + ((normalAxis + 1) % 3)] =
        (random() * 2 - 1) * CUBE_HALF;
      positions[i * 3 + ((normalAxis + 2) % 3)] =
        (random() * 2 - 1) * CUBE_HALF;
    }

    for (let i = faceCount; i < faceCount + edgeCount; i += 1) {
      const axis = Math.floor(random() * 3);
      const sign1 = random() < 0.5 ? -1 : 1;
      const sign2 = random() < 0.5 ? -1 : 1;
      const t = random() * 2 - 1;
      const p: [number, number, number] = [0, 0, 0];
      p[axis] = t * CUBE_HALF;
      p[(axis + 1) % 3] = sign1 * CUBE_HALF;
      p[(axis + 2) % 3] = sign2 * CUBE_HALF;
      positions[i * 3] = p[0] + (random() - 0.5) * 0.035;
      positions[i * 3 + 1] = p[1] + (random() - 0.5) * 0.035;
      positions[i * 3 + 2] = p[2] + (random() - 0.5) * 0.035;
    }

    for (let i = faceCount + edgeCount; i < count; i += 1) {
      const inner = i - faceCount - edgeCount;
      const t = inner / Math.max(1, innerCount);
      const scale = 0.55 + 0.4 * random();
      positions[i * 3] = (random() * 2 - 1) * CUBE_HALF * scale;
      positions[i * 3 + 1] = (random() * 2 - 1) * CUBE_HALF * scale;
      positions[i * 3 + 2] = (random() * 2 - 1) * CUBE_HALF * scale;
      // Nudge a few inner points toward the faces so the interior reads.
      if (t > 0.5) {
        const axis = Math.floor(random() * 3);
        positions[i * 3 + axis] =
          Math.sign(positions[i * 3 + axis] || 1) * CUBE_HALF * 0.92;
      }
    }
    return positions;
  }

  if (shape === "pyramid") {
    const apex: [number, number, number] = [0, PYRAMID_HEIGHT / 2, 0];
    const baseY = -PYRAMID_HEIGHT / 2;
    const b = PYRAMID_BASE;
    const base: [Vec3, Vec3, Vec3, Vec3] = [
      [-b, baseY, -b],
      [b, baseY, -b],
      [b, baseY, b],
      [-b, baseY, b],
    ];
    const faces: [number, number, number][][] = [
      [base[0], base[1], apex],
      [base[1], base[2], apex],
      [base[2], base[3], apex],
      [base[3], base[0], apex],
      [base[0], base[1], base[2]],
      [base[0], base[2], base[3]],
    ];
    const faceWeights = [0.19, 0.19, 0.19, 0.19, 0.12, 0.12];
    const faceCount = Math.round(count * 0.86);
    const edgeCount = Math.round(count * 0.1);

    const sampleTriangle = (tri: [number, number, number][], index: number) => {
      const r1 = Math.sqrt(random());
      const r2 = random();
      const t0 = tri[0] as [number, number, number];
      const t1 = tri[1] as [number, number, number];
      const t2 = tri[2] as [number, number, number];
      for (let axis = 0; axis < 3; axis += 1) {
        positions[index * 3 + axis] =
          (t0[axis] as number) * (1 - r1) +
          (t1[axis] as number) * (r1 * (1 - r2)) +
          (t2[axis] as number) * (r1 * r2) +
          (random() - 0.5) * 0.026;
      }
      positions[index * 3 + 1] =
        (positions[index * 3 + 1] as number) + PYRAMID_CENTER_Y;
    };

    for (let i = 0; i < faceCount; i += 1) {
      let pick = random();
      let faceIndex = 0;
      for (let f = 0; f < faceWeights.length; f += 1) {
        pick -= faceWeights[f] as number;
        if (pick <= 0) {
          faceIndex = f;
          break;
        }
      }
      sampleTriangle(faces[faceIndex] as [number, number, number][], i);
    }

    const edges: [[number, number, number], [number, number, number]][] = [];
    for (let i = 0; i < 4; i += 1) {
      edges.push([base[i] as Vec3, base[(i + 1) % 4] as Vec3]);
      edges.push([base[i] as Vec3, apex]);
    }
    for (let i = faceCount; i < faceCount + edgeCount; i += 1) {
      const [a, bPoint] = edges[Math.floor(random() * edges.length)] as [
        [number, number, number],
        [number, number, number],
      ];
      const t = random();
      positions[i * 3] =
        a[0] + (bPoint[0] - a[0]) * t + (random() - 0.5) * 0.03;
      positions[i * 3 + 1] =
        a[1] +
        (bPoint[1] - a[1]) * t +
        (random() - 0.5) * 0.03 +
        PYRAMID_CENTER_Y;
      positions[i * 3 + 2] =
        a[2] + (bPoint[2] - a[2]) * t + (random() - 0.5) * 0.03;
    }

    for (let i = faceCount + edgeCount; i < count; i += 1) {
      const t = random();
      const y = baseY + t * PYRAMID_HEIGHT;
      const shrink = 1 - t;
      positions[i * 3] = (random() * 2 - 1) * b * shrink * 0.9;
      positions[i * 3 + 1] = y + PYRAMID_CENTER_Y;
      positions[i * 3 + 2] = (random() * 2 - 1) * b * shrink * 0.9;
    }
    return positions;
  }

  if (shape === "torus") {
    for (let i = 0; i < count; i += 1) {
      const u = random() * Math.PI * 2;
      let v = 0;
      // Area-correct rejection: the outer half of the tube carries more area.
      for (let attempt = 0; attempt < 8; attempt += 1) {
        v = random() * Math.PI * 2;
        const weight =
          (TORUS_MAJOR + TORUS_MINOR * Math.cos(v)) /
          (TORUS_MAJOR + TORUS_MINOR);
        if (random() <= weight) break;
      }
      const tube = TORUS_MINOR * (0.94 + random() * 0.1);
      const radius = TORUS_MAJOR + tube * Math.cos(v);
      const x = Math.cos(u) * radius;
      const y = tube * Math.sin(v);
      const z = Math.sin(u) * radius;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
    }
    return positions;
  }

  if (shape === "galaxy") {
    const armCount = 2;
    const coreCount = Math.round(count * 0.06);
    const hazeCount = Math.round(count * 0.035);
    const armCountPoints = count - coreCount - hazeCount;
    const armLength = GALAXY_RADIUS;

    for (let i = 0; i < armCountPoints; i += 1) {
      const arm = i % armCount;
      const radius = Math.pow(random(), 0.82) * armLength;
      const angle =
        arm * ((Math.PI * 2) / armCount) +
        (radius / armLength) * 6.4 +
        gaussian(random) * 0.07;
      const armOffset =
        gaussian(random) * (0.018 + 0.055 * (radius / armLength));
      const x =
        Math.cos(angle) * radius + Math.cos(angle + Math.PI / 2) * armOffset;
      const z =
        Math.sin(angle) * radius + Math.sin(angle + Math.PI / 2) * armOffset;
      const thickness = 0.016 + 0.07 * (1 - radius / armLength);
      positions[i * 3] = x;
      positions[i * 3 + 1] = gaussian(random) * thickness;
      positions[i * 3 + 2] = z;
    }

    for (let i = 0; i < coreCount; i += 1) {
      const index = armCountPoints + i;
      const radius = Math.pow(random(), 0.7) * 0.6;
      const angle = random() * Math.PI * 2;
      const y = gaussian(random) * 0.1;
      positions[index * 3] = Math.cos(angle) * radius;
      positions[index * 3 + 1] = y;
      positions[index * 3 + 2] = Math.sin(angle) * radius;
    }

    for (let i = 0; i < hazeCount; i += 1) {
      const index = armCountPoints + coreCount + i;
      const radius = Math.sqrt(random()) * armLength;
      const angle = random() * Math.PI * 2;
      const y = gaussian(random) * 0.05;
      positions[index * 3] = Math.cos(angle) * radius;
      positions[index * 3 + 1] = y;
      positions[index * 3 + 2] = Math.sin(angle) * radius;
    }
    return positions;
  }

  // Wave
  for (let i = 0; i < count; i += 1) {
    const x = (random() * 2 - 1) * WAVE_HALF;
    const z = (random() * 2 - 1) * WAVE_HALF;
    const y = waveHeight(x, z) + (random() - 0.5) * 0.028;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
  }
  return positions;
}

function part1by2(value: number) {
  let n = value & 0x3ff;
  n = (n | (n << 16)) & 0x030000ff;
  n = (n | (n << 8)) & 0x0300f00f;
  n = (n | (n << 4)) & 0x030c30c3;
  n = (n | (n << 2)) & 0x09249249;
  return n;
}

function sortByMorton(positions: Float32Array) {
  const count = positions.length / 3;
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < count; i += 1) {
    const [x, y, z] = read3(positions, i);
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }
  const spanX = Math.max(1e-6, maxX - minX);
  const spanY = Math.max(1e-6, maxY - minY);
  const spanZ = Math.max(1e-6, maxZ - minZ);
  const keys = new Array<{ key: number; index: number }>(count);
  for (let i = 0; i < count; i += 1) {
    const [px, py, pz] = read3(positions, i);
    const x = Math.floor(((px - minX) / spanX) * 1023);
    const y = Math.floor(((py - minY) / spanY) * 1023);
    const z = Math.floor(((pz - minZ) / spanZ) * 1023);
    const key = (part1by2(x) << 2) | (part1by2(y) << 1) | part1by2(z);
    keys[i] = { key, index: i };
  }
  keys.sort((a, b) => a.key - b.key || a.index - b.index);
  const sorted = new Float32Array(positions.length);
  for (let i = 0; i < count; i += 1) {
    const source = (keys[i] as { key: number; index: number }).index;
    const [sx, sy, sz] = read3(positions, source);
    sorted[i * 3] = sx;
    sorted[i * 3 + 1] = sy;
    sorted[i * 3 + 2] = sz;
  }
  return sorted;
}

function generateShapePositions(shape: ParticleShape, count: number) {
  return sortByMorton(
    buildRawShape(shape, count, 0x9e3779b9 ^ (shape.length * 2654435761)),
  );
}

function generateShapeColors(
  shape: ParticleShape,
  positions: Float32Array,
  palette: Palette,
) {
  const count = positions.length / 3;
  const colors = new Float32Array(count * 3);
  const random = mulberry32(0x1234abcd);

  const write = (index: number, color: [number, number, number]) => {
    colors[index * 3] = color[0];
    colors[index * 3 + 1] = color[1];
    colors[index * 3 + 2] = color[2];
  };

  for (let i = 0; i < count; i += 1) {
    const [x, y, z] = read3(positions, i);
    const radius = Math.sqrt(x * x + y * y + z * z);
    const rand = random();

    let color: [number, number, number];
    switch (shape) {
      case "sphere": {
        const vertical = clamp((y / SPHERE_RADIUS) * 0.5 + 0.5, 0, 1);
        color = mix3(palette.primary, palette.secondary, 0.25 + rand * 0.35);
        color = mix3(
          color,
          palette.highlight,
          0.12 + vertical * 0.2 + rand * 0.18,
        );
        break;
      }
      case "cube": {
        const edgeAxes =
          Number(Math.abs(Math.abs(x) - CUBE_HALF) < 0.16) +
          Number(Math.abs(Math.abs(y) - CUBE_HALF) < 0.16) +
          Number(Math.abs(Math.abs(z) - CUBE_HALF) < 0.16);
        const edge = edgeAxes >= 2;
        const top = clamp((y / CUBE_HALF) * 0.5 + 0.5, 0, 1);
        color = edge
          ? mix3(palette.highlight, palette.primary, 0.18)
          : mix3(palette.secondary, palette.primary, 0.35 + top * 0.4);
        if (radius < CUBE_HALF * 0.85 && !edge) {
          color = mix3(color, palette.secondary, 0.4);
        }
        break;
      }
      case "pyramid": {
        const apex = clamp(
          (y - PYRAMID_CENTER_Y + PYRAMID_HEIGHT / 2) / PYRAMID_HEIGHT,
          0,
          1,
        );
        const nearApex = apex > 0.9;
        color = mix3(palette.secondary, palette.primary, 0.35 + apex * 0.45);
        color = mix3(
          color,
          palette.highlight,
          nearApex ? 0.55 : 0.12 + rand * 0.18,
        );
        color = mix3(color, [0.95, 0.22, 0.04], 0.06 + (1 - apex) * 0.12);
        break;
      }
      case "torus": {
        const radial = Math.sqrt(x * x + z * z);
        const inner = radial < TORUS_MAJOR;
        color = inner
          ? mix3(palette.highlight, palette.primary, 0.25 + rand * 0.2)
          : mix3(palette.primary, palette.secondary, 0.25 + rand * 0.4);
        break;
      }
      case "galaxy": {
        const disc = Math.sqrt(x * x + z * z);
        const t = clamp(disc / GALAXY_RADIUS, 0, 1);
        // The hot nucleus occupies a small part of the red-orange inner disc.
        const inner = mix3(
          palette.core,
          palette.primary,
          smoothstep(0.16, 0.72, t),
        );
        color = mix3(inner, palette.highlight, 1 - smoothstep(0.015, 0.105, t));
        color = scale3(color, 0.65 + 0.75 * (1 - smoothstep(0, 0.13, t)));
        break;
      }
      case "wave": {
        const radial = Math.hypot(x, z) / WAVE_HALF;
        color = mix3(
          palette.core,
          palette.primary,
          smoothstep(0.2, 1.1, radial),
        );
        color = mix3(
          color,
          palette.highlight,
          clamp(y * 0.3 + rand * 0.08, 0, 0.35),
        );
        break;
      }
      default:
        color = palette.primary;
    }
    write(i, color);
  }

  return colors;
}

/* -------------------------------------------------------------------------- */
/* Shaders                                                                    */
/* -------------------------------------------------------------------------- */

const PARTICLE_VERTEX = /* glsl */ `
  attribute vec3 aTarget;
  attribute vec3 aCtrl1;
  attribute vec3 aCtrl2;
  attribute vec3 aColorFrom;
  attribute vec3 aColorTo;
  attribute vec3 aScatter;
  attribute vec3 aAxis;
  attribute float aSeed;
  attribute float aSize;
  attribute float aBrightness;
  attribute float aPhase;
  attribute float aDelay;

  uniform float uTime;
  uniform float uProgress;
  uniform float uDispersion;
  uniform float uSwirl;
  uniform float uMorphNoise;
  uniform float uIdleNoise;
  uniform float uNoiseFrequency;
  uniform float uNoiseSpeed;
  uniform float uWaveMix;
  uniform float uParticleSize;
  uniform float uSizeVariation;
  uniform float uPixelRatio;
  uniform float uPointScale;
  uniform float uMaxPointSize;
  uniform vec3 uPointer;
  uniform float uPointerStrength;

  varying vec3 vColor;
  varying float vBrightness;
  varying float vFade;

  const float PI = 3.141592653589793;

  // 4D simplex noise (Ashima Arts / Stefan Gustavson).
  float mod289(float x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  float permute(float x) { return mod289(((x * 34.0) + 1.0) * x); }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
  float taylorInvSqrt(float r) { return 1.79284291400159 - 0.85373472095314 * r; }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  vec4 grad4(float j, vec4 ip) {
    const vec4 ones = vec4(1.0, 1.0, 1.0, -1.0);
    vec4 p;
    vec4 s;
    p.xyz = floor(fract(vec3(j) * ip.xyz) * 7.0) * ip.z - 1.0;
    p.w = 1.5 - dot(abs(p.xyz), ones.xyz);
    s = vec4(lessThan(p, vec4(0.0)));
    p.xyz = p.xyz + (s.xyz * 2.0 - 1.0) * s.www;
    return p;
  }

  float snoise(vec4 v) {
    const vec4 C = vec4(
      0.138196601125011,
      0.276393202250021,
      0.414589803375032,
      -0.447213595499958
    );

    vec4 i = floor(v + dot(v, vec4(0.309016994374947451)));
    vec4 x0 = v - i + dot(i, vec4(C.x));

    vec4 i0;
    vec3 isX = step(x0.yzw, x0.xxx);
    vec3 isYZ = step(x0.zww, x0.yyz);
    i0.x = isX.x + isX.y + isX.z;
    i0.yzw = 1.0 - isX;
    i0.y += isYZ.x + isYZ.y;
    i0.zw += 1.0 - isYZ.xy;
    i0.z += isYZ.z;
    i0.w += 1.0 - isYZ.z;

    vec4 i3 = clamp(i0, 0.0, 1.0);
    vec4 i2 = clamp(i0 - 1.0, 0.0, 1.0);
    vec4 i1 = clamp(i0 - 2.0, 0.0, 1.0);

    vec4 x1 = x0 - i1 + C.xxxx;
    vec4 x2 = x0 - i2 + C.yyyy;
    vec4 x3 = x0 - i3 + C.zzzz;
    vec4 x4 = x0 + C.wwww;

    i = mod289(i);
    float j0 = permute(permute(permute(permute(i.w) + i.z) + i.y) + i.x);
    vec4 j1 = permute(
      permute(
        permute(
          permute(i.w + vec4(i1.w, i2.w, i3.w, 1.0))
          + i.z + vec4(i1.z, i2.z, i3.z, 1.0)
        )
        + i.y + vec4(i1.y, i2.y, i3.y, 1.0)
      )
      + i.x + vec4(i1.x, i2.x, i3.x, 1.0)
    );

    vec4 ip = vec4(1.0 / 294.0, 1.0 / 49.0, 1.0 / 7.0, 0.0);

    vec4 p0 = grad4(j0, ip);
    vec4 p1 = grad4(j1.x, ip);
    vec4 p2 = grad4(j1.y, ip);
    vec4 p3 = grad4(j1.z, ip);
    vec4 p4 = grad4(j1.w, ip);

    vec4 norm = taylorInvSqrt(vec4(
      dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)
    ));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;
    p4 *= taylorInvSqrt(dot(p4, p4));

    vec3 m0 = max(0.6 - vec3(dot(x0, x0), dot(x1, x1), dot(x2, x2)), 0.0);
    vec2 m1 = max(0.6 - vec2(dot(x3, x3), dot(x4, x4)), 0.0);
    m0 = m0 * m0;
    m1 = m1 * m1;

    return 49.0 * (
      dot(m0 * m0, vec3(dot(p0, x0), dot(p1, x1), dot(p2, x2)))
      + dot(m1 * m1, vec2(dot(p3, x3), dot(p4, x4)))
    );
  }

  vec3 cubicBezier(vec3 p0, vec3 p1, vec3 p2, vec3 p3, float t) {
    float it = 1.0 - t;
    return
      it * it * it * p0 +
      3.0 * it * it * t * p1 +
      3.0 * it * t * t * p2 +
      t * t * t * p3;
  }

  float smootherstep(float t) {
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  }

  vec3 rotateAxis(vec3 v, vec3 axis, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
  }

  void main() {
    float delay = aDelay * ${DRAG_MORPH_DELAY_FRACTION.toFixed(2)};
    float raw = clamp((uProgress - delay) / max(0.0001, 1.0 - delay), 0.0, 1.0);
    float p = smootherstep(raw);

    vec3 pos = cubicBezier(position, aCtrl1, aCtrl2, aTarget, p);

    float envelope = pow(max(0.0, sin(p * PI)), 1.35);

    // Shared ABC vortex field. Each component is independent of its own axis,
    // so divergence is zero; nearby particles sample related transport vectors.
    vec3 q = pos * 0.72;
    float time = uTime * 0.24;
    vec3 flow = vec3(
      sin(q.z + time) + 0.7 * cos(q.y - time * 0.8),
      sin(q.x + time * 0.6) + 0.8 * cos(q.z + time),
      0.7 * sin(q.y - time * 0.8) + cos(q.x + time * 0.6)
    ) * 0.6;
    float influence = mix(0.85, 1.15, aSeed);
    pos += flow * envelope * uMorphNoise * influence;

    // A shared vortex axis preserves local coherence, with gentle differential
    // rotation through depth instead of unrelated particle-specific axes.
    float swirlAngle = envelope * uSwirl * (0.28 + position.y * 0.06);
    pos = rotateAxis(pos, normalize(vec3(0.2, 1.0, 0.3)), swirlAngle);

    float release = smoothstep(0.0, 0.38, p);
    float settle = 1.0 - smoothstep(0.58, 1.0, p);
    float spread = release * settle * uDispersion;
    vec3 radial = normalize(pos + vec3(0.0001));
    float travel = 0.18 + pow(aSeed, 4.0) * 1.45;
    pos += (radial * travel + flow * influence * 0.7
      + aScatter * (0.25 + aSeed * 0.95)) * spread;

    // Gentle wave undulation while the wave formation is active.
    float wave = sin(pos.x * 2.1 + uTime * 0.8) * 0.1
      + cos(pos.z * 1.7 - uTime * 0.65) * 0.085
      + sin((pos.x + pos.z) * 1.2 + uTime * 0.55) * 0.05;
    pos.y += wave * uWaveMix;

    // Idle 4D noise, faded out while dispersing.
    float idle = uIdleNoise * (1.0 - envelope);
    if (idle > 0.0001) {
      vec4 np = vec4(pos * uNoiseFrequency, uTime * uNoiseSpeed + aPhase);
      pos += vec3(
        snoise(np),
        snoise(np + 19.19),
        snoise(np + 43.43)
      ) * idle;
    }

    // Local pointer repulsion.
    vec3 away = pos - uPointer;
    float distance = length(away);
    pos += normalize(away + vec3(0.0001)) *
      uPointerStrength * exp(-distance * distance * 2.4);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float perspective = uPointScale / max(-mvPosition.z, 0.1);
    float variedSize = mix(1.0, aSize, uSizeVariation);
    float size = variedSize * uParticleSize * perspective;
    gl_PointSize = clamp(size, 1.6 * uPixelRatio, uMaxPointSize);

    vec3 color = mix(aColorFrom, aColorTo, smoothstep(0.12, 0.92, uProgress));
    float shimmer = 0.93 + sin(uTime * 1.7 + aPhase) * 0.07;
    float brightness = aBrightness * shimmer;
    // Conserve light when a subpixel particle is drawn with a larger sprite.
    float coverage = min(1.0, size / gl_PointSize);

    vColor = color;
    vBrightness = brightness;
    vFade = coverage * coverage;
  }
`;

const PARTICLE_FRAGMENT = /* glsl */ `
  uniform float uIntensity;

  varying vec3 vColor;
  varying float vBrightness;
  varying float vFade;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float distanceToCenter = length(uv);

    // One emission profile: avoid multiplying the core falloff into RGB and
    // alpha separately, which previously erased most subpixel particles.
    float core = 1.0 - smoothstep(0.12, 0.28, distanceToCenter);
    float halo = exp(-distanceToCenter * distanceToCenter * 24.0);
    float edge = 1.0 - smoothstep(0.4, 0.5, distanceToCenter);
    float alpha = (core * 0.8 + halo * 0.2) * edge;
    if (alpha < 0.008) discard;
    gl_FragColor = vec4(vColor * vBrightness * uIntensity, alpha * vFade);
  }
`;

const STAR_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aBrightness;

  uniform float uPixelRatio;

  varying float vBrightness;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aSize * uPixelRatio;
    vBrightness = aBrightness;
  }
`;

const STAR_FRAGMENT = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uColor;

  varying float vBrightness;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float alpha = (1.0 - smoothstep(0.1, 0.5, d)) * vBrightness * uOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

/* -------------------------------------------------------------------------- */
/* Engine                                                                     */
/* -------------------------------------------------------------------------- */

interface EngineSettings {
  particleCount: number;
  particleSize: number;
  particleSizeVariation: number;
  initialShape: ParticleShape;
  shapes: ParticleShape[];
  morphDuration: number;
  morphDispersion: number;
  swirlStrength: number;
  idleNoiseStrength: number;
  morphNoiseStrength: number;
  noiseFrequency: number;
  noiseSpeed: number;
  palette: Palette;
  paletteSignature: string;
  backgroundColor: string;
  glowIntensity: number;
  bloomRadius: number;
  bloomThreshold: number;
  autoRotate: boolean;
  rotationSpeed: number;
  cameraDistance: number;
  cameraFov: number;
  enableZoom: boolean;
  zoomSensitivity: number;
  minCameraDistance: number;
  maxCameraDistance: number;
  enableClickMorph: boolean;
  enablePointerInteraction: boolean;
  pointerStrength: number;
  showStarfield: boolean;
  starCount: number;
  starOpacity: number;
  autoplay: boolean;
  autoplayInterval: number;
  maxDpr: number;
  respectReducedMotion: boolean;
  onShapeChange?: (shape: ParticleShape) => void;
  onMorphStart?: (from: ParticleShape, to: ParticleShape) => void;
  onMorphComplete?: (shape: ParticleShape) => void;
}

interface EngineCallbacks {
  onReady: () => void;
  onStatus: (
    phase: "initializing" | "idle" | "morphing",
    shape: ParticleShape,
  ) => void;
  onFailure: () => void;
  onContextLost: () => void;
  onContextRestored: () => void;
}

interface ShapeCacheEntry {
  positions: Float32Array;
  colors: Float32Array;
}

interface PerParticleIdentity {
  sizes: Float32Array;
  brightness: Float32Array;
  seeds: Float32Array;
  phases: Float32Array;
  delays: Float32Array;
  scatter: Float32Array;
  axes: Float32Array;
}

const WAVE_STRENGTH: Record<ParticleShape, number> = {
  sphere: 0,
  cube: 0,
  pyramid: 0,
  torus: 0.1,
  galaxy: 0.05,
  wave: 1,
};

function createParticleIdentity(count: number): PerParticleIdentity {
  const random = mulberry32(0x51ed270b);
  const sizes = new Float32Array(count);
  const brightness = new Float32Array(count);
  const seeds = new Float32Array(count);
  const phases = new Float32Array(count);
  const delays = new Float32Array(count);
  const scatter = new Float32Array(count * 3);
  const axes = new Float32Array(count * 3);

  for (let i = 0; i < count; i += 1) {
    // Continuous distributions: visible main material with a fine lower tail
    // and a small, smooth bright tail, without categorical brightness bands.
    const sizeRoll = random();
    sizes[i] = 0.6 + Math.pow(sizeRoll, 2.2) * 1.1;
    brightness[i] = 0.36 + Math.pow(random(), 3.2) * 1.6;

    seeds[i] = random();
    phases[i] = random() * Math.PI * 2;
    delays[i] = random();

    const theta = random() * Math.PI * 2;
    const phi = Math.acos(2 * random() - 1);
    const sx = Math.sin(phi) * Math.cos(theta);
    const sy = Math.cos(phi);
    const sz = Math.sin(phi) * Math.sin(theta);
    scatter[i * 3] = sx;
    scatter[i * 3 + 1] = sy;
    scatter[i * 3 + 2] = sz;

    const ax = random() * 2 - 1;
    const ay = random() * 2 - 1;
    const az = random() * 2 - 1;
    const length = Math.max(1e-4, Math.hypot(ax, ay, az));
    axes[i * 3] = ax / length;
    axes[i * 3 + 1] = ay / length;
    axes[i * 3 + 2] = az / length;
  }

  return {
    sizes,
    brightness,
    seeds,
    phases,
    delays,
    scatter,
    axes,
  };
}

interface MorphState {
  from: ParticleShape;
  to: ParticleShape;
  start: number;
  duration: number;
}

function cubicBezier(
  p0: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number],
  p3: [number, number, number],
  t: number,
): [number, number, number] {
  const it = 1 - t;
  const a = it * it * it;
  const b = 3 * it * it * t;
  const c = 3 * it * t * t;
  const d = t * t * t;
  return [
    a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
    a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1],
    a * p0[2] + b * p1[2] + c * p2[2] + d * p3[2],
  ];
}

function rotateAxis(
  v: [number, number, number],
  axis: [number, number, number],
  angle: number,
): [number, number, number] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dot = v[0] * axis[0] + v[1] * axis[1] + v[2] * axis[2];
  const crossX = axis[1] * v[2] - axis[2] * v[1];
  const crossY = axis[2] * v[0] - axis[0] * v[2];
  const crossZ = axis[0] * v[1] - axis[1] * v[0];
  return [
    v[0] * c + crossX * s + axis[0] * dot * (1 - c),
    v[1] * c + crossY * s + axis[1] * dot * (1 - c),
    v[2] * c + crossZ * s + axis[2] * dot * (1 - c),
  ];
}

function smoothstep(edge0: number, edge1: number, x: number) {
  // GLSL-compatible smoothstep: clamp then cubic
  x = Math.max(edge0, Math.min(edge1, x));
  const t = (x - edge0) / (edge1 - edge0);
  return t * t * (3 - 2 * t);
}

function smootherstep(t: number) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export interface ParticleMorphEngine {
  updateSettings: (settings: EngineSettings) => void;
  next: () => void;
  previous: () => void;
  morphTo: (shape: ParticleShape) => void;
  resetZoom: () => void;
  dispose: () => void;
}

export function createParticleMorphEngine(
  canvas: HTMLCanvasElement,
  stage: HTMLElement,
  initialSettings: EngineSettings,
  callbacks: EngineCallbacks,
): ParticleMorphEngine {
  let settings = initialSettings;

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      canvas,
      alpha: false,
      antialias: false,
      powerPreference: "high-performance",
    });
  } catch (error) {
    callbacks.onFailure();
    throw error;
  }

  let disposed = false;
  let running = false;
  let inView = true;
  let pageVisible =
    typeof document === "undefined" || document.visibilityState !== "hidden";
  let raf = 0;
  let lastTimestamp = 0;
  let elapsed = 0;
  let azimuth = 0.6;
  let currentDistance = initialSettings.cameraDistance;
  let targetDistance = initialSettings.cameraDistance;
  let morph: MorphState | null = null;
  let currentShape: ParticleShape = initialSettings.initialShape;
  let targetShape: ParticleShape = initialSettings.initialShape;
  let autoplayTimer = 0;
  let pointerActive = false;
  const pointerTarget = new Vector3(0, 0, 0);
  const pointerCurrent = new Vector3(0, 0, 0);
  let pointerAmount = 0;
  let initialized = false;
  let currentPaletteKey = initialSettings.paletteSignature;

  const scene = new Scene();
  const camera = new PerspectiveCamera(initialSettings.cameraFov, 1, 0.1, 120);
  camera.position.set(0, 1.6, 7.4);

  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const count = Math.max(500, Math.round(initialSettings.particleCount));
  const identity = createParticleIdentity(count);
  const shapeCache = new Map<ParticleShape, ShapeCacheEntry>();

  const positionArray = new Float32Array(count * 3);
  const targetArray = new Float32Array(count * 3);
  const ctrl1Array = new Float32Array(count * 3);
  const ctrl2Array = new Float32Array(count * 3);
  const colorFromArray = new Float32Array(count * 3);
  const colorToArray = new Float32Array(count * 3);
  let waveFrom = WAVE_STRENGTH[initialSettings.initialShape];
  let waveTo = waveFrom;

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positionArray, 3));
  geometry.setAttribute("aTarget", new BufferAttribute(targetArray, 3));
  geometry.setAttribute("aCtrl1", new BufferAttribute(ctrl1Array, 3));
  geometry.setAttribute("aCtrl2", new BufferAttribute(ctrl2Array, 3));
  geometry.setAttribute("aColorFrom", new BufferAttribute(colorFromArray, 3));
  geometry.setAttribute("aColorTo", new BufferAttribute(colorToArray, 3));
  geometry.setAttribute("aScatter", new BufferAttribute(identity.scatter, 3));
  geometry.setAttribute("aAxis", new BufferAttribute(identity.axes, 3));
  geometry.setAttribute("aSeed", new BufferAttribute(identity.seeds, 1));
  geometry.setAttribute("aSize", new BufferAttribute(identity.sizes, 1));
  geometry.setAttribute(
    "aBrightness",
    new BufferAttribute(identity.brightness, 1),
  );
  geometry.setAttribute("aPhase", new BufferAttribute(identity.phases, 1));
  geometry.setAttribute("aDelay", new BufferAttribute(identity.delays, 1));

  const uniforms = {
    uTime: { value: 0 },
    uProgress: { value: 1 },
    uDispersion: { value: initialSettings.morphDispersion },
    uSwirl: { value: initialSettings.swirlStrength },
    uMorphNoise: { value: initialSettings.morphNoiseStrength },
    uIdleNoise: { value: initialSettings.idleNoiseStrength },
    uNoiseFrequency: { value: initialSettings.noiseFrequency },
    uNoiseSpeed: { value: initialSettings.noiseSpeed },
    uWaveMix: { value: waveFrom },
    uParticleSize: { value: initialSettings.particleSize },
    uSizeVariation: { value: initialSettings.particleSizeVariation },
    uPixelRatio: { value: 1 },
    uPointScale: { value: 1 },
    uMaxPointSize: { value: 5 },
    uIntensity: { value: 1.25 },
    uPointer: { value: new Vector3() },
    uPointerStrength: { value: 0 },
  };

  const material = new ShaderMaterial({
    uniforms,
    vertexShader: PARTICLE_VERTEX,
    fragmentShader: PARTICLE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: AdditiveBlending,
  });

  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 1;
  scene.add(points);

  // Starfield -----------------------------------------------------------------
  const maxStars = 1400;
  const starPositions = new Float32Array(maxStars * 3);
  const starSizes = new Float32Array(maxStars);
  const starBrightness = new Float32Array(maxStars);
  const starRandom = mulberry32(0x7f1c22d1);
  for (let i = 0; i < maxStars; i += 1) {
    const theta = starRandom() * Math.PI * 2;
    const phi = Math.acos(2 * starRandom() - 1);
    const radius = 18 + starRandom() * 22;
    starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
    starPositions[i * 3 + 1] = Math.cos(phi) * radius;
    starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;
    starSizes[i] = 0.45 + Math.pow(starRandom(), 3) * 1.9;
    starBrightness[i] = 0.25 + Math.pow(starRandom(), 2.5) * 0.85;
  }
  const starGeometry = new BufferGeometry();
  starGeometry.setAttribute("position", new BufferAttribute(starPositions, 3));
  starGeometry.setAttribute("aSize", new BufferAttribute(starSizes, 1));
  starGeometry.setAttribute(
    "aBrightness",
    new BufferAttribute(starBrightness, 1),
  );
  const starUniforms = {
    uOpacity: { value: initialSettings.starOpacity },
    uColor: { value: new Color(0xfff3d0) },
    uPixelRatio: { value: 1 },
  };
  const starMaterial = new ShaderMaterial({
    uniforms: starUniforms,
    vertexShader: STAR_VERTEX,
    fragmentShader: STAR_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const stars = new Points(starGeometry, starMaterial);
  stars.frustumCulled = false;
  stars.renderOrder = 0;
  stars.visible = initialSettings.showStarfield;
  scene.add(stars);

  // Post-processing -----------------------------------------------------------
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  const bloomPass = new UnrealBloomPass(
    new Vector2(1, 1),
    initialSettings.glowIntensity,
    initialSettings.bloomRadius,
    initialSettings.bloomThreshold,
  );
  composer.addPass(bloomPass);
  const darkOutput = new OutputPass();
  composer.addPass(darkOutput);

  // Accumulate particles and bloom on black first. Adding their light directly
  // to a white framebuffer erases both their colour and their silhouette.
  const lightOutput = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, paper: { value: new Color() } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec3 paper;
      varying vec2 vUv;
      void main() {
        vec3 emission = texture2D(tDiffuse, vUv).rgb;
        float energy = max(max(emission.r, emission.g), emission.b);
        vec3 hue = emission / max(energy, 0.00001);
        vec3 pigment = pow(hue, vec3(1.6)) * 0.26;
        float coverage = 1.0 - exp(-3.2 * sqrt(energy));
        gl_FragColor = vec4(mix(paper, pigment, coverage), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  composer.addPass(lightOutput);

  const setBackground = (background: string) => {
    const paper = lightOutput.uniforms.paper!.value as Color;
    paper.set(background);
    const luminance = 0.2126 * paper.r + 0.7152 * paper.g + 0.0722 * paper.b;
    lightOutput.enabled = luminance > 0.18;
    darkOutput.enabled = !lightOutput.enabled;
    renderer.setClearColor(lightOutput.enabled ? 0x000000 : paper, 1);
  };
  setBackground(initialSettings.backgroundColor);

  const pointerRaycaster = new Raycaster();
  const pointerPlane = new Plane();
  const pointerPlanePoint = new Vector3();
  const pointerPlaneOrigin = new Vector3();
  const pointerNdc = new Vector2();

  /* -- helpers ------------------------------------------------------------- */

  const setPositionsFrom = (source: Float32Array) => {
    positionArray.set(source);
    (geometry.getAttribute("position") as BufferAttribute).needsUpdate = true;
  };

  const setTargetFrom = (source: Float32Array) => {
    targetArray.set(source);
    (geometry.getAttribute("aTarget") as BufferAttribute).needsUpdate = true;
  };

  const setColorsFrom = (source: Float32Array) => {
    colorFromArray.set(source);
    (geometry.getAttribute("aColorFrom") as BufferAttribute).needsUpdate = true;
  };

  const setColorsTo = (source: Float32Array) => {
    colorToArray.set(source);
    (geometry.getAttribute("aColorTo") as BufferAttribute).needsUpdate = true;
  };

  const buildShape = (shape: ParticleShape): ShapeCacheEntry => {
    const cached = shapeCache.get(shape);
    if (cached) return cached;
    const positions = generateShapePositions(shape, count);
    const colors = generateShapeColors(shape, positions, settings.palette);
    const entry = { positions, colors };
    shapeCache.set(shape, entry);
    return entry;
  };

  const rebuildColors = () => {
    for (const [shape, entry] of shapeCache) {
      entry.colors = generateShapeColors(
        shape,
        entry.positions,
        settings.palette,
      );
    }
  };

  const computeControlPoints = (
    source: Float32Array,
    target: Float32Array,
    dispersion: number,
  ) => {
    // Source and destination neighborhoods share a transport direction.
    // Per-particle seeds vary travel, not the direction of the field.
    const spreadScale = dispersion * reducedScale();
    const transitionPhase = SHAPE_SEQUENCE.indexOf(targetShape) * 0.73;
    const transport = (x: number, y: number, z: number): Vec3 => [
      Math.sin(z * 0.72 + transitionPhase) * 0.65 + Math.cos(y * 0.72) * 0.4,
      Math.sin(x * 0.72) * 0.5 + Math.cos(z * 0.72 + transitionPhase) * 0.35,
      Math.sin(y * 0.72) * 0.65 + Math.cos(x * 0.72) * 0.4,
    ];
    for (let i = 0; i < count; i += 1) {
      const sourcePoint = read3(source, i);
      const targetPoint = read3(target, i);
      const sourceLength = Math.max(0.001, Math.hypot(...sourcePoint));
      const targetLength = Math.max(0.001, Math.hypot(...targetPoint));
      const seed = readNumber(identity.seeds, i);
      const amount = spreadScale * (0.7 + seed * 0.6);
      const outward = transport(...sourcePoint);
      const inward = transport(...targetPoint);
      for (let axis = 0; axis < 3; axis += 1) {
        ctrl1Array[i * 3 + axis] =
          sourcePoint[axis]! +
          ((sourcePoint[axis]! / sourceLength) * 0.85 + outward[axis]!) *
            amount;
        ctrl2Array[i * 3 + axis] =
          targetPoint[axis]! +
          ((targetPoint[axis]! / targetLength) * 0.85 - inward[axis]! * 0.75) *
            amount;
      }
    }
    (geometry.getAttribute("aCtrl1") as BufferAttribute).needsUpdate = true;
    (geometry.getAttribute("aCtrl2") as BufferAttribute).needsUpdate = true;
  };

  const captureCurrentPositions = () => {
    if (!morph) return;
    const progress = uniforms.uProgress.value;
    const dispersion = settings.morphDispersion * reducedScale();
    const swirl = settings.swirlStrength * reducedScale();
    const flowStrength = settings.morphNoiseStrength * reducedScale();
    const time = elapsed;

    for (let i = 0; i < count; i += 1) {
      const seed = readNumber(identity.seeds, i);
      const delayFraction =
        readNumber(identity.delays, i) * DRAG_MORPH_DELAY_FRACTION;
      const raw = clamp(
        (progress - delayFraction) / Math.max(0.0001, 1 - delayFraction),
        0,
        1,
      );
      const p = smootherstep(raw);
      const source = read3(positionArray, i);
      const c1 = read3(ctrl1Array, i);
      const c2 = read3(ctrl2Array, i);
      const target = read3(targetArray, i);
      let result = cubicBezier(source, c1, c2, target, p);
      const envelope = Math.pow(Math.max(0, Math.sin(p * Math.PI)), 1.35);

      const q = result.map((v) => v * 0.72) as Vec3;
      const t = time * 0.24;
      const flow: Vec3 = [
        (Math.sin(q[2] + t) + 0.7 * Math.cos(q[1] - t * 0.8)) * 0.6,
        (Math.sin(q[0] + t * 0.6) + 0.8 * Math.cos(q[2] + t)) * 0.6,
        (0.7 * Math.sin(q[1] - t * 0.8) + Math.cos(q[0] + t * 0.6)) * 0.6,
      ];
      const influence = 0.85 + seed * 0.3;
      result = result.map(
        (v, axis) => v + flow[axis]! * envelope * flowStrength * influence,
      ) as Vec3;
      const axisLength = Math.hypot(0.2, 1, 0.3);
      result = rotateAxis(
        result,
        [0.2 / axisLength, 1 / axisLength, 0.3 / axisLength],
        envelope * swirl * (0.28 + source[1] * 0.06),
      );
      const spread =
        smoothstep(0, 0.38, p) * (1 - smoothstep(0.58, 1, p)) * dispersion;
      const radialLength = Math.max(
        0.0001,
        Math.hypot(result[0] + 0.0001, result[1] + 0.0001, result[2] + 0.0001),
      );
      const travel = 0.18 + Math.pow(seed, 4) * 1.45;
      const scatter = read3(identity.scatter, i);
      result = result.map(
        (v, axis) =>
          v +
          (((v + 0.0001) / radialLength) * travel +
            flow[axis]! * influence * 0.7 +
            scatter[axis]! * (0.25 + seed * 0.95)) *
            spread,
      ) as Vec3;

      positionArray[i * 3] = result[0];
      positionArray[i * 3 + 1] = result[1];
      positionArray[i * 3 + 2] = result[2];

      const colorMix = smoothstep(0.12, 0.92, progress);
      const from = read3(colorFromArray, i);
      const to = read3(colorToArray, i);
      const blended = mix3(from, to, colorMix);
      colorFromArray[i * 3] = blended[0];
      colorFromArray[i * 3 + 1] = blended[1];
      colorFromArray[i * 3 + 2] = blended[2];
    }
    (geometry.getAttribute("position") as BufferAttribute).needsUpdate = true;
    (geometry.getAttribute("aColorFrom") as BufferAttribute).needsUpdate = true;
  };

  const finishMorph = () => {
    if (!morph) return;
    const finished = morph.to;
    const entry = buildShape(finished);
    setPositionsFrom(entry.positions);
    setTargetFrom(entry.positions);
    colorFromArray.set(entry.colors);
    colorToArray.set(entry.colors);
    (geometry.getAttribute("aColorFrom") as BufferAttribute).needsUpdate = true;
    (geometry.getAttribute("aColorTo") as BufferAttribute).needsUpdate = true;
    waveFrom = WAVE_STRENGTH[finished];
    waveTo = waveFrom;
    uniforms.uWaveMix.value = waveFrom;
    uniforms.uProgress.value = 1;
    currentShape = finished;
    targetShape = finished;
    morph = null;
    autoplayTimer = 0;
    callbacks.onStatus("idle", currentShape);
    settings.onMorphComplete?.(finished);
    settings.onShapeChange?.(finished);
  };

  const startMorph = (to: ParticleShape) => {
    if (disposed) return;
    const entry = buildShape(to);
    if (morph) {
      captureCurrentPositions();
    } else {
      const current = buildShape(currentShape);
      setPositionsFrom(current.positions);
      setTargetFrom(current.positions);
      setColorsFrom(colorToArray);
    }
    setTargetFrom(entry.positions);
    setColorsTo(entry.colors);
    computeControlPoints(positionArray, targetArray, settings.morphDispersion);
    waveFrom = uniforms.uWaveMix.value;
    waveTo = WAVE_STRENGTH[to];
    uniforms.uProgress.value = 0;
    const duration =
      settings.respectReducedMotion && prefersReducedMotion()
        ? Math.min(settings.morphDuration, 900)
        : settings.morphDuration;
    morph = {
      from: targetShape,
      to,
      start: performance.now(),
      duration: Math.max(120, duration),
    };
    targetShape = to;
    autoplayTimer = 0;
    callbacks.onStatus("morphing", to);
    settings.onMorphStart?.(morph.from, to);
    ensureRunning();
  };

  const resolveNextShape = (direction: 1 | -1) => {
    const sequence =
      settings.shapes.length > 0 ? settings.shapes : SHAPE_SEQUENCE;
    const index = sequence.indexOf(targetShape);
    if (index === -1) return sequence[0] ?? "sphere";
    const next = (index + direction + sequence.length) % sequence.length;
    return sequence[next] as ParticleShape;
  };

  const next = () => {
    if (!settings.enableClickMorph) return;
    startMorph(resolveNextShape(1));
  };

  const previous = () => {
    startMorph(resolveNextShape(-1));
  };

  const morphTo = (shape: ParticleShape) => {
    if (shape === targetShape && !morph) return;
    startMorph(shape);
  };

  const resetZoom = () => {
    targetDistance = clamp(
      settings.cameraDistance,
      settings.minCameraDistance,
      settings.maxCameraDistance,
    );
  };

  const prefersReducedMotion = () =>
    settings.respectReducedMotion &&
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const reducedScale = () => (prefersReducedMotion() ? 0.3 : 1);

  /* -- resize -------------------------------------------------------------- */

  const resize = () => {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (width < 2 || height < 2) return;
    const dpr = Math.min(
      Math.max(1, window.devicePixelRatio || 1),
      Math.max(1, settings.maxDpr),
    );
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(dpr);
    composer.setSize(width, height);
    camera.aspect = width / height;
    camera.fov = settings.cameraFov;
    camera.updateProjectionMatrix();
    uniforms.uPixelRatio.value = dpr;
    const gl = renderer.getContext();
    const pointRange = gl.getParameter(
      gl.ALIASED_POINT_SIZE_RANGE,
    ) as Float32Array;
    uniforms.uMaxPointSize.value = Math.min(5 * dpr, pointRange[1] ?? 5 * dpr);
    starUniforms.uPixelRatio.value = dpr;
    uniforms.uPointScale.value =
      (height * dpr) / (2 * Math.tan((settings.cameraFov * Math.PI) / 360));
  };

  /* -- loop ---------------------------------------------------------------- */

  const updateCamera = (delta: number) => {
    const reduced = prefersReducedMotion();
    if (settings.autoRotate && !reduced) {
      azimuth += settings.rotationSpeed * delta;
    }
    const damping = 1 - Math.exp(-10 * delta);
    currentDistance += (targetDistance - currentDistance) * damping;
    const elevation = CAMERA_ELEVATION;
    const horizontal = Math.cos(elevation) * currentDistance;
    camera.position.set(
      Math.sin(azimuth) * horizontal,
      Math.sin(elevation) * currentDistance,
      Math.cos(azimuth) * horizontal,
    );
    camera.lookAt(0, 0, 0);
  };

  const step = (delta: number, now: number) => {
    elapsed += delta;
    uniforms.uTime.value = elapsed;

    if (morph) {
      const progress = clamp((now - morph.start) / morph.duration, 0, 1);
      uniforms.uProgress.value = progress;
      uniforms.uWaveMix.value =
        waveFrom + (waveTo - waveFrom) * smootherstep(progress);
      if (progress >= 1) {
        finishMorph();
      }
    } else if (settings.autoplay) {
      autoplayTimer += delta * 1000;
      if (autoplayTimer >= Math.max(800, settings.autoplayInterval)) {
        autoplayTimer = 0;
        startMorph(resolveNextShape(1));
      }
    } else {
      autoplayTimer = 0;
    }

    uniforms.uDispersion.value = settings.morphDispersion * reducedScale();
    uniforms.uSwirl.value = settings.swirlStrength * reducedScale();
    uniforms.uMorphNoise.value = settings.morphNoiseStrength * reducedScale();
    uniforms.uIdleNoise.value =
      settings.idleNoiseStrength * (prefersReducedMotion() ? 0.15 : 1);

    if (settings.enablePointerInteraction) {
      pointerCurrent.lerp(pointerTarget, 1 - Math.exp(-8 * delta));
      pointerAmount +=
        ((pointerActive ? 1 : 0) - pointerAmount) * (1 - Math.exp(-6 * delta));
      uniforms.uPointer.value.copy(pointerCurrent);
      uniforms.uPointerStrength.value =
        settings.pointerStrength * pointerAmount;
    } else if (uniforms.uPointerStrength.value !== 0) {
      uniforms.uPointerStrength.value = 0;
    }

    updateCamera(delta);
    composer.render();
  };

  const frame = (now: number) => {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const delta = Math.min(0.05, Math.max(0, (now - lastTimestamp) / 1000));
    lastTimestamp = now;
    step(delta, now);
  };

  const ensureRunning = () => {
    if (disposed || running) return;
    if (!inView || !pageVisible) return;
    running = true;
    lastTimestamp = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const stopRunning = () => {
    if (!running) return;
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };

  /* -- input --------------------------------------------------------------- */

  const onPointerMove = (event: PointerEvent) => {
    if (!settings.enablePointerInteraction) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    pointerNdc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    pointerRaycaster.setFromCamera(pointerNdc, camera);
    pointerPlane.setFromNormalAndCoplanarPoint(
      camera.getWorldDirection(pointerPlanePoint).negate(),
      pointerPlaneOrigin,
    );
    const hit = pointerRaycaster.ray.intersectPlane(
      pointerPlane,
      pointerPlanePoint,
    );
    if (hit) {
      pointerTarget.copy(hit);
      pointerActive = true;
    }
  };

  const onPointerLeave = () => {
    pointerActive = false;
  };

  const normalizeWheel = (event: WheelEvent) => {
    if (event.deltaMode === 1) return event.deltaY * 16;
    if (event.deltaMode === 2) return event.deltaY * 100;
    return event.deltaY;
  };

  const onWheel = (event: WheelEvent) => {
    if (!settings.enableZoom) return;
    const delta = normalizeWheel(event);
    if (delta === 0) return;
    const nextDistance =
      targetDistance * Math.exp(delta * settings.zoomSensitivity);
    const atMax =
      targetDistance >= settings.maxCameraDistance - 0.01 &&
      nextDistance >= targetDistance;
    const atMin =
      targetDistance <= settings.minCameraDistance + 0.01 &&
      nextDistance <= targetDistance;
    if (atMax || atMin) return;
    event.preventDefault();
    event.stopPropagation();
    targetDistance = clamp(
      nextDistance,
      settings.minCameraDistance,
      settings.maxCameraDistance,
    );
  };

  const onVisibility = () => {
    pageVisible = document.visibilityState !== "hidden";
    if (pageVisible) ensureRunning();
    else stopRunning();
  };

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);

  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      inView = Boolean(entry?.isIntersecting);
      if (inView) ensureRunning();
      else stopRunning();
    },
    { rootMargin: "120px 0px" },
  );
  intersectionObserver.observe(stage);

  const onContextLost = (event: Event) => {
    event.preventDefault();
    stopRunning();
    callbacks.onContextLost();
  };

  const onContextRestored = () => {
    callbacks.onContextRestored();
  };

  stage.addEventListener("pointermove", onPointerMove);
  stage.addEventListener("pointerleave", onPointerLeave);
  stage.addEventListener("wheel", onWheel, { passive: false });
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", onContextLost);
  canvas.addEventListener("webglcontextrestored", onContextRestored);

  /* -- initialize ---------------------------------------------------------- */

  const entry = buildShape(initialSettings.initialShape);
  setPositionsFrom(entry.positions);
  setTargetFrom(entry.positions);
  setColorsFrom(entry.colors);
  setColorsTo(entry.colors);
  currentShape = initialSettings.initialShape;
  targetShape = initialSettings.initialShape;
  waveFrom = WAVE_STRENGTH[initialSettings.initialShape];
  waveTo = waveFrom;
  uniforms.uWaveMix.value = waveFrom;
  uniforms.uProgress.value = 1;
  uniforms.uDispersion.value = initialSettings.morphDispersion;
  uniforms.uSwirl.value = initialSettings.swirlStrength;
  uniforms.uMorphNoise.value = initialSettings.morphNoiseStrength;
  uniforms.uIdleNoise.value = initialSettings.idleNoiseStrength;
  uniforms.uNoiseFrequency.value = initialSettings.noiseFrequency;
  uniforms.uNoiseSpeed.value = initialSettings.noiseSpeed;
  uniforms.uParticleSize.value = initialSettings.particleSize;
  uniforms.uSizeVariation.value = initialSettings.particleSizeVariation;
  starUniforms.uOpacity.value = initialSettings.starOpacity;
  stars.visible = initialSettings.showStarfield;
  starGeometry.setDrawRange(0, Math.min(maxStars, initialSettings.starCount));
  bloomPass.strength = initialSettings.glowIntensity;
  bloomPass.radius = initialSettings.bloomRadius;
  bloomPass.threshold = initialSettings.bloomThreshold;
  resize();

  const updateSettings = (nextSettings: EngineSettings) => {
    if (settings.backgroundColor !== nextSettings.backgroundColor) {
      setBackground(nextSettings.backgroundColor);
    }
    settings = nextSettings;
    uniforms.uParticleSize.value = nextSettings.particleSize;
    uniforms.uSizeVariation.value = nextSettings.particleSizeVariation;
    uniforms.uNoiseFrequency.value = nextSettings.noiseFrequency;
    uniforms.uNoiseSpeed.value = nextSettings.noiseSpeed;
    uniforms.uIdleNoise.value = nextSettings.idleNoiseStrength;
    uniforms.uMorphNoise.value = nextSettings.morphNoiseStrength;
    bloomPass.strength = nextSettings.glowIntensity;
    bloomPass.radius = nextSettings.bloomRadius;
    bloomPass.threshold = nextSettings.bloomThreshold;
    starUniforms.uOpacity.value = nextSettings.starOpacity;
    stars.visible = nextSettings.showStarfield;
    starGeometry.setDrawRange(
      0,
      Math.min(maxStars, Math.max(0, nextSettings.starCount)),
    );
    if (nextSettings.cameraFov !== camera.fov) {
      camera.fov = nextSettings.cameraFov;
      camera.updateProjectionMatrix();
      resize();
    }
    if (nextSettings.paletteSignature !== currentPaletteKey) {
      currentPaletteKey = nextSettings.paletteSignature;
      rebuildColors();
      const fromEntry = buildShape(currentShape);
      const toEntry = buildShape(targetShape);
      setColorsFrom(fromEntry.colors);
      setColorsTo(toEntry.colors);
    }
    if (!morph) {
      targetDistance = clamp(
        targetDistance,
        nextSettings.minCameraDistance,
        nextSettings.maxCameraDistance,
      );
    }
  };

  callbacks.onStatus("initializing", currentShape);
  // Proceed one frame before painting so point sizes and bloom targets are set.
  requestAnimationFrame(() => {
    if (disposed) return;
    resize();
    initialized = true;
    callbacks.onReady();
    callbacks.onStatus("idle", currentShape);
    ensureRunning();
  });

  return {
    updateSettings,
    next,
    previous,
    morphTo,
    resetZoom,
    dispose: () => {
      disposed = true;
      stopRunning();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      stage.removeEventListener("pointermove", onPointerMove);
      stage.removeEventListener("pointerleave", onPointerLeave);
      stage.removeEventListener("wheel", onWheel);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      geometry.dispose();
      material.dispose();
      starGeometry.dispose();
      starMaterial.dispose();
      darkOutput.dispose();
      lightOutput.dispose();
      bloomPass.dispose();
      composer.dispose();
      renderer.dispose();
      shapeCache.clear();
      if (!initialized) return;
    },
  };
}

/* -------------------------------------------------------------------------- */
/* React component                                                            */
/* -------------------------------------------------------------------------- */

const DEFAULT_SHAPES = SHAPE_SEQUENCE;

export const ParticleMorph = React.forwardRef<
  ParticleMorphHandle,
  ParticleMorphProps
>(function ParticleMorph(
  {
    className,
    theme = "system",
    particleCount = DEFAULT_PARTICLE_COUNT,
    particleSize = 0.011,
    particleSizeVariation = 1,
    initialShape = "sphere",
    shapes = DEFAULT_SHAPES,
    shape,
    morphDuration = 3000,
    morphDispersion = 1.4,
    swirlStrength = 1.65,
    idleNoiseStrength = 0.004,
    morphNoiseStrength = 0.34,
    noiseFrequency = 1.3,
    noiseSpeed = 0.25,
    colorPreset = "gold",
    primaryColor,
    secondaryColor,
    highlightColor,
    backgroundColor,
    glowIntensity = 0.8,
    bloomRadius = 0.25,
    bloomThreshold = 0.55,
    autoRotate = true,
    rotationSpeed = 0.12,
    cameraDistance = 8.5,
    cameraFov = 45,
    enableZoom = true,
    zoomSensitivity = 0.0012,
    minCameraDistance = 1.4,
    maxCameraDistance = 18,
    enableClickMorph = true,
    enablePointerInteraction = false,
    pointerStrength = 0.35,
    showStarfield = true,
    starCount = 1000,
    starOpacity,
    autoplay = false,
    autoplayInterval = 5200,
    showStatus = true,
    showInstructions = true,
    maxDpr = DEFAULT_MAX_DPR,
    respectReducedMotion = true,
    onShapeChange,
    onMorphStart,
    onMorphComplete,
  },
  forwardedRef,
) {
  const stageRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const engineRef = React.useRef<ParticleMorphEngine | null>(null);
  const callbacksRef = React.useRef({
    onShapeChange,
    onMorphStart,
    onMorphComplete,
  });
  callbacksRef.current = { onShapeChange, onMorphStart, onMorphComplete };

  const [phase, setPhase] = React.useState<
    "initializing" | "idle" | "morphing"
  >("initializing");
  const [currentShape, setCurrentShape] =
    React.useState<ParticleShape>(initialShape);
  const [failed, setFailed] = React.useState(false);
  const [contextLost, setContextLost] = React.useState(false);
  const [renderKey, setRenderKey] = React.useState(0);
  const fallbackShapeRef = React.useRef<ParticleShape>(initialShape);
  const previousControlledShape = React.useRef<ParticleShape | undefined>(
    shape,
  );

  const [resolvedTheme, setResolvedTheme] = React.useState<"light" | "dark">(
    theme === "light" ? "light" : "dark",
  );

  React.useEffect(() => {
    if (theme !== "system") {
      setResolvedTheme(theme);
      return;
    }
    const stage = stageRef.current;
    if (!stage) return;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const resolveSystemTheme = () => {
      for (let node: HTMLElement | null = stage; node; node = node.parentElement) {
        const scope = node.dataset.previewTheme ?? node.dataset.theme;
        if (scope === "dark" || scope === "light") {
          setResolvedTheme(scope);
          return;
        }
        if (node.classList.contains("light") || node.classList.contains("dark")) {
          setResolvedTheme(node.classList.contains("dark") ? "dark" : "light");
          return;
        }
      }
      setResolvedTheme(mediaQuery.matches ? "dark" : "light");
    };
    const observer = new MutationObserver(resolveSystemTheme);
    for (let node: HTMLElement | null = stage; node; node = node.parentElement) {
      observer.observe(node, {
        attributes: true,
        attributeFilter: ["class", "data-theme", "data-preview-theme"],
      });
    }
    resolveSystemTheme();
    mediaQuery.addEventListener("change", resolveSystemTheme);

    return () => {
      observer.disconnect();
      mediaQuery.removeEventListener("change", resolveSystemTheme);
    };
  }, [theme]);

  const isDark = resolvedTheme === "dark";
  const resolvedBackgroundColor =
    backgroundColor ?? (isDark ? "#000000" : "#ffffff");
  const resolvedStarOpacity = starOpacity ?? (isDark ? 0.32 : 0.12);

  const resolvedCount = clamp(
    Math.round(particleCount || DEFAULT_PARTICLE_COUNT),
    500,
    60000,
  );
  const palette = resolvePalette(
    colorPreset,
    primaryColor,
    secondaryColor,
    highlightColor,
  );
  const paletteKey = paletteSignature(palette);

  const resolved: EngineSettings = {
    particleCount: resolvedCount,
    particleSize: clamp(particleSize, 0.001, 0.2),
    particleSizeVariation: clamp(particleSizeVariation, 0, 1.5),
    initialShape,
    shapes: shapes.length > 0 ? shapes : DEFAULT_SHAPES,
    morphDuration: clamp(morphDuration, 200, 12000),
    morphDispersion: clamp(morphDispersion, 0, 5),
    swirlStrength: clamp(swirlStrength, 0, 6),
    idleNoiseStrength: clamp(idleNoiseStrength, 0, 0.5),
    morphNoiseStrength: clamp(morphNoiseStrength, 0, 2),
    noiseFrequency: clamp(noiseFrequency, 0.05, 6),
    noiseSpeed: clamp(noiseSpeed, 0, 3),
    palette,
    paletteSignature: paletteKey,
    backgroundColor: resolvedBackgroundColor,
    glowIntensity: clamp(glowIntensity, 0, 4),
    bloomRadius: clamp(bloomRadius, 0, 1),
    bloomThreshold: clamp(bloomThreshold, 0, 1),
    autoRotate,
    rotationSpeed: clamp(rotationSpeed, 0, 2),
    cameraDistance: clamp(cameraDistance, 0.5, 40),
    cameraFov: clamp(cameraFov, 20, 90),
    enableZoom,
    zoomSensitivity: clamp(zoomSensitivity, 0, 0.02),
    minCameraDistance: Math.min(minCameraDistance, maxCameraDistance),
    maxCameraDistance: Math.max(minCameraDistance, maxCameraDistance),
    enableClickMorph,
    enablePointerInteraction,
    pointerStrength: clamp(pointerStrength, 0, 3),
    showStarfield,
    starCount: clamp(Math.round(starCount), 0, 1400),
    starOpacity: clamp(resolvedStarOpacity, 0, 1),
    autoplay,
    autoplayInterval,
    maxDpr: clamp(maxDpr, 0.5, 3),
    respectReducedMotion,
    onShapeChange: (...args) => callbacksRef.current.onShapeChange?.(...args),
    onMorphStart: (...args) => callbacksRef.current.onMorphStart?.(...args),
    onMorphComplete: (...args) =>
      callbacksRef.current.onMorphComplete?.(...args),
  };
  const resolvedRef = React.useRef(resolved);
  resolvedRef.current = resolved;

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    setFailed(false);
    setContextLost(false);
    setPhase("initializing");

    let engine: ParticleMorphEngine;
    try {
      engine = createParticleMorphEngine(canvas, stage, resolvedRef.current, {
        onReady: () => setPhase("idle"),
        onStatus: (nextPhase, nextShape) => {
          setPhase(nextPhase);
          setCurrentShape(nextShape);
          fallbackShapeRef.current = nextShape;
        },
        onFailure: () => setFailed(true),
        onContextLost: () => {
          setContextLost(true);
        },
        onContextRestored: () => {
          setContextLost(false);
          setRenderKey((value) => value + 1);
        },
      });
    } catch {
      setFailed(true);
      return;
    }
    engineRef.current = engine;
    return () => {
      engine.dispose();
      if (engineRef.current === engine) engineRef.current = null;
    };
  }, [resolvedCount, renderKey]);

  React.useEffect(() => {
    engineRef.current?.updateSettings(resolvedRef.current);
  });

  React.useEffect(() => {
    if (shape === undefined) return;
    if (previousControlledShape.current === shape) return;
    previousControlledShape.current = shape;
    engineRef.current?.morphTo(shape);
  }, [shape]);

  React.useImperativeHandle(
    forwardedRef,
    () => ({
      nextShape: () => engineRef.current?.next(),
      previousShape: () => engineRef.current?.previous(),
      morphTo: (nextShape: ParticleShape) =>
        engineRef.current?.morphTo(nextShape),
      resetZoom: () => engineRef.current?.resetZoom(),
    }),
    [],
  );

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (
      event.key === "Enter" ||
      event.key === " " ||
      event.key === "ArrowRight"
    ) {
      event.preventDefault();
      if (enableClickMorph) engineRef.current?.next();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      engineRef.current?.previous();
    }
  };

  const handleClick = () => {
    if (!enableClickMorph) return;
    engineRef.current?.next();
  };

  const label = SHAPE_LABELS[currentShape] ?? SHAPE_LABELS.sphere;
  const statusText =
    phase === "morphing"
      ? "Morphing..."
      : phase === "initializing"
        ? "Initializing particles..."
        : enableClickMorph
          ? `Shape: ${label} (Click to morph)`
          : `Shape: ${label}`;

  const showCaption = showStatus || (showInstructions && enableZoom);
  const stageBaseClass = isDark
    ? "relative isolate min-h-0 w-full flex-1 overflow-hidden text-white"
    : "relative isolate min-h-0 w-full flex-1 overflow-hidden text-black";
  const captionBarClass = isDark
    ? "flex w-full shrink-0 items-center justify-between gap-3 border-t border-white/10 px-4 py-2.5 font-sans text-[12px] font-normal tracking-[0.01em] text-[#aab4c8]"
    : "flex w-full shrink-0 items-center justify-between gap-3 border-t border-black/10 px-4 py-2.5 font-sans text-[12px] font-normal tracking-[0.01em] text-black/60";
  const captionHintClass = isDark ? "text-white/40" : "text-black/40";
  const initializingOverlayClass = isDark
    ? "pointer-events-none absolute inset-0 z-20 flex items-center justify-center text-[13px] text-white/45"
    : "pointer-events-none absolute inset-0 z-20 flex items-center justify-center text-[13px] text-black/45";
  const contextLostOverlayClass = isDark
    ? "pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black text-[13px] text-white/55"
    : "pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-white text-[13px] text-black/70";
  const failedOverlayClass = isDark
    ? "absolute inset-0 z-20 flex items-center justify-center bg-gradient-to-br from-zinc-950 via-slate-950 to-black px-6 text-center text-sm text-white/70"
    : "absolute inset-0 z-20 flex items-center justify-center bg-gradient-to-br from-zinc-100 via-white to-zinc-50 px-6 text-center text-sm text-black/70";

  return (
    <div className={cn("flex h-full w-full flex-col", className)}>
      <div
        ref={stageRef}
        className={cn(stageBaseClass, enableClickMorph && "cursor-pointer")}
        style={{ backgroundColor: resolvedBackgroundColor }}
        role={enableClickMorph ? "button" : "img"}
        tabIndex={enableClickMorph ? 0 : -1}
        aria-label={
          enableClickMorph
            ? `Interactive particle formation showing a ${label}. Press Enter to morph to the next shape. Use the scroll wheel to change its size.`
            : `Particle formation showing a ${label}.`
        }
        aria-busy={phase === "morphing"}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 block h-full w-full touch-none select-none"
          aria-hidden="true"
        />

        <p className="sr-only" aria-live="polite">
          {phase === "morphing"
            ? "Morphing to the next formation."
            : `${label} formation.`}
        </p>

        {phase === "initializing" && !failed ? (
          <div className={initializingOverlayClass}>
            Initializing particles...
          </div>
        ) : null}

        {contextLost ? (
          <div className={contextLostOverlayClass}>Restoring graphics...</div>
        ) : null}

        {failed ? (
          <div className={failedOverlayClass}>
            <p>
              This particle experience needs WebGL, which is unavailable on this
              device or browser.
            </p>
          </div>
        ) : null}
      </div>

      {showCaption ? (
        <div
          aria-hidden="true"
          className={captionBarClass}
          style={{ backgroundColor: resolvedBackgroundColor }}
        >
          <span className="min-w-0 truncate">{showStatus ? statusText : null}</span>
          {showInstructions && enableZoom ? (
            <span className={cn("shrink-0", captionHintClass)}>
              Scroll to change the size
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});

ParticleMorph.displayName = "ParticleMorph";
