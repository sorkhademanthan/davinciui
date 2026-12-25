"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import * as T from "three";

export type StadiumSeat = {
  ring: number;
  section: number;
  row: number;
  seat: number;
};

export type StadiumInspectionView =
  | "plan"
  | "exterior"
  | "middle-tribuna"
  | "lower-goal"
  | "upper-corner"
  | "upper-goal"
  | "player-detail"
  | "crowd-detail";

export type StadiumAppearance = "daylight" | "clay";
export type StadiumEnvironment = "daylight" | "sunset" | "night";
export type StadiumRenderQuality = "auto" | "high" | "performance";
type QualityProfile = {
  name: "high" | "performance";
  pixelRatio: number;
  matchFps: number;
  nearCrowdLimit: number;
  detailSectionRadius: number;
};
function qualityProfile(
  quality: StadiumRenderQuality,
  width: number,
  inspection: boolean,
  adaptiveLow = false,
): QualityProfile {
  const low =
    quality === "performance" ||
    (quality === "auto" && !inspection && (width < 600 || adaptiveLow));
  return low
    ? {
        name: "performance",
        pixelRatio: 1,
        matchFps: 30,
        nearCrowdLimit: 220,
        detailSectionRadius: 0,
      }
    : {
        name: "high",
        pixelRatio: 2,
        matchFps: 30,
        nearCrowdLimit: 900,
        detailSectionRadius: 1,
      };
}
// Only sustained slow active animation can lower Auto quality. Startup,
// idle, tab visibility and fixed inspection cameras are not sampled.
function slowFrameSample(previous: number, elapsed: number): number {
  if (!Number.isFinite(elapsed) || elapsed <= 0) return 0;
  return elapsed >= 42 ? previous + 1 : Math.max(0, previous - 2);
}
type Atmosphere = {
  environment: StadiumEnvironment;
  crowdDensity: number;
  matchActivity: boolean;
};
const EMPTY_ATMOSPHERE: Atmosphere = {
  environment: "daylight",
  crowdDensity: 0,
  matchActivity: false,
};
const ENVIRONMENT_LABELS: Record<StadiumEnvironment, string> = {
  daylight: "Daylight",
  sunset: "Golden hour",
  night: "Floodlit night",
};
const CROWD_LEVELS = [0, 0.25, 0.5, 0.75, 0.9, 1] as const;
function normalizeCrowdDensity(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

export type StadiumSeatExplorerProps = {
  /** Daylight materials by default; clay uses the identical calibrated geometry. */
  appearance?: StadiumAppearance;
  /** Optional same-origin, aligned static GLB canopy and façade shells. */
  architectureAssets?: StadiumArchitectureAssets;
  /** Reports each optional shell's state; errors retain the procedural shell. */
  onArchitectureStatusChange?: (status: StadiumArchitectureStatus) => void;
  /** Optional same-origin skinned GLB using the published Davinci player rig. */
  playerAsset?: string;
  onPlayerAssetStatusChange?: (status: StadiumPlayerAssetStatus) => void;
  /** Initial lighting preset; can be changed from the atmosphere controls. */
  initialEnvironment?: StadiumEnvironment;
  /** Initial occupied-seat fraction (0–1); the selected seat remains empty. */
  initialCrowdDensity?: number;
  /** Initial illustrative pitch activity. Off by default. */
  initialMatchActivity?: boolean;
  /** Fixed, unadorned architectural QA camera. Omit for interactive use. */
  inspectionView?: StadiumInspectionView;
  venue?: string;
  accent?: string;
  /** Show the optional recording player. Nothing is loaded or played until a user click. */
  audio?: boolean;
  /** Same-origin authorized audio file (or user-owned blob URL). No track is bundled. */
  audioSrc?: string;
  audioLabel?: string;
  /** Allow the visitor to select a local recording; it never leaves the browser. */
  allowAudioUpload?: boolean;
  audioVolume?: number;
  /** Repeat the supplied recording during playback. Off by default. */
  audioLoop?: boolean;
  /** Camera-aware recording acoustics; off by default. */
  audioSpatial?: boolean;
  className?: string;
  style?: CSSProperties;
  maxPixelRatio?: number;
  /** Auto uses the performance profile in narrow interactive containers. */
  quality?: StadiumRenderQuality;
  /** Opt-in local benchmark telemetry (including GPU timer when supported). */
  performanceDiagnostics?: boolean;
  /** Force reduced motion; the OS preference is always respected. */
  reduceMotion?: boolean;
  /** Intentionally omit WebGL and retain the interactive seat controls. */
  staticPreview?: boolean;
  /** Initial seat and presentation step; subsequent changes are local. */
  initialSeat?: StadiumSeat;
  initialStage?: "overview" | "section" | "view";
  /** Unavailable seats can be inspected, but cannot be confirmed. */
  unavailableSeats?: readonly StadiumSeat[];
  /** Optional formatted price labels by tier (1–3), e.g. { 1: "₹8,000" }. */
  tierPriceLabels?: Partial<Record<1 | 2 | 3, string>>;
  /** Reports the committed seat on mount and whenever its ID changes. */
  onSelectionChange?: (seat: StadiumSeat) => void;
  onConfirm?: (seat: StadiumSeat) => void;
};

type Stage = "overview" | "section" | "view";
type Selection = StadiumSeat & { stage: Stage; exterior: boolean };
type CameraAction =
  | "left"
  | "right"
  | "up"
  | "down"
  | "zoom-in"
  | "zoom-out"
  | "reset";
type CameraOffsets = { yaw: number; pitch: number; zoom: number };
const DEFAULT_CAMERA: CameraOffsets = { yaw: 0, pitch: 0, zoom: 1 };
function clampCameraOffsets(
  offsets: CameraOffsets,
  stage: Stage,
): CameraOffsets {
  const yaw =
    stage === "overview" ? Math.PI : stage === "section" ? 0.55 : 1.15;
  const pitch = stage === "overview" ? 0.38 : stage === "section" ? 0.26 : 0.4;
  return {
    yaw:
      stage === "overview"
        ? T.MathUtils.euclideanModulo(offsets.yaw + Math.PI, TAU) - Math.PI
        : clamp(offsets.yaw, -yaw, yaw),
    pitch: clamp(offsets.pitch, -pitch, pitch),
    zoom: clamp(offsets.zoom, 0.8, stage === "view" ? 1.65 : 1.45),
  };
}
function offsetDirection(
  direction: T.Vector3,
  offsets: CameraOffsets,
  minPhi = 0.1,
  maxPhi = Math.PI - 0.1,
): T.Vector3 {
  const spherical = new T.Spherical().setFromVector3(direction);
  spherical.theta += offsets.yaw;
  spherical.phi = clamp(spherical.phi + offsets.pitch, minPhi, maxPhi);
  return new T.Vector3().setFromSpherical(spherical);
}
function cameraSelectionChanged(previous: Selection, next: Selection): boolean {
  return (
    previous.stage !== next.stage ||
    previous.exterior !== next.exterior ||
    previous.ring !== next.ring ||
    previous.section !== next.section ||
    (next.stage === "view" &&
      (previous.row !== next.row || previous.seat !== next.seat))
  );
}
function nearbyRows(row: number, rows: number): number[] {
  const first = clamp(row - 1, 1, Math.max(1, rows - 2));
  return Array.from({ length: Math.min(3, rows) }, (_, i) => first + i);
}
type Tier = {
  ring: number;
  label: string;
  rows: number;
  cols: number;
  depth: number;
  depthStep: number;
  height: number;
  rowRise: number;
  price: number;
  capacity: string;
};
type ArenaHandle = {
  update: (
    selection: Selection,
    maxPixelRatio: number,
    accent: string,
    atmosphere: Atmosphere,
    quality: StadiumRenderQuality,
    reduceMotion: boolean,
  ) => void;
  adjustCamera: (action: CameraAction) => void;
  setArchitectureAssets: (
    assets?: StadiumArchitectureAssets,
    retry?: boolean,
  ) => void;
  setPlayerAsset: (source?: string, retry?: boolean) => void;
  dispose: () => void;
};
type RecordingStatus = "off" | "loading" | "on" | "error";
type RecordingPlayer = {
  start: (volume: number) => void;
  stop: (immediate?: boolean) => void;
  setVolume: (volume: number) => void;
  setLoop: (loop: boolean) => void;
  setSpatial: (enabled: boolean) => void;
  setPerspective: (perspective: StadiumAcousticPerspective) => void;
  dispose: () => void;
};
type ArenaScene = "overview" | "exterior" | "section" | "view";
type PickHandler = (
  section: number,
  ring?: number,
  row?: number,
  seat?: number,
) => void;

// World units are metres. Only the field and published envelope are sourced
// dimensions; all tier, roof profile and detail offsets are model estimates.
// See docs/stadium-seat-explorer/milestone-1.md for provenance.
const ARCHITECTURE = {
  pitch: { length: 105, width: 68 },
  envelope: { length: 250, width: 220 },
  bowl: { halfLength: 60, halfWidth: 44, exponent: 4.2 },
  roof: {
    innerHalfLength: 61,
    innerHalfWidth: 45,
    innerExponent: 4.2,
    outerHalfLength: 133.35,
    outerHalfWidth: 118.35,
    outerExponent: 3.8,
    innerHeight: 54,
    outerHeight: 63.5,
    // The published structural ring and the cladding edge are different
    // model boundaries; an estimated eave extends beyond the ring.
    compressionT: 0.91,
    targetSurfaceArea: 48000,
    targetCompressionPerimeter: 833,
    supportCount: 46,
    membraneEnd: 0.46,
    cableSag: 3.1,
  },
  facadeDepth: 64,
  aisleFraction: 0.075,
  eyeHeight: 1.2,
} as const;
const SECTORS = 48;
const TAU = Math.PI * 2;
const SEAT_WIDTH = 0.48;
const FACADE_DEPTH = ARCHITECTURE.facadeDepth;
// Bands sit outside the entire local seating rake and eye-height envelope.
const EXTERIOR_GLASS_BANDS = [
  { depth: 54.5, bottom: -1.7, top: 6.8 },
  { depth: 58.1, bottom: 10.2, top: 20.4 },
  { depth: 59.7, bottom: 24.0, top: 37.4 },
  { depth: 63.45, bottom: 41.0, top: 52.1 },
] as const;

const LOWER_TIER: Tier = {
  ring: 1,
  label: "Lower",
  rows: 22,
  cols: 14,
  depth: 2,
  depthStep: 0.77,
  height: 1.1,
  rowRise: 0.32,
  price: 95,
  capacity: "14,784",
};
const MIDDLE_TIER: Tier = {
  ring: 2,
  label: "Middle",
  rows: 26,
  cols: 20,
  depth: 20.5,
  depthStep: 0.76,
  height: 10.4,
  rowRise: 0.44,
  price: 75,
  capacity: "24,960",
};
const UPPER_TIER: Tier = {
  ring: 3,
  label: "Upper",
  rows: 40,
  cols: 26,
  depth: 35.5,
  depthStep: 0.7,
  height: 31.8,
  rowRise: 0.53,
  price: 55,
  capacity: "49,920",
};
const TIER_LIST: readonly Tier[] = [LOWER_TIER, MIDDLE_TIER, UPPER_TIER];

const STAND_LABELS: readonly string[] = [
  "Lateral",
  "Gol Sud",
  "Tribuna",
  "Gol Nord",
];
const STAND_SECTIONS: readonly (readonly number[])[] = [
  [42, 43, 44, 45, 46, 47, 0, 1, 2, 3, 4, 5],
  [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17],
  [18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29],
  [30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41],
];

const REFERENCE_SEATS: Record<
  Exclude<StadiumInspectionView, "plan" | "exterior" | "player-detail">,
  StadiumSeat
> = {
  "middle-tribuna": { ring: 2, section: 24, row: 13, seat: 10 },
  "lower-goal": { ring: 1, section: 12, row: 12, seat: 7 },
  "upper-corner": { ring: 3, section: 18, row: 19, seat: 13 },
  "upper-goal": { ring: 3, section: 12, row: 12, seat: 13 },
  "crowd-detail": { ring: 2, section: 24, row: 13, seat: 10 },
};

function sectionDistance(a: number, b: number): number {
  const distance = Math.abs(a - b);
  return Math.min(distance, SECTORS - distance);
}
function seatInstanceId(seat: StadiumSeat): number {
  const tier = tierFor(seat.ring);
  let offset = 0;
  for (const t of TIER_LIST) {
    if (t.ring === tier.ring) break;
    offset += SECTORS * t.rows * t.cols;
  }
  return (
    offset +
    seat.section * tier.rows * tier.cols +
    (seat.row - 1) * tier.cols +
    seat.seat -
    1
  );
}

// Seeded permutation makes every density level a stable prefix of a single
// distribution. Changing density cannot shift occupied rows or the seat IDs.
function spectatorOrder(count: number): Uint32Array {
  const order = Uint32Array.from({ length: count }, (_, index) => index);
  let seed = 1923;
  for (let i = count - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

// A closed, illustrative passing pattern. No real match, player identity or
// tactical data is represented. The same pure sampler drives the ball and teams.
const MATCH_FORMATION = [
  [45, 0],
  [30, -23],
  [32, -8],
  [32, 8],
  [30, 23],
  [12, -18],
  [14, 0],
  [12, 18],
  [-3, -21],
  [-12, 0],
  [-3, 21],
] as const;
const MATCH_SEQUENCE = [
  { owner: 0, x: -44, z: 0 },
  { owner: 2, x: -30, z: -10 },
  { owner: 5, x: -13, z: -19 },
  { owner: 8, x: 5, z: -22 },
  { owner: 9, x: 13, z: -5 },
  { owner: 17, x: 17, z: 2 },
  { owner: 16, x: 11, z: -17 },
  { owner: 19, x: -5, z: -21 },
  { owner: 20, x: -15, z: 2 },
  { owner: 3, x: -30, z: 10 },
  { owner: 4, x: -33, z: 21 },
] as const;
const MATCH_SEGMENT_SECONDS = 4.6;
const MATCH_RELEASE = 0.56;
const PLAYER_REVIEW_TIME = (2 + 0.555) * MATCH_SEGMENT_SECONDS;
const MATCH_PERIOD = MATCH_SEGMENT_SECONDS * MATCH_SEQUENCE.length;
function passDirection(index: number): [number, number] {
  const a = MATCH_SEQUENCE[index]!,
    b = MATCH_SEQUENCE[(index + 1) % MATCH_SEQUENCE.length]!;
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  return [(b.x - a.x) / length, (b.z - a.z) / length];
}
function smooth01(value: number): number {
  const u = clamp(value, 0, 1);
  return u * u * (3 - 2 * u);
}
function matchNodePosition(
  index: number,
  node: (typeof MATCH_SEQUENCE)[number],
): [number, number] {
  const side = index < 11 ? -1 : 1;
  const [baseX, baseZ] = MATCH_FORMATION[index % 11]!;
  if (index === node.owner) {
    const [dx, dz] = passDirection(MATCH_SEQUENCE.indexOf(node));
    return [node.x - dx * 0.42, node.z - dz * 0.42];
  }
  const keeper = index % 11 === 0;
  let x = side * baseX + node.x * (keeper ? 0.014 : 0.13);
  let z = baseZ + node.z * (keeper ? 0.07 : 0.17);
  // A nearby opponent closes down, but does not stand on the ball carrier.
  if (!keeper && index < 11 !== node.owner < 11) {
    const dx = node.x - x,
      dz = node.z - z;
    const distance = Math.hypot(dx, dz);
    if (distance < 16 && distance > 3.2) {
      const approach = Math.min(3.8, (distance - 3.2) * 0.38);
      x += (dx / distance) * approach;
      z += (dz / distance) * approach;
    }
  }
  return [clamp(x, -49, 49), clamp(z, -30, 30)];
}
function sampleMatchFrame(seconds: number) {
  const time = ((seconds % MATCH_PERIOD) + MATCH_PERIOD) % MATCH_PERIOD;
  const segment = Math.floor(time / MATCH_SEGMENT_SECONDS);
  const u = time / MATCH_SEGMENT_SECONDS - segment;
  const from = MATCH_SEQUENCE[segment]!;
  const to = MATCH_SEQUENCE[(segment + 1) % MATCH_SEQUENCE.length]!;
  const positions = Array.from({ length: 22 }, (_, index) => {
    const a = matchNodePosition(index, from),
      b = matchNodePosition(index, to);
    const p = smooth01(u);
    // Keep the passing player near the original position until releasing.
    const t =
      index === from.owner
        ? smooth01(u * 0.5) *
            (1 - smooth01((u - MATCH_RELEASE) / (1 - MATCH_RELEASE))) +
          smooth01((u - MATCH_RELEASE) / (1 - MATCH_RELEASE))
        : p;
    return {
      x: T.MathUtils.lerp(a[0], b[0], t),
      z: T.MathUtils.lerp(a[1], b[1], t),
    };
  });
  const [dx, dz] = passDirection(segment);
  const carrier = positions[from.owner]!;
  let ball = { x: carrier.x + dx * 0.42, y: 0.13, z: carrier.z + dz * 0.42 };
  let owner = from.owner as number;
  if (u > MATCH_RELEASE) {
    const a = matchNodePosition(from.owner, from),
      b = matchNodePosition(from.owner, to);
    const releaseT = smooth01(MATCH_RELEASE * 0.5);
    const startX = T.MathUtils.lerp(a[0], b[0], releaseT) + dx * 0.42;
    const startZ = T.MathUtils.lerp(a[1], b[1], releaseT) + dz * 0.42;
    const flight = (u - MATCH_RELEASE) / (1 - MATCH_RELEASE);
    const loft = Math.hypot(to.x - startX, to.z - startZ) > 24 ? 0.8 : 0.17;
    ball = {
      x: T.MathUtils.lerp(startX, to.x, flight),
      y: 0.13 + Math.sin(Math.PI * flight) * loft,
      z: T.MathUtils.lerp(startZ, to.z, flight),
    };
    owner = -1;
  }
  return { players: positions, ball, owner, segment, phase: u };
}

// Integrate each scripted run once. A distance-driven gait avoids changing
// foot-cycle phase abruptly when a player accelerates or decelerates.
const GAIT_STEPS = 506;
let gaitDistances: Float32Array[] | null = null;
function gaitPhase(index: number, time: number): number {
  if (!gaitDistances) {
    gaitDistances = Array.from(
      { length: 22 },
      () => new Float32Array(GAIT_STEPS + 1),
    );
    let prior = sampleMatchFrame(0);
    for (let i = 1; i <= GAIT_STEPS; i++) {
      const next = sampleMatchFrame((i / GAIT_STEPS) * MATCH_PERIOD);
      for (let j = 0; j < 22; j++) {
        const a = prior.players[j]!,
          b = next.players[j]!,
          values = gaitDistances[j]!;
        values[i] = values[i - 1]! + Math.hypot(b.x - a.x, b.z - a.z);
      }
      prior = next;
    }
  }
  const values = gaitDistances[index]!,
    total = values[GAIT_STEPS]!;
  const t =
    ((((time % MATCH_PERIOD) + MATCH_PERIOD) % MATCH_PERIOD) / MATCH_PERIOD) *
    GAIT_STEPS;
  const i = Math.min(GAIT_STEPS - 1, Math.floor(t));
  const distance = T.MathUtils.lerp(values[i]!, values[i + 1]!, t - i);
  return (
    index * 1.77 +
    (total > 0
      ? (distance / total) * Math.max(1, Math.round(total / 1.55)) * TAU
      : 0)
  );
}
function playerMotion(
  index: number,
  time: number,
  frame = sampleMatchFrame(time),
  prior = sampleMatchFrame(time - 0.055),
  next = sampleMatchFrame(time + 0.055),
) {
  const p = frame.players[index]!,
    a = prior.players[index]!,
    b = next.players[index]!;
  const vx = (b.x - a.x) / 0.11,
    vz = (b.z - a.z) / 0.11;
  const speed = Math.hypot(vx, vz);
  const from = MATCH_SEQUENCE[frame.segment]!;
  const [dx, dz] = passDirection(frame.segment);
  const passPose = index === from.owner && frame.phase < MATCH_RELEASE + 0.13;
  const ballAngle = passPose
    ? Math.atan2(dx, dz)
    : Math.atan2(frame.ball.x - p.x, frame.ball.z - p.z);
  const runAngle = Math.atan2(vx, vz);
  const angleDelta = Math.atan2(
    Math.sin(runAngle - ballAngle),
    Math.cos(runAngle - ballAngle),
  );
  const facing =
    ballAngle +
    angleDelta * smooth01((speed - 0.12) / 1.2) * (passPose ? 0.35 : 1);
  const effort = smooth01(speed / 3.5);
  const phase = gaitPhase(index, time);
  const kick = passPose
    ? Math.max(0, 1 - Math.abs(frame.phase - MATCH_RELEASE) / 0.12)
    : 0;
  const scale = 0.96 + ((Math.imul(index + 91, 193) % 13) / 12) * 0.1;
  return { facing, effort, phase, kick: smooth01(kick), scale, speed };
}
// Local-space two-bone knee solve. The ankle is reachable by fixed-length
// thigh/shin segments. Knees bend forward; the support shoe stays at ground.
function playerLegPose(side: number, motion: ReturnType<typeof playerMotion>) {
  const swing = Math.sin(motion.phase + (side < 0 ? Math.PI : 0));
  const lift =
    Math.max(0, Math.cos(motion.phase + (side < 0 ? Math.PI : 0))) *
    motion.effort;
  const bob = Math.abs(Math.sin(motion.phase * 2)) * motion.effort * 0.013;
  const kick = side === 1 ? motion.kick : 0;
  const hip = new T.Vector3(side * 0.093, 0.9 + bob - kick * 0.014, 0);
  const ankle = new T.Vector3(
    side * (0.1 + motion.kick * 0.028),
    0.081 + lift * 0.12 * (1 - motion.kick) + kick * 0.1,
    swing * 0.265 * motion.effort * (1 - motion.kick) +
      kick * 0.37 -
      (side < 0 ? motion.kick * 0.09 : 0),
  );
  const delta = ankle.clone().sub(hip);
  const length = Math.min(0.879, delta.length());
  const direction = delta.normalize();
  ankle.copy(hip).addScaledVector(direction, length);
  const down = direction.clone().multiplyScalar(length / 2);
  const bend = new T.Vector3(0, direction.z, -direction.y)
    .normalize()
    .multiplyScalar(Math.sqrt(Math.max(0, 0.44 ** 2 - (length / 2) ** 2)));
  const knee = hip.clone().add(down).add(bend);
  return { hip, knee, ankle, swing, bob, lift, kick };
}

const INITIAL_SELECTION: Selection = {
  ring: 2,
  section: 12,
  row: 8,
  seat: 10,
  stage: "overview",
  exterior: false,
};

function validSeat(seat: StadiumSeat | undefined): seat is StadiumSeat {
  if (!seat || !Number.isInteger(seat.ring) || seat.ring < 1 || seat.ring > 3)
    return false;
  const tier = tierFor(seat.ring);
  return (
    Number.isInteger(seat.section) &&
    seat.section >= 0 &&
    seat.section < SECTORS &&
    Number.isInteger(seat.row) &&
    seat.row >= 1 &&
    seat.row <= tier.rows &&
    Number.isInteger(seat.seat) &&
    seat.seat >= 1 &&
    seat.seat <= tier.cols
  );
}
function initialSelection(
  seat: StadiumSeat | undefined,
  stage: Stage,
): Selection {
  return {
    ...INITIAL_SELECTION,
    ...(validSeat(seat) ? seat : {}),
    stage,
    exterior: false,
  };
}
function unavailableSeatIds(
  seats: readonly StadiumSeat[] | undefined,
): Set<number> {
  return new Set((seats ?? []).filter(validSeat).map(seatInstanceId));
}
function tierFor(ring: number): Tier {
  return ring === 2 ? MIDDLE_TIER : ring === 3 ? UPPER_TIER : LOWER_TIER;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function standIndexForSection(section: number): number {
  if (section >= 42 || section < 6) return 0;
  if (section < 18) return 1;
  if (section < 30) return 2;
  return 3;
}

function sectionIdFor(ring: number, section: number): string {
  return String(ring * 100 + section + 1);
}

// Ray/superellipse intersection keeps the section parameter smooth even at
// the straight sides. Section 0 faces a touchline, section 12 a goal.
function outlinePoint(
  theta: number,
  a: number,
  b: number,
  exponent: number,
  height: number,
): T.Vector3 {
  const x = Math.sin(theta);
  const z = -Math.cos(theta);
  const radius = Math.pow(
    Math.pow(Math.abs(x) / a, exponent) + Math.pow(Math.abs(z) / b, exponent),
    -1 / exponent,
  );
  return new T.Vector3(x * radius, height, z * radius);
}
// Arc-length parameterisation prevents compressed seats at the ends and
// oversized gaps at the corners. Symmetry lets us cache just one quadrant
// per depth, shared by the seat, deck, aisle and camera calculations.
const ARC_STEPS = 160;
const QUARTER = Math.PI / 2;
const arcCache = new Map<number, Float64Array>();
function bowlRayPoint(theta: number, depth: number, height: number): T.Vector3 {
  const { halfLength, halfWidth, exponent } = ARCHITECTURE.bowl;
  return outlinePoint(
    theta,
    halfLength + depth,
    halfWidth + depth,
    exponent,
    height,
  );
}
function arcAngle(theta: number, depth: number): number {
  const key = Math.round(depth * 10000) / 10000;
  let lengths = arcCache.get(key);
  if (!lengths) {
    lengths = new Float64Array(ARC_STEPS + 1);
    let prev = bowlRayPoint(0, key, 0);
    for (let i = 1; i <= ARC_STEPS; i++) {
      const next = bowlRayPoint((i / ARC_STEPS) * QUARTER, key, 0);
      lengths[i] = lengths[i - 1]! + prev.distanceTo(next);
      prev = next;
    }
    arcCache.set(key, lengths);
  }
  const q = Math.floor(theta / QUARTER);
  const f = theta / QUARTER - q;
  const reflected = Math.abs(q % 2) === 1;
  const target = (reflected ? 1 - f : f) * lengths[ARC_STEPS]!;
  let low = 0,
    high = ARC_STEPS;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (lengths[mid]! < target) low = mid;
    else high = mid;
  }
  const fraction = (target - lengths[low]!) / (lengths[high]! - lengths[low]!);
  const angle = ((low + fraction) / ARC_STEPS) * QUARTER;
  return q * QUARTER + (reflected ? QUARTER - angle : angle);
}
function bowlPoint(theta: number, depth: number, height: number): T.Vector3 {
  return bowlRayPoint(arcAngle(theta, depth), depth, height);
}
function aisleFraction(cols: number): number {
  return cols === UPPER_TIER.cols
    ? 0.052
    : cols === MIDDLE_TIER.cols
      ? 0.062
      : ARCHITECTURE.aisleFraction;
}
function seatTheta(section: number, seat: number, cols: number): number {
  const gap = aisleFraction(cols);
  return (
    ((section + gap + ((seat - 0.5) / cols) * (1 - 2 * gap)) / SECTORS) * TAU
  );
}
function seatPoint(
  ring: number,
  section: number,
  row: number,
  seat: number,
): T.Vector3 {
  const tier = tierFor(ring);
  return bowlPoint(
    seatTheta(section, seat, tier.cols),
    tier.depth + (row - 1) * tier.depthStep,
    tier.height + (row - 1) * tier.rowRise,
  );
}
function seatEyePoint(seat: StadiumSeat): T.Vector3 {
  const tier = tierFor(seat.ring);
  const depth = tier.depth + (seat.row - 1) * tier.depthStep;
  const normal = outwardNormal(
    seatTheta(seat.section, seat.seat, tier.cols),
    depth,
  );
  const point = seatPoint(
    seat.ring,
    seat.section,
    seat.row,
    seat.seat,
  ).addScaledVector(normal, -0.16);
  point.y += ARCHITECTURE.eyeHeight;
  return point;
}

// The approach enters the seating rake from its open, pitch-facing side.
// For middle-tier seats the hospitality levels overhang the back rows: descend
// in the open bowl first, then glide laterally below the overhang.
function makeSeatTravel(
  start: T.Vector3,
  end: T.Vector3,
  entering: boolean,
): T.CurvePath<T.Vector3> {
  const high = entering ? start : end;
  const eye = entering ? end : start;
  const inward = new T.Vector3(-eye.x, 0, -eye.z).normalize();
  const overBowl = new T.Vector3(
    eye.x * 0.28,
    Math.max(70, high.y, eye.y + 12),
    eye.z * 0.28,
  );
  const segments: T.Vector3[][] = [];
  if (eye.y >= MIDDLE_TIER.height && eye.y < UPPER_TIER.height - 2) {
    const approach = eye.clone().addScaledVector(inward, 30);
    approach.y = eye.y + 0.05;
    const near = approach.clone().addScaledVector(inward, 12);
    near.y = approach.y;
    segments.push([high.clone(), overBowl, near, approach]);
    segments.push([
      approach,
      approach.clone().addScaledVector(inward, -10),
      eye.clone().addScaledVector(inward, 9),
      eye.clone(),
    ]);
  } else {
    const approach = eye.clone().addScaledVector(inward, 19);
    approach.y += 7;
    segments.push([high.clone(), overBowl, approach, eye.clone()]);
  }
  if (!entering) {
    segments.reverse();
    for (const segment of segments) segment.reverse();
  }
  const path = new T.CurvePath<T.Vector3>();
  for (const segment of segments)
    path.add(
      new T.CubicBezierCurve3(
        segment[0]!,
        segment[1]!,
        segment[2]!,
        segment[3]!,
      ),
    );
  return path;
}
function travelDuration(distance: number): number {
  return clamp(1050 + distance * 4.5, 1200, 2150);
}
function nearbySeatKey(
  row: number,
  seat: number,
  tier: Tier,
  key: string,
): { row: number; seat: number } | null {
  let r = row,
    c = seat;
  if (key === "ArrowLeft") c--;
  else if (key === "ArrowRight") c++;
  else if (key === "ArrowUp") r--;
  else if (key === "ArrowDown") r++;
  else if (key === "Home") c = 1;
  else if (key === "End") c = tier.cols;
  else return null;
  return { row: clamp(r, 1, tier.rows), seat: clamp(c, 1, tier.cols) };
}

function outwardNormal(theta: number, depth: number): T.Vector3 {
  const t = bowlPoint(theta + 0.0005, depth, 0).sub(
    bowlPoint(theta - 0.0005, depth, 0),
  );
  return new T.Vector3(t.z, 0, -t.x).normalize();
}
function tierBack(tier: Tier): { depth: number; height: number } {
  return {
    depth: tier.depth + (tier.rows - 0.5) * tier.depthStep,
    height: tier.height + (tier.rows - 1) * tier.rowRise,
  };
}
function roofPoint(theta: number, t: number, offset = 0): T.Vector3 {
  const r = ARCHITECTURE.roof;
  const inner = outlinePoint(
    theta,
    r.innerHalfLength,
    r.innerHalfWidth,
    r.innerExponent,
    r.innerHeight,
  );
  const outer = outlinePoint(
    theta,
    r.outerHalfLength,
    r.outerHalfWidth,
    r.outerExponent,
    r.outerHeight,
  );
  const p = inner.lerp(outer, t);
  // Shallow sag in the cladding profile and a deeper lower cable beneath it.
  p.y += -1.15 * Math.sin(t * Math.PI) + offset;
  // The eave descends slightly after the compression ring; the structural
  // cable anchors remain on the ring, not on the unsupported cladding edge.
  if (t > r.compressionT)
    p.y -= (1.35 * (t - r.compressionT)) / (1 - r.compressionT);
  return p;
}

function require2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return ctx;
}

function createPitchTexture(
  anisotropy: number,
  daylight: boolean,
): T.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1680;
  canvas.height = 1088;
  const ctx = require2d(canvas);
  const px = 16;
  const xAt = (meters: number) => meters * px;
  const zAt = (meters: number) => meters * px;
  if (daylight) {
    // High-resolution deterministic turf colour variation. The alternating
    // cut directions use modest colour contrast to avoid painted-on stripes.
    const image = ctx.createImageData(canvas.width, canvas.height);
    const pixels = image.data;
    let seed = 1929;
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
        const grain = ((seed >>> 16) & 255) / 255 - 0.5;
        const cut = Math.floor(x / (canvas.width / 14)) % 2;
        const broad =
          Math.sin(y * 0.024 + Math.sin(x * 0.014)) * 2.3 +
          Math.sin(x * 0.076) * 1.4;
        const blade =
          Math.sin(cut ? y * 0.79 + x * 0.12 : y * 0.79 - x * 0.12) * 1.8;
        const value = grain * 18 + broad + blade;
        const i = (y * canvas.width + x) * 4;
        pixels[i] = (cut ? 62 : 53) + value * 0.65;
        pixels[i + 1] = (cut ? 116 : 105) + value;
        pixels[i + 2] = (cut ? 43 : 37) + value * 0.52;
        pixels[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    for (const [x, z, radius] of [
      [7, 34, 6],
      [98, 34, 6],
      [52.5, 34, 5],
      [11, 34, 3],
      [94, 34, 3],
    ]) {
      const wear = ctx.createRadialGradient(
        xAt(x!),
        zAt(z!),
        0,
        xAt(x!),
        zAt(z!),
        xAt(radius!),
      );
      wear.addColorStop(0, "rgba(153,139,71,.15)");
      wear.addColorStop(1, "rgba(153,139,71,0)");
      ctx.fillStyle = wear;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  } else {
    ctx.fillStyle = "#777f78";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.strokeStyle = "rgba(241, 245, 229, 0.95)";
  ctx.lineWidth = 2;
  ctx.lineCap = "butt";
  ctx.strokeRect(1.5, 1.5, canvas.width - 3, canvas.height - 3);
  ctx.beginPath();
  ctx.moveTo(xAt(52.5), 1.5);
  ctx.lineTo(xAt(52.5), canvas.height - 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(xAt(52.5), zAt(34), xAt(9.15), 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(xAt(52.5), zAt(34), xAt(0.25), 0, TAU);
  ctx.fillStyle = "rgba(238, 246, 231, 0.92)";
  ctx.fill();
  for (const side of [-1, 1]) {
    const goalX = side < 0 ? 0 : 105;
    const direction = side < 0 ? 1 : -1;
    const boxX = side < 0 ? goalX : goalX - 16.5;
    ctx.strokeRect(xAt(boxX), zAt(34 - 20.16), xAt(16.5), zAt(40.32));
    const sixX = side < 0 ? goalX : goalX - 5.5;
    ctx.strokeRect(xAt(sixX), zAt(34 - 9.16), xAt(5.5), zAt(18.32));
    const spotX = goalX + direction * 11;
    ctx.beginPath();
    ctx.arc(xAt(spotX), zAt(34), xAt(0.22), 0, TAU);
    ctx.fill();
    const angle = Math.acos(5.5 / 9.15);
    ctx.beginPath();
    if (side < 0) {
      ctx.arc(xAt(spotX), zAt(34), xAt(9.15), -angle, angle);
    } else {
      ctx.arc(xAt(spotX), zAt(34), xAt(9.15), Math.PI - angle, Math.PI + angle);
    }
    ctx.stroke();
    ctx.beginPath();
    if (side < 0) {
      ctx.arc(xAt(0), zAt(0), xAt(1), 0, Math.PI / 2);
    } else {
      ctx.arc(xAt(105), zAt(0), xAt(1), Math.PI / 2, Math.PI);
    }
    ctx.stroke();
    ctx.beginPath();
    if (side < 0) {
      ctx.arc(xAt(0), zAt(68), xAt(1), -Math.PI / 2, 0);
    } else {
      ctx.arc(xAt(105), zAt(68), xAt(1), Math.PI, Math.PI * 1.5);
    }
    ctx.stroke();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

// Tileable micro-grain for concrete and turf. The bump texture carries
// luminance only and is deliberately subtle at stadium scale.
function createGrainTexture(
  anisotropy: number,
  repeat: number,
  turf = false,
): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = require2d(c);
  const image = ctx.createImageData(256, 256);
  let seed = turf ? 2937 : 981;
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      const g = ((seed >>> 16) & 255) * 0.19;
      const d = Math.sin((x * Math.PI) / 16) * Math.cos((y * Math.PI) / 32) * 7;
      const v = 103 + g + d;
      const i = (y * 256 + x) * 4;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = v;
      image.data[i + 3] = 255;
    }
  ctx.putImageData(image, 0, 0);
  const texture = new T.CanvasTexture(c);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = anisotropy;
  return texture;
}

// Tileable material detail generated locally; broad variation stays subtle
// at a distance while the micro-pattern reads in a seat-level camera.
function createFinishTexture(
  kind: "concrete" | "membrane" | "glass",
  anisotropy: number,
): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = require2d(c);
  const image = ctx.createImageData(256, 256);
  let seed = 3127;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      const noise = ((seed >>> 16) & 255) / 255 - 0.5;
      const mottling =
        Math.sin(x * 0.09) * Math.cos(y * 0.061) * 4 +
        Math.cos((x + y) * 0.035) * 3;
      const i = (y * 256 + x) * 4;
      if (kind === "glass") {
        const edge = Math.min(x, 255 - x);
        const vertical = Math.sin(x * 0.024) * 7;
        const lit = edge < 4 ? -30 : vertical + Math.sin(y * 0.018) * 14;
        const h = y > 175 ? 8 : 0;
        image.data[i] = 98 + lit + h;
        image.data[i + 1] = 132 + lit + h;
        image.data[i + 2] = 154 + lit + h;
      } else {
        const fabric =
          (Math.sin((x * Math.PI) / 2) + Math.sin((y * Math.PI) / 2)) * 2;
        const v =
          kind === "concrete"
            ? 219 + mottling + noise * 28
            : 242 + fabric + noise * 6;
        image.data[i] = v;
        image.data[i + 1] = v;
        image.data[i + 2] = v - (kind === "concrete" ? 3 : 2);
      }
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = anisotropy;
  if (kind === "concrete") t.repeat.set(9, 5);
  if (kind === "membrane") t.repeat.set(32, 9);
  return t;
}

function createLampHaloTexture(): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = require2d(c);
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.09, "rgba(246,250,255,.96)");
  gradient.addColorStop(0.23, "rgba(222,235,255,.62)");
  gradient.addColorStop(0.49, "rgba(186,207,241,.15)");
  gradient.addColorStop(1, "rgba(150,181,230,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}

// Reference-inspired exposure and light ratios, not measured venue lux.
// Linear radiance permits actual HDR headroom for sun and sky reflections.
const STADIUM_LIGHTING = {
  daylight: {
    exposure: 0.94,
    environment: 0.36,
    sky: 1.15,
    hemi: 1.12,
    sun: 3.1,
    sunPosition: [-110, 185, 95],
    sunColor: "#fff1da",
    skyColor: "#c9dfff",
    groundColor: "#77766a",
    fill: 0.23,
    flood: 0,
    roofBounce: 0,
    turfEmission: 0,
  },
  sunset: {
    exposure: 0.96,
    environment: 0.38,
    sky: 0.92,
    hemi: 0.83,
    sun: 2.55,
    sunPosition: [-175, 51, 95],
    sunColor: "#ffc28b",
    skyColor: "#bfcde9",
    groundColor: "#8a735e",
    fill: 0.24,
    flood: 10500,
    roofBounce: 0.16,
    turfEmission: 0.015,
  },
  night: {
    exposure: 1.04,
    environment: 0.23,
    sky: 0.75,
    hemi: 0.67,
    sun: 0,
    sunPosition: [-110, 185, 95],
    sunColor: "#dce7fc",
    skyColor: "#c9d7ef",
    groundColor: "#747b69",
    fill: 0.22,
    flood: 14200,
    roofBounce: 0.32,
    turfEmission: 0.025,
  },
} as const;

function stadiumSkyRadiance(
  preset: StadiumEnvironment,
  direction: T.Vector3,
): T.Color {
  const p = STADIUM_LIGHTING[preset],
    night = preset === "night",
    sunset = preset === "sunset";
  const zenith = new T.Color(
    night ? "#0b1527" : sunset ? "#5b79aa" : "#6799cd",
  );
  const horizon = new T.Color(
    night ? "#273647" : sunset ? "#aeb4c9" : "#dce6eb",
  );
  const ground = new T.Color(
    night ? "#15191e" : sunset ? "#696155" : "#797c72",
  );
  const y = clamp(direction.y, -1, 1);
  const color =
    y >= 0
      ? horizon.lerp(zenith, Math.pow(y, 0.48))
      : horizon.lerp(ground, Math.pow(-y, 0.28));
  color.multiplyScalar(p.sky);
  if (!night) {
    const sun = new T.Vector3(...p.sunPosition).normalize();
    if (sunset && y >= 0) {
      const azimuth = clamp(
        (direction.x * sun.x + direction.z * sun.z) /
          Math.max(
            0.01,
            Math.hypot(direction.x, direction.z) * Math.hypot(sun.x, sun.z),
          ),
        -1,
        1,
      );
      const warm =
        Math.pow(Math.max(0, (azimuth + 1) * 0.5), 4) * Math.exp(-y * 3.8);
      color.lerp(new T.Color("#efb78f").multiplyScalar(p.sky), warm * 0.8);
    }
    if (y > 0.02) {
      const u = direction.x / (y + 0.28),
        v = direction.z / (y + 0.28);
      const wisps =
        Math.sin(u * 3.7 + v * 2.6 + Math.sin(v * 2.3)) *
          Math.cos(v * 7.2 - u * 1.4) +
        0.4 * Math.sin(u * 12.2 + v * 9.6) +
        0.23 * Math.cos(u * 28.1 - v * 17.7);
      const clouds =
        smooth01(clamp((wisps - 0.35) / 0.95, 0, 1)) *
        smooth01(clamp(y / 0.18, 0, 1)) *
        0.26;
      color.lerp(
        new T.Color(sunset ? "#f8d9c1" : "#ebf0f4").multiplyScalar(p.sky),
        clouds,
      );
    }
    const dot = clamp(direction.dot(sun), -1, 1);
    const angle = Math.acos(dot);
    const energy =
      (Math.exp(-Math.pow(angle / 0.018, 2)) * 20 +
        Math.exp(-Math.pow(angle / 0.17, 2)) * 0.7) *
      (sunset ? 0.8 : 1);
    color.add(new T.Color(p.sunColor).multiplyScalar(energy));
  }
  return color;
}
function createStadiumEnvironment(preset: StadiumEnvironment): T.DataTexture {
  const width = 512,
    height = 256;
  const pixels = new Uint16Array(width * height * 4);
  const dir = new T.Vector3();
  for (let y = 0; y < height; y++) {
    const latitude = ((y + 0.5) / height - 0.5) * Math.PI;
    const cos = Math.cos(latitude);
    for (let x = 0; x < width; x++) {
      const phi = ((x + 0.5) / width - 0.5) * TAU;
      dir.set(Math.cos(phi) * cos, Math.sin(latitude), Math.sin(phi) * cos);
      const color = stadiumSkyRadiance(preset, dir);
      const i = (y * width + x) * 4;
      pixels[i] = T.DataUtils.toHalfFloat(color.r);
      pixels[i + 1] = T.DataUtils.toHalfFloat(color.g);
      pixels[i + 2] = T.DataUtils.toHalfFloat(color.b);
      pixels[i + 3] = T.DataUtils.toHalfFloat(1);
    }
  }
  const texture = new T.DataTexture(
    pixels,
    width,
    height,
    T.RGBAFormat,
    T.HalfFloatType,
  );
  texture.mapping = T.EquirectangularReflectionMapping;
  texture.colorSpace = T.LinearSRGBColorSpace;
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// Original video-board artwork, drawn independently of any broadcast feed.
// Its miniature pitch uses the simulated match's colors and clear geometry.
function createStadiumVideoTexture(): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 384;
  const ctx = require2d(c);
  ctx.fillStyle = "#102c60";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#a51f42";
  ctx.fillRect(0, 0, 160, 384);
  ctx.fillRect(864, 0, 160, 384);
  ctx.fillStyle = "#f4cf62";
  ctx.fillRect(0, 0, 1024, 7);
  ctx.fillStyle = "#edf1fb";
  ctx.font = "bold 29px Arial";
  ctx.textAlign = "center";
  ctx.fillText("MATCHDAY", 512, 43);
  ctx.font = "bold 23px Arial";
  ctx.fillText("HOME", 80, 184);
  ctx.fillText("AWAY", 944, 184);
  for (let col = 0; col < 12; col++) {
    ctx.fillStyle = col % 2 ? "#477c2d" : "#588d36";
    ctx.fillRect(178 + col * 55.7, 64, 56, 298);
  }
  ctx.strokeStyle = "#e5edda";
  ctx.lineWidth = 3;
  ctx.strokeRect(196, 80, 632, 266);
  ctx.beginPath();
  ctx.moveTo(512, 80);
  ctx.lineTo(512, 346);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(512, 213, 39, 0, TAU);
  ctx.stroke();
  ctx.strokeRect(196, 152, 98, 122);
  ctx.strokeRect(730, 152, 98, 122);
  for (let i = 0; i < 22; i++) {
    const home = i < 11;
    const column = i % 11;
    const x = (home ? 235 : 575) + (column % 3) * 87;
    const y = 117 + ((Math.floor(column / 3) * 67 + (column % 3) * 13) % 200);
    ctx.fillStyle = home ? "#a91d49" : "#f3efe1";
    ctx.beginPath();
    ctx.arc(x, y, 6.5, 0, TAU);
    ctx.fill();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

// Architectural LED concept, not a projection of the reference image.
// Radial bays and blue/garnet gradients echo the illuminated exterior.
function createCanopyUndersideTexture(): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 256;
  const ctx = require2d(c);
  const width = c.width / 92;
  for (let bay = 0; bay < 92; bay++) {
    const x = bay * width;
    const g = ctx.createLinearGradient(x, 0, x + width, 0);
    g.addColorStop(0, "#b6a68e");
    g.addColorStop(0.12, "#d8c6a9");
    g.addColorStop(0.55, bay % 3 ? "#f2e4c9" : "#e6d9c0");
    g.addColorStop(0.92, "#c6b59b");
    g.addColorStop(1, "#ad9e86");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, width + 0.5, c.height);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function createFacadeGlowTexture(): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 128;
  const ctx = require2d(c);
  ctx.fillStyle = "#100d16";
  ctx.fillRect(0, 0, c.width, c.height);
  const width = c.width / 144;
  for (let i = 0; i < 144; i++) {
    const lit = (Math.imul(i + 17, 2654435761) >>> 0) % 7 !== 0;
    const g = ctx.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0, lit ? "#ffcf92" : "#302d37");
    g.addColorStop(0.6, lit ? "#b17b4a" : "#1d1b28");
    g.addColorStop(1, "#40313a");
    ctx.fillStyle = g;
    ctx.fillRect(i * width + 1, 5, width - 2, c.height - 10);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function createCanopyLightTexture(): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 384;
  const ctx = require2d(c);
  const gradient = ctx.createLinearGradient(0, 0, 0, c.height);
  gradient.addColorStop(0, "#8b275e");
  gradient.addColorStop(0.22, "#cb406e");
  gradient.addColorStop(0.53, "#a63e79");
  gradient.addColorStop(0.75, "#3850a5");
  gradient.addColorStop(1, "#4267c5");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, c.width, c.height);
  for (let row = 0; row < 8; row++) {
    for (let bay = 0; bay < 92; bay++) {
      const x = (bay * c.width) / 92,
        y = (row * c.height) / 8;
      const light = ctx.createRadialGradient(
        x + 11,
        y + 20,
        1,
        x + 11,
        y + 22,
        25,
      );
      light.addColorStop(0, "rgba(255,235,255,.48)");
      light.addColorStop(0.7, "rgba(255,210,230,.10)");
      light.addColorStop(1, "rgba(29,20,59,.32)");
      ctx.fillStyle = light;
      ctx.fillRect(x + 1, y + 1, c.width / 92 - 2, c.height / 8 - 2);
    }
  }
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

function createSupporterFlagTexture(kind: number): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 192;
  c.height = 128;
  const ctx = require2d(c);
  const colors = kind === 0 ? ["#9e1c42", "#1b3d80"] : ["#d7a826", "#a5213b"];
  const stripes = kind === 0 ? 4 : 9;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = colors[i % 2]!;
    ctx.fillRect(0, (i * c.height) / stripes, c.width, c.height / stripes + 1);
  }
  const shade = ctx.createLinearGradient(0, 0, c.width, c.height);
  shade.addColorStop(0, "rgba(0,0,0,.24)");
  shade.addColorStop(0.42, "rgba(255,255,255,.10)");
  shade.addColorStop(1, "rgba(0,0,0,.19)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, c.width, c.height);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function createIdentityTexture(
  text: string,
  foreground: string,
  background: string,
  repeats = 1,
): T.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 128;
  const ctx = require2d(canvas);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = foreground;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "700 55px Arial, sans-serif";
  for (let n = 0; n < repeats; n++)
    ctx.fillText(
      text,
      ((n + 0.5) / repeats) * canvas.width,
      68,
      (canvas.width / repeats) * 0.83,
    );
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

// Low-poly sculpted chair: two rounded shells, no high-density model assets.
// Each shell contains 8 vertices per face and a bevel-like smoothed perimeter.
function createSeatShellGeometry(): T.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const panel = (
    w: number,
    h: number,
    r: number,
    thickness: number,
    pan: boolean,
  ) => {
    const x = w / 2,
      y = h / 2;
    const corners = [
      [-x + r, -y],
      [x - r, -y],
      [x, -y + r],
      [x, y - r],
      [x - r, y],
      [-x + r, y],
      [-x, y - r],
      [-x, -y + r],
    ];
    const base = positions.length / 3;
    const firstIndex = indices.length;
    for (const side of [-1, 1])
      for (const [u, v] of corners) {
        // Curved moulded plastic; the back is slightly reclined.
        const bow = (1 - Math.pow(u! / x, 2)) * 0.018;
        if (pan)
          positions.push(u!, 0.39 + (side * thickness) / 2 + bow, v! - 0.04);
        else
          positions.push(
            u!,
            0.6 + v!,
            0.19 + v! * 0.22 + (side * thickness) / 2 + bow,
          );
      }
    for (let i = 1; i < 7; i++)
      indices.push(
        base,
        base + i + 1,
        base + i,
        base + 8,
        base + 8 + i,
        base + 8 + i + 1,
      );
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      indices.push(
        base + i,
        base + j,
        base + i + 8,
        base + j,
        base + j + 8,
        base + i + 8,
      );
    }
    // The pan swaps the local depth and height axes compared with the back.
    // Reverse that shell's winding so both shells have outward-facing normals.
    if (pan)
      for (let i = firstIndex; i < indices.length; i += 3)
        [indices[i + 1], indices[i + 2]] = [indices[i + 2]!, indices[i + 1]!];
  };
  panel(SEAT_WIDTH, 0.41, 0.055, 0.075, true);
  panel(SEAT_WIDTH, 0.48, 0.06, 0.065, false);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function seatMosaicMask(): Uint8ClampedArray {
  const c = document.createElement("canvas");
  c.width = 12 * UPPER_TIER.cols;
  c.height = UPPER_TIER.rows;
  const ctx = require2d(c);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 29px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Original descriptive word mosaic, not a reproduced crest/club artwork.
  ctx.fillText("CAMP NOU", c.width / 2, c.height / 2 + 1, c.width * 0.91);
  return ctx.getImageData(0, 0, c.width, c.height).data;
}

// Far seats retain the top, front edge and both sides of the backrest.
// Explicit normals make the compact shell pickable from either side.
function createCompactSeatGeometry(): T.BufferGeometry {
  const half = SEAT_WIDTH / 2;
  const positions: number[] = [];
  function quad(a: number[], b: number[], c: number[], d: number[]) {
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  quad(
    [-half, 0.428, -0.245],
    [-half, 0.428, 0.165],
    [half, 0.428, 0.165],
    [half, 0.428, -0.245],
  );
  quad(
    [-half, 0.353, -0.245],
    [-half, 0.428, -0.245],
    [half, 0.428, -0.245],
    [half, 0.353, -0.245],
  );
  quad(
    [-half, 0.36, 0.157],
    [-half, 0.84, 0.157],
    [half, 0.84, 0.157],
    [half, 0.36, 0.157],
  );
  quad(
    [half, 0.36, 0.223],
    [half, 0.84, 0.223],
    [-half, 0.84, 0.223],
    [-half, 0.36, 0.223],
  );
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

// Partition the globally shuffled occupancy ranks without changing which
// physical seats are occupied at any density. Ranks in each chunk are sorted.
function partitionSpectatorRanks(
  order: Uint32Array,
  chunkBySeat: Uint8Array,
  chunkCount: number,
) {
  const ranks = Array.from({ length: chunkCount }, () => [] as number[]);
  const localByRank = new Uint32Array(order.length);
  for (let rank = 0; rank < order.length; rank++) {
    const chunk = chunkBySeat[order[rank]!]!;
    localByRank[rank] = ranks[chunk]!.length;
    ranks[chunk]!.push(rank);
  }
  return { ranks, localByRank };
}
function occupiedChunkCount(ranks: number[], count: number) {
  let lo = 0,
    hi = ranks.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (ranks[mid]! < count) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function mergeBoxParts(
  parts: readonly {
    w: number;
    h: number;
    d: number;
    x: number;
    y: number;
    z: number;
  }[],
): T.BufferGeometry {
  const template = new T.BoxGeometry(1, 1, 1);
  const templatePosition = template.getAttribute(
    "position",
  ) as T.BufferAttribute;
  const templateNormal = template.getAttribute("normal") as T.BufferAttribute;
  const templateUv = template.getAttribute("uv") as T.BufferAttribute;
  const templateIndex = template.index;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const vertexCount = templatePosition.count;
  for (const part of parts) {
    const base = positions.length / 3;
    for (let i = 0; i < vertexCount; i++) {
      positions.push(
        templatePosition.getX(i) * part.w + part.x,
        templatePosition.getY(i) * part.h + part.y,
        templatePosition.getZ(i) * part.d + part.z,
      );
      normals.push(
        templateNormal.getX(i),
        templateNormal.getY(i),
        templateNormal.getZ(i),
      );
      uvs.push(templateUv.getX(i), templateUv.getY(i));
    }
    if (templateIndex) {
      for (let i = 0; i < templateIndex.count; i++) {
        indices.push(templateIndex.getX(i) + base);
      }
    }
  }
  template.dispose();
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

// Deterministic seat-local supporter gestures. The two arm segments retain
// anatomical lengths and never move the actual occupied seat transform.
type SupporterGesture = "rest" | "clap" | "cheer" | "wave";
function supporterGesture(id: number): SupporterGesture {
  const hash = (Math.imul(id + 19, 2654435761) >>> 0) % 16;
  return hash === 0
    ? "cheer"
    : hash === 1
      ? "wave"
      : hash <= 3
        ? "clap"
        : "rest";
}
function supporterArmPose(
  id: number,
  side: number,
  time: number,
  gestures: boolean,
) {
  const gesture = gestures ? supporterGesture(id) : "rest";
  const phase =
    time * 3.8 + ((Math.imul(id + 9, 1597334677) >>> 0) % 1000) / 160;
  const shoulder = new T.Vector3(side * 0.144, 0.81, -0.066);
  const pulse = 0.5 + 0.5 * Math.sin(phase * 0.22);
  const lift =
    gesture === "cheer"
      ? 1.5 + 0.73 * pulse
      : gesture === "wave" && side > 0
        ? 1.75 + 0.28 * Math.sin(phase * 0.62)
        : gesture === "clap"
          ? 0.62 + 0.16 * pulse
          : 0.14;
  const direction = new T.Vector3(
    side * 0.12,
    -Math.cos(lift),
    -Math.sin(lift) * 0.85,
  ).normalize();
  const elbow = shoulder.clone().addScaledVector(direction, 0.22);
  let forearm = new T.Vector3(-side * 0.16, -0.65, -0.72);
  if (gesture === "clap") {
    const gap = 0.044 + 0.07 * (0.5 + 0.5 * Math.sin(phase));
    forearm = new T.Vector3(
      side * gap,
      0.83 + 0.02 * Math.sin(phase),
      -0.38,
    ).sub(elbow);
  } else if (gesture === "cheer" || (gesture === "wave" && side > 0)) {
    forearm = new T.Vector3(
      -side * 0.13 + (gesture === "wave" ? Math.sin(phase) * 0.25 : 0),
      0.94,
      -0.17,
    );
  }
  const wrist = elbow.clone().addScaledVector(forearm.normalize(), 0.205);
  return { shoulder, elbow, wrist, gesture };
}

// A fixed-length two-bone arm solve for footballers. The wrist tracks the
// running/kick target within reachable distance, with a lateral elbow pole.
function playerArmPose(
  side: number,
  motion: ReturnType<typeof playerMotion>,
  bob: number,
  lean: number,
) {
  const { effort, kick, phase } = motion;
  const swing = -Math.sin(phase + (side < 0 ? Math.PI : 0)) * effort;
  const shoulder = new T.Vector3(side * 0.181, 1.395 + bob, lean * 0.35);
  const wrist = new T.Vector3(
    side * (0.206 + kick * 0.17),
    0.955 + bob + effort * 0.13 + kick * 0.11,
    swing * 0.18 + 0.05 + effort * 0.09 - side * kick * 0.11,
  );
  const delta = wrist.clone().sub(shoulder);
  const distance = clamp(delta.length(), 0.025, 0.484);
  const axis = delta.normalize();
  wrist.copy(shoulder).addScaledVector(axis, distance);
  const upper = 0.25,
    lower = 0.235;
  const along =
    (upper * upper - lower * lower + distance * distance) / (2 * distance);
  const bend = Math.sqrt(Math.max(0, upper * upper - along * along));
  const pole = new T.Vector3(side * 0.52, -0.12, -0.85);
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  const elbow = shoulder
    .clone()
    .addScaledVector(axis, along)
    .addScaledVector(pole, bend);
  return { shoulder, elbow, wrist };
}

// A small, versioned flat deformation rig. Bind joints are in metres on
// the existing original player body, +Z forward. The match IK drives each
// bone directly; there is no independent clip clock or pitch path.
const PLAYER_RIG_MATERIALS = [
  "Skin",
  "Jersey",
  "Shorts",
  "Socks",
  "Boots",
  "Hair",
  "Face",
] as const;
type RigJoint = { position: T.Vector3; rotation: T.Quaternion };
function footballRigBindPose(): Record<string, T.Vector3> {
  const bind: Record<string, T.Vector3> = {
    Pelvis: new T.Vector3(0, 0.9, 0),
    Torso: new T.Vector3(0, 0.9, 0),
    Head: new T.Vector3(0, 1.5, 0),
  };
  const rest = { facing: 0, effort: 0, phase: 0, kick: 0, scale: 1, speed: 0 };
  for (const side of [-1, 1]) {
    const suffix = side < 0 ? "L" : "R";
    const leg = playerLegPose(side, rest);
    const arm = playerArmPose(side, rest, 0, 0);
    bind["Thigh" + suffix] = leg.hip;
    bind["Shin" + suffix] = leg.knee;
    bind["Foot" + suffix] = leg.ankle;
    bind["UpperArm" + suffix] = arm.shoulder;
    bind["Forearm" + suffix] = arm.elbow;
    bind["Hand" + suffix] = arm.wrist;
  }
  return bind;
}
const FOOTBALL_RIG_BIND = footballRigBindPose();
const FOOTBALL_RIG_NAMES = Object.keys(FOOTBALL_RIG_BIND);

function footballRigPose(
  motion: ReturnType<typeof playerMotion>,
  headTurn: number,
): Record<string, RigJoint> {
  const { effort, phase, kick } = motion;
  const bob = Math.abs(Math.sin(phase * 2)) * effort * 0.013;
  const lean = effort * 0.12 - kick * 0.085;
  const x = new T.Vector3(1, 0, 0);
  const tilt = new T.Quaternion().setFromAxisAngle(x, lean);
  const pelvis = new T.Vector3(0, 0.9 + bob, 0);
  const head = FOOTBALL_RIG_BIND.Head!.clone()
    .sub(FOOTBALL_RIG_BIND.Torso!)
    .applyQuaternion(tilt)
    .add(pelvis);
  const result: Record<string, RigJoint> = {
    Pelvis: { position: pelvis, rotation: new T.Quaternion() },
    Torso: { position: pelvis, rotation: tilt },
    Head: {
      position: head,
      rotation: tilt
        .clone()
        .multiply(
          new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), headTurn),
        ),
    },
  };
  function segment(
    name: string,
    endName: string,
    start: T.Vector3,
    end: T.Vector3,
  ) {
    const rest = FOOTBALL_RIG_BIND[endName]!.clone()
      .sub(FOOTBALL_RIG_BIND[name]!)
      .normalize();
    result[name] = {
      position: start,
      rotation: new T.Quaternion().setFromUnitVectors(
        rest,
        end.clone().sub(start).normalize(),
      ),
    };
  }
  for (const side of [-1, 1]) {
    const suffix = side < 0 ? "L" : "R";
    const leg = playerLegPose(side, motion);
    const arm = playerArmPose(side, motion, bob, lean);
    segment("Thigh" + suffix, "Shin" + suffix, leg.hip, leg.knee);
    segment("Shin" + suffix, "Foot" + suffix, leg.knee, leg.ankle);
    result["Foot" + suffix] = {
      position: leg.ankle,
      rotation: new T.Quaternion().setFromAxisAngle(
        x,
        -leg.lift * 0.32 - leg.kick * 0.22,
      ),
    };
    segment("UpperArm" + suffix, "Forearm" + suffix, arm.shoulder, arm.elbow);
    segment("Forearm" + suffix, "Hand" + suffix, arm.elbow, arm.wrist);
    result["Hand" + suffix] = {
      position: arm.wrist,
      rotation: result["Forearm" + suffix]!.rotation.clone(),
    };
  }
  return result;
}

function collectFootballRig(model: T.Object3D): Map<string, T.Bone> {
  const bones = new Map<string, T.Bone>();
  model.traverse((child) => {
    if (child instanceof T.Bone) {
      if (bones.has(child.name)) throw new Error("Duplicate player bone.");
      bones.set(child.name, child);
    }
  });
  if (
    bones.size !== FOOTBALL_RIG_NAMES.length ||
    FOOTBALL_RIG_NAMES.some((name) => !bones.has(name))
  )
    throw new Error(
      "Player model does not implement the Davinci football rig.",
    );
  return bones;
}
function validateFootballRig(model: T.Object3D): number {
  model.updateMatrixWorld(true);
  const bones = collectFootballRig(model);
  const identity = new T.Matrix4();
  const approximatelyIdentity = (m: T.Matrix4) =>
    m.elements.every(
      (value, index) => Math.abs(value - identity.elements[index]!) < 0.002,
    );
  for (const [name, bone] of bones) {
    if (
      !bone.parent ||
      !approximatelyIdentity(bone.parent.matrixWorld) ||
      bone.position.distanceTo(FOOTBALL_RIG_BIND[name]!) > 0.002 ||
      Math.abs(bone.quaternion.w) < 0.99999 ||
      bone.scale.distanceTo(new T.Vector3(1, 1, 1)) > 0.002
    )
      throw new Error(
        "Player bind joints must use the versioned metre-based flat rig.",
      );
  }
  let triangles = 0,
    meshes = 0,
    pixels = 0;
  const textures = new Set<T.Texture>();
  model.traverse((child) => {
    if (!(child instanceof T.Mesh)) return;
    if (
      !(child instanceof T.SkinnedMesh) ||
      !approximatelyIdentity(child.matrixWorld) ||
      child.skeleton.bones.length !== bones.size ||
      child.skeleton.bones.some((b) => bones.get(b.name) !== b)
    )
      throw new Error(
        "Expected an embedded skinned player mesh bound to the shared rig.",
      );
    meshes++;
    const geometry = child.geometry;
    const positions = geometry.getAttribute("position"),
      joints = geometry.getAttribute("skinIndex"),
      weights = geometry.getAttribute("skinWeight");
    if (
      !positions ||
      !joints ||
      !weights ||
      joints.itemSize !== 4 ||
      weights.itemSize !== 4 ||
      joints.count !== positions.count ||
      weights.count !== positions.count
    )
      throw new Error("Player skin weights are missing.");
    for (let i = 0; i < positions.count; i++) {
      const ids = [
        joints.getX(i),
        joints.getY(i),
        joints.getZ(i),
        joints.getW(i),
      ];
      const ws = [
        weights.getX(i),
        weights.getY(i),
        weights.getZ(i),
        weights.getW(i),
      ];
      if (
        ids.some((id) => !Number.isInteger(id) || id < 0 || id >= bones.size) ||
        ws.some((w) => !Number.isFinite(w) || w < 0 || w > 1) ||
        Math.abs(ws.reduce((a, b) => a + b, 0) - 1) > 0.002
      )
        throw new Error("Invalid player skin weight.");
    }
    triangles += (geometry.index?.count ?? positions.count) / 3;
    for (const material of Array.isArray(child.material)
      ? child.material
      : [child.material]) {
      if (
        !(material instanceof T.MeshStandardMaterial) ||
        !PLAYER_RIG_MATERIALS.some((name) => name === material.name)
      )
        throw new Error("Player material roles must match the rig contract.");
      for (const value of Object.values(material))
        if (value instanceof T.Texture && !textures.has(value)) {
          textures.add(value);
          const image = value.image as
            | { width?: number; height?: number }
            | undefined;
          pixels += (image?.width ?? 0) * (image?.height ?? 0);
          if (
            (image?.width ?? 0) > 2048 ||
            (image?.height ?? 0) > 2048 ||
            pixels > 8 * 1024 * 1024
          )
            throw new Error("Player texture budget exceeded.");
        }
    }
    child.castShadow = false;
    child.receiveShadow = true;
    child.frustumCulled = false;
  });
  const bounds = new T.Box3().setFromObject(model);
  const size = bounds.getSize(new T.Vector3());
  if (
    !meshes ||
    meshes > 8 ||
    triangles > 18000 ||
    size.y < 1.6 ||
    size.y > 2.05 ||
    bounds.min.y < -0.08 ||
    bounds.min.y > 0.15 ||
    size.x > 0.95 ||
    size.z > 0.9
  )
    throw new Error(
      "Player model must be a budgeted metre-scale standing adult.",
    );
  return triangles;
}

// Merge small articulated primitives without a model-loader dependency.
function joinSpectatorParts(parts: T.BufferGeometry[]): T.BufferGeometry {
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [];
  for (const part of parts) {
    const pos = part.getAttribute("position");
    const normal = part.getAttribute("normal");
    const index = part.index;
    const offset = positions.length / 3;
    positions.push(...Array.from(pos.array));
    normals.push(...Array.from(normal.array));
    for (let i = 0; i < (index?.count ?? pos.count); i++) {
      indices.push(offset + (index ? index.getX(i) : i));
    }
    part.dispose();
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  g.setIndex(indices);
  return g;
}

function createBandGeometry(
  depth: number,
  y0: number,
  y1: number,
  segments = 96,
  uRepeat = 1,
): T.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * TAU;
    const low = bowlPoint(theta, depth, y0);
    const high = bowlPoint(theta, depth, y1);
    positions.push(low.x, low.y, low.z, high.x, high.y, high.z);
    const u = (i / segments) * uRepeat;
    uvs.push(u, 0, u, 1);
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// A reusable two-dimensional strip grid; surfaces have real nonzero area.
function surfaceGeometry(
  point: (u: number, v: number) => T.Vector3,
  angularSteps = 192,
  radialSteps = 1,
): T.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= radialSteps; j++) {
    for (let i = 0; i <= angularSteps; i++) {
      const p = point(i / angularSteps, j / radialSteps);
      positions.push(p.x, p.y, p.z);
      uvs.push(i / angularSteps, j / radialSteps);
    }
  }
  for (let j = 0; j < radialSteps; j++) {
    for (let i = 0; i < angularSteps; i++) {
      const a = j * (angularSteps + 1) + i;
      const b = a + 1;
      const c = a + angularSteps + 1;
      indices.push(a, b, c, b, c + 1, c);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
function annularGeometry(
  inner: number,
  outer: number,
  y: number,
): T.BufferGeometry {
  return surfaceGeometry((u, v) =>
    bowlPoint(u * TAU, T.MathUtils.lerp(inner, outer, v), y),
  );
}
function roofSurface(start: number, end: number, offset = 0): T.BufferGeometry {
  return surfaceGeometry(
    (u, v) => roofPoint(u * TAU, T.MathUtils.lerp(start, end, v), offset),
    184,
    12,
  );
}
function roofRing(t: number, height: number, offset = 0): T.BufferGeometry {
  return surfaceGeometry(
    (u, v) => roofPoint(u * TAU, t, offset + (v - 0.5) * height),
    184,
  );
}

function createSolarGeometry(): T.BufferGeometry {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const bays = ARCHITECTURE.roof.supportCount * 2;
  for (let bay = 0; bay < bays; bay++) {
    if (bay % 9 === 0) continue; // maintenance access strip
    for (let row = 0; row < 5; row++) {
      const start = 0.55 + row * 0.073;
      const end = start + 0.064;
      const a = ((bay + 0.075) / bays) * TAU;
      const b = ((bay + 0.925) / bays) * TAU;
      // One quad per module, subdivided across the curved roof edge.
      for (let j = 0; j < 3; j++) {
        const theta0 = T.MathUtils.lerp(a, b, j / 3);
        const theta1 = T.MathUtils.lerp(a, b, (j + 1) / 3);
        const base = positions.length / 3;
        for (const [theta, t, u, v] of [
          [theta0, start, j / 3, 0],
          [theta1, start, (j + 1) / 3, 0],
          [theta0, end, j / 3, 1],
          [theta1, end, (j + 1) / 3, 1],
        ] as const) {
          const p = roofPoint(theta, t, 0.16);
          positions.push(p.x, p.y, p.z);
          uv.push(u, v);
        }
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
function createSolarTexture(): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = require2d(c);
  ctx.fillStyle = "#263b52";
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = "#8094a6";
  ctx.lineWidth = 1.4;
  ctx.strokeRect(1, 1, 126, 126);
  for (let i = 1; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 16, 1);
    ctx.lineTo(i * 16, 127);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(1, i * 16);
    ctx.lineTo(127, i * 16);
    ctx.stroke();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function portalRows(tier: Tier): readonly [number, number] {
  const start = Math.round(tier.rows * 0.54);
  return [start, start + 2];
}
function isPortalBoundary(boundary: number): boolean {
  return boundary % 3 === 0;
}

function createDeckGeometry(
  ring: number,
  section: number,
  aisle = false,
): T.BufferGeometry {
  const tier = tierFor(ring);
  const vertices: number[] = [];
  const uvs: number[] = [];
  const half = tier.depthStep / 2;
  const gap = aisleFraction(tier.cols);
  const ranges: readonly (readonly [number, number])[] = aisle
    ? [
        [0, gap],
        [1 - gap, 1],
      ]
    : [[gap, 1 - gap]];
  const strip = (
    thetaA: number,
    thetaB: number,
    d0: number,
    h0: number,
    d1: number,
    h1: number,
  ) => {
    const a = bowlPoint(thetaA, d0, h0);
    const b = bowlPoint(thetaB, d0, h0);
    const c = bowlPoint(thetaA, d1, h1);
    const d = bowlPoint(thetaB, d1, h1);
    for (const [point, u, v] of [
      [a, thetaA / TAU, d0 + h0],
      [b, thetaB / TAU, d0 + h0],
      [c, thetaA / TAU, d1 + h1],
      [b, thetaB / TAU, d0 + h0],
      [d, thetaB / TAU, d1 + h1],
      [c, thetaA / TAU, d1 + h1],
    ] as const) {
      vertices.push(point.x, point.y, point.z);
      uvs.push(u * 48, v * 0.35);
    }
  };
  for (const [start, end] of ranges) {
    const subdivisions = aisle ? 2 : 8;
    for (let part = 0; part < subdivisions; part++) {
      const a =
        ((section + T.MathUtils.lerp(start, end, part / subdivisions)) /
          SECTORS) *
        TAU;
      const b =
        ((section + T.MathUtils.lerp(start, end, (part + 1) / subdivisions)) /
          SECTORS) *
        TAU;
      for (let row = 1; row <= tier.rows; row++) {
        const [portalStart, portalEnd] = portalRows(tier);
        const boundary = start === 0 ? section : (section + 1) % SECTORS;
        // Keep aisle portals open across adjoining section edges; individual
        // seat IDs are preserved because no seats occupy this gap.
        if (
          aisle &&
          isPortalBoundary(boundary) &&
          row >= portalStart &&
          row <= portalEnd
        )
          continue;
        const depth = tier.depth + (row - 1) * tier.depthStep;
        const height = tier.height + (row - 1) * tier.rowRise;
        const inner = depth - half;
        const outer = depth + half;
        if (aisle && row > 1) {
          // An intermediate half-riser creates a proper stair in the aisle.
          const mid = height - tier.rowRise / 2;
          strip(a, b, inner, height - tier.rowRise, inner, mid);
          strip(a, b, inner, mid, depth, mid);
          strip(a, b, depth, mid, depth, height);
          strip(a, b, depth, height, outer, height);
        } else {
          strip(a, b, inner, height - tier.rowRise, inner, height);
          strip(a, b, inner, height, outer, height);
        }
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

// Batch neighboring aisle geometry without changing triangles, normals or
// texture coordinates. Four-section batches preserve useful frustum culling.
function mergeAisleGeometry(parts: T.BufferGeometry[]): T.BufferGeometry {
  const result = new T.BufferGeometry();
  for (const name of ["position", "normal", "uv"] as const) {
    const size = name === "uv" ? 2 : 3;
    const merged = new Float32Array(
      parts.reduce((n, p) => n + p.getAttribute(name).count * size, 0),
    );
    let cursor = 0;
    for (const part of parts) {
      const array = part.getAttribute(name).array;
      merged.set(array, cursor);
      cursor += array.length;
    }
    result.setAttribute(name, new T.BufferAttribute(merged, size));
  }
  for (const part of parts) part.dispose();
  result.computeBoundingSphere();
  return result;
}
function decodeSeatInstance(id: number): StadiumSeat | null {
  const lowerCount = SECTORS * LOWER_TIER.rows * LOWER_TIER.cols;
  const middleCount = SECTORS * MIDDLE_TIER.rows * MIDDLE_TIER.cols;
  const upperCount = SECTORS * UPPER_TIER.rows * UPPER_TIER.cols;
  let ring = 0;
  let offset = 0;
  if (id < lowerCount) {
    ring = 1;
  } else if (id < lowerCount + middleCount) {
    ring = 2;
    offset = lowerCount;
  } else if (id < lowerCount + middleCount + upperCount) {
    ring = 3;
    offset = lowerCount + middleCount;
  } else {
    return null;
  }
  const tier = tierFor(ring);
  const perSection = tier.rows * tier.cols;
  const withinRing = id - offset;
  const section = Math.floor(withinRing / perSection);
  const withinSection = withinRing - section * perSection;
  const row = Math.floor(withinSection / tier.cols) + 1;
  const seat = (withinSection % tier.cols) + 1;
  return { ring, section, row, seat };
}

// Elliptical anatomical cross sections. UVs wrap continuously around the
// body; shared seam normals avoid a hard seam on the front of the shirt.
type BodyRing = readonly [y: number, width: number, depth: number, z?: number];
function playerProfile(
  rings: readonly BodyRing[],
  segments = 20,
): T.BufferGeometry {
  const positions: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  const min = rings[0]![0],
    max = rings[rings.length - 1]![0];
  for (let i = 0; i < rings.length; i++) {
    const [y, w, d, z = 0] = rings[i]!;
    for (let j = 0; j <= segments; j++) {
      const angle = (j / segments) * TAU;
      positions.push(Math.sin(angle) * w, y, Math.cos(angle) * d + z);
      uv.push(j / segments, (y - min) / (max - min));
      if (i < rings.length - 1 && j < segments) {
        const a = i * (segments + 1) + j,
          b = a + segments + 1;
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const normals = geo.getAttribute("normal");
  for (let row = 0; row < rings.length; row++) {
    const a = row * (segments + 1),
      b = a + segments;
    const normal = new T.Vector3(
      normals.getX(a) + normals.getX(b),
      normals.getY(a) + normals.getY(b),
      normals.getZ(a) + normals.getZ(b),
    ).normalize();
    normals.setXYZ(a, normal.x, normal.y, normal.z);
    normals.setXYZ(b, normal.x, normal.y, normal.z);
  }
  return geo;
}
function makePlayerKitTexture(group: number): T.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = require2d(canvas);
  const colors =
    group === 0
      ? ["#a82042", "#222f68"]
      : group === 1
        ? ["#e8e8de", "#d9dcd7"]
        : ["#d8b64e", "#b89a38"];
  ctx.fillStyle = colors[0]!;
  ctx.fillRect(0, 0, 512, 256);
  for (let x = 0; x < 512; x += 128) {
    ctx.fillStyle = colors[1]!;
    ctx.fillRect(x + 31, 0, group === 0 ? 64 : 16, 256);
  }
  // Woven textile, seams and understated generic collar/hem accents.
  for (let y = 1; y < 256; y += 3) {
    ctx.fillStyle = y % 2 ? "rgba(255,255,255,.025)" : "rgba(0,0,0,.035)";
    ctx.fillRect(0, y, 512, 1);
  }
  ctx.fillStyle = group === 0 ? "#d6b759" : group === 1 ? "#3b5368" : "#705d28";
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillStyle = "rgba(22,27,37,.22)";
  ctx.fillRect(0, 246, 512, 3);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
function createPlayerNumberTexture(): T.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 704;
  canvas.height = 96;
  const ctx = require2d(canvas);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 64px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < 11; i++) ctx.fillText(String(i + 1), i * 64 + 32, 48);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
function createContactShadow(): T.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = require2d(canvas);
  const gradient = ctx.createRadialGradient(32, 32, 4, 32, 32, 31);
  gradient.addColorStop(0, "rgba(255,255,255,.88)");
  gradient.addColorStop(0.45, "rgba(255,255,255,.55)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(canvas);
}
function createMatchBallTexture(): T.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = require2d(canvas);
  ctx.fillStyle = "#f3f1e9";
  ctx.fillRect(0, 0, 256, 128);
  // Original generic stitched panel marks, not a branded ball design.
  for (let row = 0; row < 3; row++)
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + (row % 2) * 32,
        y = 13 + row * 51;
      ctx.beginPath();
      for (let j = 0; j < 5; j++) {
        const a = (j / 5) * TAU - Math.PI / 2,
          px = x + Math.cos(a) * 13,
          py = y + Math.sin(a) * 13;
        if (j === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = "#293c50";
      ctx.fill();
      ctx.strokeStyle = "#838c93";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

// A static, aligned architectural shell is independent of seat/pitch data.
// Self-contained .glb only: no surprise external textures, buffers, or decoders.
const ARCHITECTURE_ASSET_LIMIT = 12 * 1024 * 1024;
const ARCHITECTURE_TRIANGLE_LIMIT = 400_000;
const ARCHITECTURE_SLOTS = ["canopy", "facade"] as const;
type ArchitectureSlot = (typeof ARCHITECTURE_SLOTS)[number];
type ArchitectureAssetState = "procedural" | "loading" | "ready" | "fallback";
export type StadiumPlayerAssetStatus = ArchitectureAssetState;
export type StadiumArchitectureAssets = Partial<
  Record<ArchitectureSlot, string>
>;
export type StadiumArchitectureStatus = Record<
  ArchitectureSlot,
  ArchitectureAssetState
>;

function architectureAssetUrl(source: string, pageUrl: string): string | null {
  try {
    const page = new URL(pageUrl);
    const url = new URL(source, page);
    // Same-origin assets avoid surprise network access and make license/
    // deployment ownership explicit. A consumer can host its own GLB.
    return url.origin === page.origin &&
      (url.protocol === "http:" || url.protocol === "https:") &&
      !url.username &&
      !url.password &&
      url.pathname.toLowerCase().endsWith(".glb")
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function validateArchitectureGlb(buffer: ArrayBuffer, character = false): void {
  if (
    buffer.byteLength < 20 ||
    buffer.byteLength > (character ? 3 * 1024 * 1024 : ARCHITECTURE_ASSET_LIMIT)
  )
    throw new Error("GLB exceeds the architecture byte budget.");
  const view = new DataView(buffer);
  const jsonLength = view.getUint32(12, true);
  if (
    view.getUint32(0, true) !== 0x46546c67 ||
    view.getUint32(4, true) !== 2 ||
    view.getUint32(8, true) !== buffer.byteLength ||
    view.getUint32(16, true) !== 0x4e4f534a ||
    jsonLength > buffer.byteLength - 20 ||
    jsonLength % 4 !== 0
  )
    throw new Error("Expected a glTF 2.0 binary file.");
  const json = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength)),
  ) as {
    asset?: { version?: string };
    buffers?: { uri?: string; byteLength?: number }[];
    images?: { uri?: string; bufferView?: number; mimeType?: string }[];
    bufferViews?: {
      buffer?: number;
      byteOffset?: number;
      byteLength?: number;
      extensions?: {
        EXT_meshopt_compression?: {
          buffer?: number;
          byteOffset?: number;
          byteLength?: number;
          count?: number;
          byteStride?: number;
        };
      };
    }[];
    accessors?: { count?: number }[];
    animations?: unknown[];
    skins?: { joints?: number[] }[];
    cameras?: unknown[];
    meshes?: {
      primitives?: {
        indices?: number;
        attributes?: { POSITION?: number };
        mode?: number;
      }[];
    }[];
    extensionsUsed?: string[];
    nodes?: unknown[];
    scenes?: unknown[];
  };
  if (
    json.asset?.version !== "2.0" ||
    (json.buffers ?? []).some(
      (buffer) =>
        buffer.uri !== undefined ||
        !Number.isSafeInteger(buffer.byteLength) ||
        (buffer.byteLength ?? 0) < 0 ||
        (buffer.byteLength ?? 0) > 64 * 1024 * 1024,
    ) ||
    (json.images ?? []).some(
      (image) =>
        image.uri !== undefined ||
        !Number.isSafeInteger(image.bufferView) ||
        image.bufferView! < 0 ||
        image.bufferView! >= (json.bufferViews?.length ?? 0) ||
        !["image/png", "image/jpeg", "image/webp"].includes(
          image.mimeType ?? "",
        ),
    ) ||
    (json.animations?.length ?? 0) ||
    (character
      ? json.skins?.length !== 1 ||
        json.skins[0]?.joints?.length !== FOOTBALL_RIG_NAMES.length
      : (json.skins?.length ?? 0)) ||
    (json.cameras?.length ?? 0) ||
    (json.scenes?.length ?? 0) !== 1 ||
    (json.nodes?.length ?? 0) > (character ? 64 : 256) ||
    (json.images?.length ?? 0) > (character ? 8 : 24) ||
    (json.extensionsUsed ?? []).some((name) =>
      [
        "KHR_lights_punctual",
        "KHR_draco_mesh_compression",
        "KHR_texture_basisu",
      ].includes(name),
    )
  )
    throw new Error(
      "Architecture GLBs must contain static embedded assets; use uncompressed or Meshopt geometry and embedded PNG/JPEG/WebP textures.",
    );
  // Also bound decoded buffer views: Meshopt files can be small on disk but
  // allocate much larger arrays during parsing. The loader never receives an
  // unbounded decompression request.
  let decodedBytes = 0;
  const maxDecoded = (character ? 16 : 64) * 1024 * 1024;
  for (const entry of json.bufferViews ?? []) {
    const count = entry.byteLength ?? -1;
    const offset = entry.byteOffset ?? 0;
    const bufferLength = json.buffers?.[entry.buffer ?? -1]?.byteLength ?? -1;
    if (
      !Number.isSafeInteger(count) ||
      count < 0 ||
      !Number.isSafeInteger(offset) ||
      offset < 0 ||
      offset + count > bufferLength
    )
      throw new Error("Invalid architecture buffer view.");
    decodedBytes += count;
    const compressed = entry.extensions?.EXT_meshopt_compression;
    if (compressed) {
      const decoded = (compressed.count ?? -1) * (compressed.byteStride ?? -1);
      const length = compressed.byteLength ?? -1;
      const start = compressed.byteOffset ?? 0;
      const sourceLength =
        json.buffers?.[compressed.buffer ?? -1]?.byteLength ?? -1;
      if (
        !Number.isSafeInteger(decoded) ||
        decoded !== count ||
        !Number.isSafeInteger(compressed.count) ||
        compressed.count! <= 0 ||
        !Number.isSafeInteger(compressed.byteStride) ||
        compressed.byteStride! <= 0 ||
        !Number.isSafeInteger(length) ||
        length <= 0 ||
        !Number.isSafeInteger(start) ||
        start < 0 ||
        start + length > sourceLength
      )
        throw new Error("Invalid compressed architecture buffer view.");
    }
    if (decodedBytes > maxDecoded)
      throw new Error("Architecture exceeds the decoded memory budget.");
  }
  let triangles = 0;
  for (const mesh of json.meshes ?? [])
    for (const primitive of mesh.primitives ?? []) {
      if (primitive.mode !== undefined && primitive.mode !== 4)
        throw new Error("Architecture geometry must use triangles.");
      const index = primitive.indices ?? primitive.attributes?.POSITION;
      const count =
        index === undefined ? undefined : json.accessors?.[index]?.count;
      if (
        !Number.isSafeInteger(count) ||
        (count ?? 0) <= 0 ||
        (count ?? 0) % 3 !== 0
      )
        throw new Error("Invalid triangle accessor.");
      triangles += (count ?? 0) / 3;
    }
  if (
    !triangles ||
    triangles > (character ? 18000 : ARCHITECTURE_TRIANGLE_LIMIT) ||
    (json.accessors ?? []).some(
      (accessor) =>
        !Number.isSafeInteger(accessor.count) ||
        (accessor.count ?? 0) > ARCHITECTURE_TRIANGLE_LIMIT * 3,
    )
  )
    throw new Error("Architecture geometry exceeds the triangle budget.");
}

async function fetchArchitectureGlb(
  url: string,
  signal: AbortSignal,
  character = false,
): Promise<ArrayBuffer> {
  const response = await fetch(url, {
    signal,
    credentials: "same-origin",
    redirect: "error",
  });
  if (!response.ok) throw new Error("Architecture file could not be loaded.");
  const limit = character ? 3 * 1024 * 1024 : ARCHITECTURE_ASSET_LIMIT;
  const length = Number(response.headers.get("content-length"));
  if (length > limit || !response.body)
    throw new Error("Architecture file exceeds the download budget.");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new Error("Architecture file exceeds the download budget.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  validateArchitectureGlb(bytes.buffer, character);
  return bytes.buffer;
}

function validateArchitectureModel(
  model: T.Object3D,
  slot: ArchitectureSlot,
): number {
  model.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(model);
  if (
    bounds.isEmpty() ||
    ![...bounds.min.toArray(), ...bounds.max.toArray()].every(Number.isFinite)
  )
    throw new Error("Architecture has invalid world bounds.");
  const size = bounds.getSize(new T.Vector3());
  const center = bounds.getCenter(new T.Vector3());
  const canopy = slot === "canopy";
  // Align with the current seat coordinate system: pitch center at (0,0,0),
  // metres, Y up, pitch length along X and width along Z.
  if (
    Math.abs(center.x) > 3 ||
    Math.abs(center.z) > 3 ||
    size.x < 235 ||
    size.x > 285 ||
    size.z < 195 ||
    size.z > 255 ||
    (canopy
      ? bounds.min.y < 52 || bounds.max.y > 70 || size.y < 2
      : bounds.min.y < -5 ||
        bounds.min.y > 10 ||
        bounds.max.y > 56 ||
        size.y < 35)
  )
    throw new Error(
      "Architecture must use the calibrated stadium world coordinates.",
    );
  let triangles = 0;
  let meshCount = 0;
  let texturePixels = 0;
  const checkedTextures = new Set<T.Texture>();
  model.traverse((child) => {
    if (!(child instanceof T.Mesh)) return;
    if (child instanceof T.SkinnedMesh)
      throw new Error("Architecture must be static.");
    meshCount++;
    const count =
      child.geometry.index?.count ??
      child.geometry.getAttribute("position")?.count ??
      0;
    triangles +=
      (count / 3) * (child instanceof T.InstancedMesh ? child.count : 1);
    for (const material of Array.isArray(child.material)
      ? child.material
      : [child.material]) {
      for (const item of Object.values(material)) {
        if (item instanceof T.Texture && !checkedTextures.has(item)) {
          checkedTextures.add(item);
          const image = item.image as
            | { width?: number; height?: number }
            | undefined;
          texturePixels += (image?.width ?? 0) * (image?.height ?? 0);
          if (
            (image?.width ?? 0) > 4096 ||
            (image?.height ?? 0) > 4096 ||
            texturePixels > 24 * 1024 * 1024
          )
            throw new Error(
              "Architecture textures exceed the image dimension or aggregate pixel budget.",
            );
        }
      }
    }
    child.castShadow = canopy;
    child.receiveShadow = true;
  });
  if (!meshCount || meshCount > 128 || triangles > ARCHITECTURE_TRIANGLE_LIMIT)
    throw new Error("Architecture exceeds the render budget.");
  // The open roof must not cover the field. Check the entire pitch width/
  // length on a grid from both sides, since GLB materials may be single-sided.
  {
    const ray = new T.Raycaster();
    for (const x of [-52, -26, 0, 26, 52])
      for (const z of [-33, 0, 33]) {
        for (const dir of [-1, 1]) {
          ray.set(
            new T.Vector3(x, dir < 0 ? 80 : canopy ? 40 : -10, z),
            new T.Vector3(0, dir, 0),
          );
          if (ray.intersectObject(model, true).length)
            throw new Error("Architecture must keep the pitch opening clear.");
        }
      }
  }
  return triangles;
}

function disposeArchitectureModel(model: T.Object3D): void {
  const geometries = new Set<T.BufferGeometry>();
  const materials = new Set<T.Material>();
  const textures = new Set<T.Texture>();
  const images = new Set<{ close?: () => void }>();
  const skeletons = new Set<T.Skeleton>();
  model.removeFromParent();
  model.traverse((child) => {
    if (!(child instanceof T.Mesh)) return;
    geometries.add(child.geometry);
    for (const material of Array.isArray(child.material)
      ? child.material
      : [child.material]) {
      materials.add(material);
      for (const item of Object.values(material)) {
        if (item instanceof T.Texture) textures.add(item);
      }
    }
    if (child instanceof T.InstancedMesh) child.dispose();
    if (child instanceof T.SkinnedMesh) skeletons.add(child.skeleton);
  });
  for (const texture of textures) {
    const image = texture.image as { close?: () => void } | undefined;
    if (image?.close) images.add(image);
    texture.dispose();
  }
  for (const image of images) image.close?.();
  for (const skeleton of skeletons) skeleton.dispose();
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
}

function percentile(samples: number[], p: number): number {
  if (!samples.length) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[
    Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * p) - 1))
  ]!;
}

// Explicit QA mode only. No GPU identity/timing is collected in ordinary
// installed components; timer queries never block on a GPU result.
function createStadiumPerformanceMonitor(
  renderer: T.WebGLRenderer,
  canvas: HTMLCanvasElement,
) {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const extension = gl.getExtension("EXT_disjoint_timer_query_webgl2") as {
    TIME_ELAPSED_EXT: number;
    GPU_DISJOINT_EXT: number;
  } | null;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  canvas.dataset.benchmarkGpu = info
    ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
    : "Not exposed by browser";
  canvas.dataset.benchmarkGpuTimer = extension ? "supported" : "unavailable";
  let key = "",
    warmUntil = 0,
    previous = 0,
    lastReport = 0,
    activeQuery: WebGLQuery | null = null;
  let pending: WebGLQuery[] = [];
  const frames: number[] = [],
    cpu: number[] = [],
    gpu: number[] = [];
  function push(list: number[], value: number) {
    if (value > 0 && Number.isFinite(value)) {
      list.push(value);
      if (list.length > 240) list.shift();
    }
  }
  function clearQueries() {
    for (const query of pending) gl.deleteQuery(query);
    pending = [];
  }
  function reset(next: string, now: number) {
    key = next;
    warmUntil = now + 2500;
    previous = 0;
    lastReport = 0;
    frames.length = cpu.length = gpu.length = 0;
    clearQueries();
    canvas.dataset.benchmarkSamples = "0";
    canvas.dataset.benchmarkStatus = next ? "warming-up" : "paused";
    for (const field of [
      "benchmarkFps",
      "benchmarkFrameP50",
      "benchmarkFrameP95",
      "benchmarkCpuP95",
      "benchmarkGpuP50",
      "benchmarkGpuP95",
      "benchmarkGpuSamples",
    ] as const)
      delete canvas.dataset[field];
  }
  return {
    before(next: string, now: number) {
      if (key !== next) reset(next, now);
      if (!next || now < warmUntil) return;
      if (extension) {
        if (gl.getParameter(extension.GPU_DISJOINT_EXT)) {
          clearQueries();
          gpu.length = 0;
          canvas.dataset.benchmarkGpuTimer = "disjoint";
          for (const field of [
            "benchmarkGpuP50",
            "benchmarkGpuP95",
            "benchmarkGpuSamples",
          ] as const)
            delete canvas.dataset[field];
        } else {
          canvas.dataset.benchmarkGpuTimer = "supported";
          while (
            pending.length &&
            gl.getQueryParameter(pending[0]!, gl.QUERY_RESULT_AVAILABLE)
          ) {
            const query = pending.shift()!;
            push(
              gpu,
              Number(gl.getQueryParameter(query, gl.QUERY_RESULT)) / 1e6,
            );
            gl.deleteQuery(query);
          }
          if (pending.length < 4) {
            activeQuery = gl.createQuery();
            if (activeQuery)
              gl.beginQuery(extension.TIME_ELAPSED_EXT, activeQuery);
          }
        }
      }
    },
    after(now: number, submission: number) {
      if (activeQuery && extension) {
        gl.endQuery(extension.TIME_ELAPSED_EXT);
        pending.push(activeQuery);
        activeQuery = null;
      }
      if (!key || now < warmUntil) return;
      if (previous) push(frames, now - previous);
      previous = now;
      push(cpu, submission);
      if (!lastReport || now - lastReport >= 750) {
        lastReport = now;
        canvas.dataset.benchmarkSamples = String(frames.length);
        canvas.dataset.benchmarkStatus =
          frames.length >= 30 ? "sampling" : "warming-up";
        canvas.dataset.benchmarkFps = frames.length
          ? (
              (1000 * frames.length) /
              frames.reduce((a, b) => a + b, 0)
            ).toFixed(1)
          : "0";
        canvas.dataset.benchmarkFrameP50 = percentile(frames, 0.5).toFixed(1);
        canvas.dataset.benchmarkFrameP95 = percentile(frames, 0.95).toFixed(1);
        canvas.dataset.benchmarkCpuP95 = percentile(cpu, 0.95).toFixed(1);
        canvas.dataset.benchmarkGpuSamples = String(gpu.length);
        if (gpu.length) {
          canvas.dataset.benchmarkGpuP50 = percentile(gpu, 0.5).toFixed(1);
          canvas.dataset.benchmarkGpuP95 = percentile(gpu, 0.95).toFixed(1);
        }
      }
    },
    pause() {
      reset("", performance.now());
    },
    dispose() {
      if (activeQuery && extension) {
        gl.endQuery(extension.TIME_ELAPSED_EXT);
        gl.deleteQuery(activeQuery);
        activeQuery = null;
      }
      clearQueries();
    },
  };
}

function createArena(
  host: HTMLDivElement,
  pick: PickHandler,
  fail: () => void,
  initialAccent: string,
  inspectionView: StadiumInspectionView | undefined,
  appearance: StadiumAppearance,
  reportArchitecture: (status: StadiumArchitectureStatus) => void,
  reportPlayerAsset: (status: StadiumPlayerAssetStatus) => void,
  reportAcoustics: (perspective: StadiumAcousticPerspective) => void,
  performanceDiagnostics: boolean,
): ArenaHandle {
  const setupStart = performance.now();
  const daylight = appearance === "daylight";
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
    preserveDrawingBuffer: !!inspectionView,
  });
  host.appendChild(renderer.domElement);
  renderer.setClearColor(daylight ? 0xb8d4e8 : 0x32363a, 1);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = daylight ? 1.0 : 0.93;
  renderer.shadowMap.enabled = daylight;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = daylight;
  const canvas = renderer.domElement;
  const monitor = performanceDiagnostics
    ? createStadiumPerformanceMonitor(renderer, canvas)
    : null;
  canvas.style.cssText = "display:block;width:100%;height:100%;outline:none";
  canvas.style.touchAction = inspectionView ? "pan-y" : "none";
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new T.Scene();
  scene.background = new T.Color(daylight ? "#b8d4e8" : "#32363a");
  const camera = new T.PerspectiveCamera(48, 1, 0.15, 3000);
  const geometries = new Set<T.BufferGeometry>();
  const materials = new Set<T.Material>();
  const textures = new Set<T.Texture>();
  const instanceMeshes: T.InstancedMesh[] = [];

  function trackGeometry<TGeometry extends T.BufferGeometry>(
    geometry: TGeometry,
  ): TGeometry {
    geometries.add(geometry);
    return geometry;
  }
  function trackMaterial<TMaterial extends T.Material>(
    material: TMaterial,
  ): TMaterial {
    materials.add(material);
    return material;
  }
  function standard(
    color: T.ColorRepresentation,
    options: Partial<T.MeshStandardMaterialParameters> = {},
  ): T.MeshStandardMaterial {
    return trackMaterial(
      new T.MeshStandardMaterial({
        color,
        roughness: 0.88,
        side: T.DoubleSide,
        ...options,
      }),
    );
  }
  function basic(
    color: T.ColorRepresentation,
    options: Partial<T.MeshBasicMaterialParameters> = {},
  ): T.MeshBasicMaterial {
    return trackMaterial(new T.MeshBasicMaterial({ color, ...options }));
  }
  function mesh(
    geometry: T.BufferGeometry,
    material: T.Material,
    parent: T.Object3D = scene,
  ): T.Mesh {
    trackGeometry(geometry);
    const result = new T.Mesh(geometry, material);
    result.receiveShadow = daylight;
    parent.add(result);
    return result;
  }
  const dummy = new T.Object3D();
  function instances(
    geometry: T.BufferGeometry,
    material: T.Material,
    count: number,
    parent: T.Object3D = scene,
  ): T.InstancedMesh {
    const result = new T.InstancedMesh(
      trackGeometry(geometry),
      material,
      count,
    );
    instanceMeshes.push(result);
    result.receiveShadow = daylight;
    parent.add(result);
    return result;
  }
  function finishInstances(result: T.InstancedMesh): void {
    result.instanceMatrix.needsUpdate = true;
    if (result.instanceColor) result.instanceColor.needsUpdate = true;
    result.computeBoundingSphere();
  }
  // Repeated structural members share one geometry and draw call per material.
  type Member = {
    from: T.Vector3;
    to: T.Vector3;
    width: number;
    depth?: number;
  };
  function members(
    parts: Member[],
    material: T.Material,
    parent: T.Object3D = scene,
    round = false,
  ): void {
    const result = instances(
      round
        ? new T.CylinderGeometry(0.5, 0.5, 1, 6)
        : new T.BoxGeometry(1, 1, 1),
      material,
      parts.length,
      parent,
    );
    const up = new T.Vector3(0, 1, 0);
    for (let i = 0; i < parts.length; i++) {
      const { from, to, width, depth } = parts[i]!;
      const vector = to.clone().sub(from);
      dummy.position.copy(from).lerp(to, 0.5);
      dummy.quaternion.setFromUnitVectors(up, vector.clone().normalize());
      dummy.scale.set(width, vector.length(), depth ?? width);
      dummy.updateMatrix();
      result.setMatrixAt(i, dummy.matrix);
    }
    finishInstances(result);
  }

  const canopyBounce = { value: 0 };
  const bounceInstalled = new WeakSet<T.MeshStandardMaterial>();
  function installCanopyBounce(material: T.MeshStandardMaterial) {
    if (bounceInstalled.has(material) || material.roughness < 0.52) return;
    bounceInstalled.add(material);
    material.onBeforeCompile = (shader) => {
      shader.uniforms.stCanopyBounce = canopyBounce;
      shader.vertexShader =
        "varying vec3 stCanopyWorld;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
stCanopyWorld=(modelMatrix*vec4(transformed,1.0)).xyz;`,
      );
      shader.fragmentShader =
        "uniform float stCanopyBounce; varying vec3 stCanopyWorld;\n" +
        shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
vec2 stRim=abs(stCanopyWorld.xz/vec2(61.0,45.0));
float stRadial=pow(pow(stRim.x,4.2)+pow(stRim.y,4.2),1.0/4.2);
float stAngle=atan(stCanopyWorld.z,stCanopyWorld.x);
float stRimLight=exp(-max(0.0,stRadial-1.0)*3.4);
float stBanks=.73+.27*pow(.5+.5*cos(stAngle*24.0),2.0);
totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.0,.86,.68)*stCanopyBounce*stRimLight*stBanks;`,
      );
    };
    material.customProgramCacheKey = () => "stadium-canopy-bounce-v1";
    material.needsUpdate = true;
  }
  const trackTexture = (texture: T.Texture) => {
    textures.add(texture);
    return texture;
  };
  const environmentTextures = new Map<StadiumEnvironment, T.Texture>();
  const hemisphere = new T.HemisphereLight(
    daylight ? 0xdbeaff : 0xffffff,
    daylight ? 0x6a6b53 : 0x777571,
    daylight ? 1.23 : 1.45,
  );
  scene.add(hemisphere);
  const key = new T.DirectionalLight(
    daylight ? 0xfff1d9 : 0xfff7eb,
    daylight ? 2.85 : 2.55,
  );
  key.position.set(-110, 185, 95);
  if (daylight) {
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = key.shadow.camera.bottom = -156;
    key.shadow.camera.right = key.shadow.camera.top = 156;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 420;
    key.shadow.radius = 2.7;
    key.shadow.normalBias = 0.075;
    key.shadow.bias = -0.00018;
  }
  scene.add(key);
  const fill = new T.DirectionalLight(0xe6eaf2, daylight ? 0.27 : 0.65);
  fill.position.set(135, 100, -95);
  scene.add(fill);
  const floodlights: T.SpotLight[] = [];
  if (daylight) {
    // Four overlapping LED bank groups along the actual model's inner roof
    // rim. Cross-aimed broad beams illuminate players as well as turf without
    // multiplying per-fragment lights for tens of thousands of spectators.
    // Visual reference, not measured lux/photometry of the completed venue.
    for (let i = 0; i < 4; i++) {
      const angle = ((i + 0.5) / 4) * TAU;
      const light = new T.SpotLight("#f7f8ff", 0, 0, 0.82, 0.68, 2);
      const position = roofPoint(angle, 0, -2.65);
      position.x *= 0.985;
      position.z *= 0.985;
      light.position.copy(position);
      light.target.position.set(-position.x * 0.15, 0, -position.z * 0.13);
      scene.add(light, light.target);
      floodlights.push(light);
    }
  }

  // Clay and daylight share the same geometry, seat IDs and camera poses.
  // Daylight adds procedural micro-textures and physically based shading.
  const grain = daylight
    ? trackTexture(createGrainTexture(anisotropy, 4))
    : undefined;
  const concreteMap: Partial<T.MeshStandardMaterialParameters> = grain
    ? {
        map: trackTexture(createFinishTexture("concrete", anisotropy)),
        bumpMap: grain,
        bumpScale: 0.045,
      }
    : {};
  const concrete = standard(daylight ? "#9b9c9b" : "#96978f", concreteMap);
  const aisleMaterial = standard(daylight ? "#b2b3af" : "#bbbcb3", concreteMap);
  const fascia = standard(daylight ? "#d5d7d6" : "#d0cec6", concreteMap);
  const wallMaterial = standard(daylight ? "#888e90" : "#8c8e8b", concreteMap);
  const structureMaterial = standard(
    daylight ? "#c6c8c8" : "#b4b1a7",
    concreteMap,
  );
  const recessMaterial = standard(daylight ? "#242f3c" : "#636a69");
  let exteriorGlass: T.MeshStandardMaterial | null = null;
  const glassMaterial = daylight
    ? standard("#88a0b0", {
        map: trackTexture(createFinishTexture("glass", anisotropy)),
        metalness: 0.42,
        roughness: 0.24,
        envMapIntensity: 1.1,
      })
    : recessMaterial;
  const highlight = standard(initialAccent);
  const membraneMaterial = standard(
    daylight ? "#eeeae0" : "#e1dfd7",
    daylight
      ? {
          map: trackTexture(createFinishTexture("membrane", anisotropy)),
          roughness: 0.79,
          emissive: "#d4dde6",
          emissiveIntensity: 0.12,
        }
      : {},
  );
  const claddingMaterial = standard(daylight ? "#cfd8dd" : "#c3c5c1", {
    roughness: daylight ? 0.46 : 0.88,
    metalness: daylight ? 0.24 : 0,
  });
  const roofSteel = standard(daylight ? "#a6b0b9" : "#8b8f8c", {
    roughness: daylight ? 0.38 : 0.66,
    metalness: daylight ? 0.5 : 0,
  });
  const cableMaterial = standard(daylight ? "#69727b" : "#666e6d", {
    metalness: daylight ? 0.52 : 0,
    roughness: 0.6,
  });
  const groundMaterial = standard(daylight ? "#a7a8a4" : "#414548");
  const apronMaterial = standard(daylight ? "#4b5c36" : "#8b8e87", {
    roughness: 0.96,
  });
  const whiteMaterial = standard(daylight ? "#f5f7f2" : "#e5e4db", {
    roughness: 0.46,
  });
  const railMaterial = daylight
    ? standard("#8e9aa4", { metalness: 0.7, roughness: 0.35 })
    : roofSteel;

  const ground = mesh(new T.PlaneGeometry(5000, 5000), groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -3.0;
  const base = mesh(
    annularGeometry(0, FACADE_DEPTH + 0.3, -2.35),
    structureMaterial,
  );
  base.name = "ground-level terrace";
  if (daylight) {
    const paving = standard("#b1b0a8", concreteMap);
    const kerb = standard("#858e90", concreteMap);
    mesh(annularGeometry(64.5, 75, -2.94), paving);
    mesh(annularGeometry(75, 75.75, -2.9), kerb);
    const joints: number[] = [];
    for (let i = 0; i < 96; i++) {
      const theta = (i / 96) * TAU;
      const a = bowlPoint(theta, 64.5, -2.915);
      const b = bowlPoint(theta, 75, -2.915);
      joints.push(...a.toArray(), ...b.toArray());
    }
    const geo = trackGeometry(new T.BufferGeometry());
    geo.setAttribute("position", new T.Float32BufferAttribute(joints, 3));
    scene.add(
      new T.LineSegments(
        geo,
        trackMaterial(
          new T.LineBasicMaterial({
            color: "#858780",
            transparent: true,
            opacity: 0.34,
          }),
        ),
      ),
    );
  }

  // Outline apron follows the actual bowl rather than spilling through seats.
  const apron = mesh(
    surfaceGeometry((u, v) =>
      bowlPoint(u * TAU, 1.5, -0.035).multiply(new T.Vector3(v, 1, v)),
    ),
    apronMaterial,
  );
  apron.name = "playing apron";

  const pitchTexture = createPitchTexture(anisotropy, daylight);
  textures.add(pitchTexture);
  const pitchMaterial = standard("#ffffff", {
    map: pitchTexture,
    emissiveMap: daylight ? pitchTexture : null,
    emissive: "#ffffff",
    emissiveIntensity: 0,
    ...(daylight
      ? {
          bumpMap: trackTexture(createGrainTexture(anisotropy, 44, true)),
          bumpScale: 0.018,
          roughness: 0.86,
        }
      : {}),
  });
  const pitch = mesh(
    new T.PlaneGeometry(ARCHITECTURE.pitch.length, ARCHITECTURE.pitch.width),
    pitchMaterial,
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 0.02;
  const goalPostGeometry = trackGeometry(
    new T.CylinderGeometry(0.065, 0.065, 2.44, 8),
  );
  const goalBarGeometry = trackGeometry(
    new T.CylinderGeometry(0.065, 0.065, 7.32, 8),
  );
  for (const end of [-1, 1]) {
    for (const z of [-3.66, 3.66]) {
      const post = mesh(goalPostGeometry, whiteMaterial);
      post.position.set(end * 52.5, 1.22, z);
    }
    const bar = mesh(goalBarGeometry, whiteMaterial);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(end * 52.5, 2.44, 0);
  }

  // Proper goal nets, pitch-side media boards and boundary apron are daylight
  // detail layers. Geometry and markings remain dimensionally identical.
  const ledBoardMaterials: T.MeshStandardMaterial[] = [];
  if (daylight) {
    const netVertices: number[] = [];
    const line = (a: readonly number[], b: readonly number[]) =>
      netVertices.push(...a, ...b);
    for (const end of [-1, 1]) {
      const front = end * 52.5,
        back = end * 54.6,
        topBack = end * 54.0;
      for (let i = 0; i <= 38; i++) {
        const z = -3.66 + (i / 38) * 7.32;
        line([front, 2.44, z], [topBack, 2.44, z]);
        line([topBack, 2.44, z], [back, 0.05, z]);
      }
      for (let i = 0; i <= 13; i++) {
        const t = i / 13;
        const x = T.MathUtils.lerp(back, topBack, t);
        line([x, 0.05 + t * 2.39, -3.66], [x, 0.05 + t * 2.39, 3.66]);
      }
      for (const z of [-3.66, 3.66]) {
        for (let i = 0; i <= 10; i++) {
          const t = i / 10;
          line(
            [T.MathUtils.lerp(front, back, t), 0.05, z],
            [T.MathUtils.lerp(front, topBack, t), 2.44, z],
          );
        }
        for (let i = 0; i <= 12; i++) {
          const t = i / 12;
          line(
            [front, t * 2.44, z],
            [T.MathUtils.lerp(back, topBack, t), t * 2.44, z],
          );
        }
      }
    }
    const netGeometry = trackGeometry(new T.BufferGeometry());
    netGeometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(netVertices, 3),
    );
    const netMaterial = trackMaterial(
      new T.LineBasicMaterial({
        color: "#f1f4ec",
        transparent: true,
        opacity: 0.57,
      }),
    );
    scene.add(new T.LineSegments(netGeometry, netMaterial));
    // Pitch-facing panels have readable lettering; the stand-facing rear
    // is a dark solid casing rather than the mirrored texture of a double-sided plane.
    const boardBack = standard("#253a51", {
      side: T.BackSide,
      roughness: 0.77,
    });
    for (const [length, repeats, offset, short] of [
      [114, 18, 38.25, false],
      [76, 12, 56.8, true],
    ] as const) {
      const boardTexture = trackTexture(
        createIdentityTexture("CAMP NOU", "#f4f4f5", "#132e58", repeats),
      );
      const board = standard("#ffffff", {
        map: boardTexture,
        emissiveMap: boardTexture,
        emissive: "#ffffff",
        emissiveIntensity: 0,
        side: T.FrontSide,
        roughness: 0.63,
      });
      ledBoardMaterials.push(board);
      const geometry = new T.PlaneGeometry(length, 0.95);
      for (const direction of [-1, 1])
        for (const material of [board, boardBack]) {
          const panel = mesh(geometry, material);
          panel.position.set(
            short ? direction * offset : 0,
            0.57,
            short ? 0 : direction * offset,
          );
          panel.rotation.y = short
            ? direction > 0
              ? -Math.PI / 2
              : Math.PI / 2
            : direction > 0
              ? Math.PI
              : 0;
        }
    }
  }

  if (daylight) {
    // Two small illustrative technical areas, scaled to the sideline. They
    // add depth without importing branded equipment or official imagery.
    const benchBox = new T.BoxGeometry(1, 1, 1);
    const shelter = standard("#7b9ba9", {
      metalness: 0.12,
      roughness: 0.24,
      transparent: true,
      opacity: 0.43,
      depthWrite: false,
    });
    const bench = standard("#233a57", { roughness: 0.52, metalness: 0.05 });
    for (const x of [-12, 12]) {
      const block = (
        material: T.Material,
        dx: number,
        y: number,
        z: number,
        w: number,
        h: number,
        d: number,
      ) => {
        const m = mesh(benchBox, material);
        m.position.set(x + dx, y, z);
        m.scale.set(w, h, d);
        return m;
      };
      block(fascia, 0, 0.12, 36.1, 13, 0.24, 1.9);
      block(shelter, 0, 1.5, 36.95, 13, 1.6, 0.1);
      block(shelter, 0, 2.32, 36.15, 13, 0.11, 1.9);
      for (const side of [-1, 1])
        block(shelter, side * 6.45, 1.5, 36.2, 0.13, 1.6, 1.7);
      for (let i = 0; i < 12; i++) {
        block(bench, i * 1.01 - 5.55, 0.6, 36.25, 0.84, 0.16, 0.6);
        block(bench, i * 1.01 - 5.55, 0.94, 36.59, 0.84, 0.53, 0.12);
      }
    }
  }

  // Three seating bowls. Separate aisle half-steps, front walls and rear
  // concrete volumes replace the former single uninterrupted sloping skin.
  const deckMeshes: T.Mesh[] = [];
  const deckInfo = new Map<T.Mesh, { ring: number; section: number }>();
  for (const tier of TIER_LIST) {
    const front = tier.depth - tier.depthStep / 2;
    const back = tierBack(tier);
    mesh(
      createBandGeometry(
        front,
        tier.height - (tier.ring === 1 ? 1.15 : 1.3),
        tier.height,
        192,
      ),
      fascia,
    );
    mesh(
      createBandGeometry(back.depth, tier.height - 1.6, back.height, 192),
      wallMaterial,
    );
    mesh(annularGeometry(back.depth, back.depth + 0.65, back.height), fascia);
    // Continuous shallow structural underside separates the stacked tiers.
    mesh(
      surfaceGeometry((u, v) =>
        bowlPoint(
          u * TAU,
          T.MathUtils.lerp(front, back.depth, v),
          T.MathUtils.lerp(tier.height - 1.2, back.height - 1.2, v),
        ),
      ),
      structureMaterial,
    );
    const aisleParts: T.BufferGeometry[] = [];
    for (let section = 0; section < SECTORS; section++) {
      const deck = mesh(createDeckGeometry(tier.ring, section), concrete);
      deckInfo.set(deck, { ring: tier.ring, section });
      deckMeshes.push(deck);
      aisleParts.push(createDeckGeometry(tier.ring, section, true));
      if (aisleParts.length === 4 || section === SECTORS - 1) {
        mesh(mergeAisleGeometry(aisleParts), aisleMaterial);
        aisleParts.length = 0;
      }
    }
  }

  // Illustrative vomitory recesses within every third radial aisle.
  // Positions are deliberately schematic; the actual seat/portal survey
  // is not public. Open treads and a recessed dark back distinguish the
  // access passage from the adjacent seats.
  const portalBack = new T.PlaneGeometry(1, 1);
  const portalFrame = new T.BoxGeometry(1, 1, 1);
  for (const tier of TIER_LIST) {
    // One instanced back/frame batch per tier, instead of 64 separate meshes.
    const portalCount = SECTORS / 3;
    const backs = instances(portalBack, recessMaterial, portalCount);
    const frames = instances(portalFrame, fascia, portalCount * 3);
    const [start, end] = portalRows(tier);
    const depth = tier.depth + (end - 1) * tier.depthStep + tier.depthStep / 2;
    const y = tier.height + (start - 1) * tier.rowRise - 0.18;
    for (let boundary = 0; boundary < SECTORS; boundary += 3) {
      const theta = (boundary / SECTORS) * TAU;
      const center = bowlPoint(theta, depth, y);
      const normal = outwardNormal(theta, depth);
      const tangent = new T.Vector3(-normal.z, 0, normal.x);
      const halfAngle = (aisleFraction(tier.cols) / SECTORS) * TAU;
      const width = bowlPoint(theta - halfAngle, depth, y).distanceTo(
        bowlPoint(theta + halfAngle, depth, y),
      );
      const height = 2.25;
      const angle = Math.atan2(normal.x, normal.z);
      const index = boundary / 3;
      dummy.position.copy(center).addScaledVector(normal, 0.42);
      dummy.position.y += height / 2;
      dummy.rotation.set(0, angle, 0);
      dummy.scale.set(width, height, 1);
      dummy.updateMatrix();
      backs.setMatrixAt(index, dummy.matrix);
      for (const side of [-1, 1]) {
        dummy.position
          .copy(center)
          .addScaledVector(tangent, side * (width / 2 - 0.1));
        dummy.position.y += height / 2;
        dummy.scale.set(0.2, height, 1.25);
        dummy.updateMatrix();
        frames.setMatrixAt(index * 3 + (side === -1 ? 0 : 1), dummy.matrix);
      }
      dummy.position.copy(center);
      dummy.position.y += height;
      dummy.scale.set(width, 0.22, 1.25);
      dummy.updateMatrix();
      frames.setMatrixAt(index * 3 + 2, dummy.matrix);
    }
    finishInstances(backs);
    finishInstances(frames);
  }

  // Two hospitality levels below the cantilevered upper tier. Glazing is
  // represented as recessed matte planes, not branded or reflective imagery.
  const hospitalityFront = UPPER_TIER.depth - 1.5;
  const hospitalityLevels = [
    { floor: 23.0, ceiling: 26.9, front: hospitalityFront + 0.6 },
    { floor: 27.2, ceiling: 31.0, front: hospitalityFront },
  ];
  const hospitalityMullions: Member[] = [];
  for (const level of hospitalityLevels) {
    mesh(annularGeometry(level.front - 0.9, 46, level.floor), fascia);
    mesh(annularGeometry(level.front - 0.9, 46, level.ceiling), fascia);
    mesh(
      createBandGeometry(
        level.front + 0.55,
        level.floor + 0.55,
        level.ceiling - 0.2,
        288,
        144,
      ),
      glassMaterial,
    );
    mesh(
      createBandGeometry(
        level.front - 0.9,
        level.floor,
        level.floor + 0.55,
        192,
      ),
      fascia,
    );
    for (let i = 0; i < 144; i++) {
      const theta = (TAU * i) / 144;
      hospitalityMullions.push({
        from: bowlPoint(theta, level.front + 0.41, level.floor + 0.48),
        to: bowlPoint(theta, level.front + 0.41, level.ceiling),
        width: 0.25,
        depth: 0.4,
      });
    }
  }
  members(hospitalityMullions, structureMaterial);

  if (daylight) {
    const rails: Member[] = [];
    // Front edges of elevated terraces: slender horizontal protection rail
    // with posts at section boundaries, keeping the pitch visible.
    for (const tier of [MIDDLE_TIER, UPPER_TIER]) {
      const depth = tier.depth - tier.depthStep / 2 - 0.1;
      for (let i = 0; i < 192; i++) {
        const a = (i / 192) * TAU,
          b = ((i + 1) / 192) * TAU;
        rails.push({
          from: bowlPoint(a, depth, tier.height + 0.85),
          to: bowlPoint(b, depth, tier.height + 0.85),
          width: 0.045,
        });
        if (i % 4 === 0)
          rails.push({
            from: bowlPoint(a, depth, tier.height),
            to: bowlPoint(a, depth, tier.height + 0.85),
            width: 0.055,
          });
      }
    }
    // Aisle handrails follow the rake and leave portal openings intact.
    for (const tier of TIER_LIST)
      for (let section = 0; section < SECTORS; section++) {
        const theta =
          ((section + aisleFraction(tier.cols) * 0.63) / SECTORS) * TAU;
        const [portalStart, portalEnd] = portalRows(tier);
        for (let row = 1; row < tier.rows; row++) {
          if (
            isPortalBoundary(section) &&
            row >= portalStart - 1 &&
            row <= portalEnd
          )
            continue;
          const d = tier.depth + (row - 1) * tier.depthStep;
          const y = tier.height + (row - 1) * tier.rowRise;
          if (row % 3 === 1)
            rails.push({
              from: bowlPoint(theta, d, y),
              to: bowlPoint(theta, d, y + 0.88),
              width: 0.04,
            });
          rails.push({
            from: bowlPoint(theta, d, y + 0.88),
            to: bowlPoint(theta, d + tier.depthStep, y + tier.rowRise + 0.88),
            width: 0.037,
          });
        }
      }
    members(rails, railMaterial, scene, true);
  }

  // Seat and section pick IDs are preserved from the original demo model.
  // Clay retains simple geometry; daylight uses the same positions and
  // material-independent selection IDs with moulded seat shapes.
  const totalSeats =
    SECTORS * TIER_LIST.reduce((sum, tier) => sum + tier.rows * tier.cols, 0);
  const seatGeometry = daylight
    ? createSeatShellGeometry()
    : mergeBoxParts([
        { w: SEAT_WIDTH, h: 0.17, d: 0.43, x: 0, y: 0.16, z: 0 },
        { w: SEAT_WIDTH, h: 0.59, d: 0.11, x: 0, y: 0.45, z: 0.19 },
      ]);
  trackGeometry(seatGeometry);
  const distantSeatGeometry = daylight
    ? trackGeometry(
        mergeBoxParts([
          { w: SEAT_WIDTH, h: 0.075, d: 0.41, x: 0, y: 0.39, z: -0.04 },
          { w: SEAT_WIDTH, h: 0.48, d: 0.065, x: 0, y: 0.6, z: 0.19 },
        ]),
      )
    : seatGeometry;
  // Partition the seat IDs by tier/section: Three can frustum-cull entire
  // blocks and only the local blocks need the detailed seat shell.
  const compactSeatGeometry = daylight
    ? trackGeometry(createCompactSeatGeometry())
    : distantSeatGeometry;
  const seatMaterial = standard(
    daylight ? "#ffffff" : "#c3c1b9",
    daylight ? { roughness: 0.5, metalness: 0.02, side: T.FrontSide } : {},
  );
  const seatChunks: {
    mesh: T.InstancedMesh;
    ring: number;
    section: number;
    offset: number;
  }[] = [];
  const chunkBySeat = new Uint8Array(totalSeats);
  const maxLocalSeats = UPPER_TIER.rows * UPPER_TIER.cols * 3;
  const seatSupports = daylight
    ? instances(
        mergeBoxParts([{ w: 0.115, h: 0.35, d: 0.19, x: 0, y: 0.19, z: 0.07 }]),
        standard("#343b43", { roughness: 0.58, metalness: 0.28 }),
        maxLocalSeats,
      )
    : null;
  if (seatSupports) {
    seatSupports.visible = false;
    seatSupports.count = 0;
    seatSupports.frustumCulled = false;
    seatSupports.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  function getSeatMatrix(id: number, matrix: T.Matrix4): void {
    const chunk = seatChunks[chunkBySeat[id]!]!;
    chunk.mesh.getMatrixAt(id - chunk.offset, matrix);
  }
  const mask = daylight ? seatMosaicMask() : null;
  const seatColor = new T.Color();
  const palettes = [
    ["#ae1938", "#a61936", "#264b85", "#204478"],
    ["#a61939", "#143e7b", "#b41e3a", "#164684"],
    ["#173e77", "#ac1c36", "#123568", "#b01d39"],
  ];
  let instance = 0;
  for (const tier of TIER_LIST) {
    for (let section = 0; section < SECTORS; section++) {
      const offset = instance;
      const chunkIndex = seatChunks.length;
      const seats = instances(
        distantSeatGeometry,
        seatMaterial,
        tier.rows * tier.cols,
      );
      seatChunks.push({ mesh: seats, ring: tier.ring, section, offset });
      for (let row = 1; row <= tier.rows; row++) {
        const depth = tier.depth + (row - 1) * tier.depthStep;
        for (let seat = 1; seat <= tier.cols; seat++) {
          const pos = seatPoint(tier.ring, section, row, seat);
          const theta = seatTheta(section, seat, tier.cols);
          const normal = outwardNormal(theta, depth);
          const neighbor = seatPoint(
            tier.ring,
            section,
            row,
            seat < tier.cols ? seat + 1 : seat - 1,
          );
          const spacing = pos.distanceTo(neighbor);
          dummy.position.copy(pos);
          dummy.position.y += 0.025;
          dummy.rotation.set(0, Math.atan2(normal.x, normal.z), 0);
          dummy.scale.set(Math.min(1, (spacing * 0.91) / SEAT_WIDTH), 1, 1);
          dummy.updateMatrix();
          seats.setMatrixAt(instance - offset, dummy.matrix);
          chunkBySeat[instance] = chunkIndex;
          if (daylight && mask) {
            const local =
              STAND_SECTIONS[standIndexForSection(section)]?.indexOf(section) ??
              0;
            const stand = standIndexForSection(section);
            // Predominantly garnet lower tier and vertical broad blaugrana
            // bands higher up; slight per-seat shade variation avoids a flat fill.
            const pattern =
              Math.floor(
                (section + (seat - 1) / tier.cols) /
                  (tier.ring === 1 ? 3.3 : 2.15),
              ) % 4;
            let color = palettes[tier.ring - 1]![pattern]!;
            if (tier.ring === 3 && stand === 0) {
              const x = local * tier.cols + seat - 1;
              const y = tier.rows - row;
              if (mask[(y * 12 * tier.cols + x) * 4 + 3]! > 125)
                color = "#e8bc39";
            }
            seatColor.set(color);
            const hash = (section * 713 + row * 37 + seat * 991) % 17;
            seatColor.multiplyScalar(0.87 + hash / 90);
            seats.setColorAt(instance - offset, seatColor);
          }
          instance++;
        }
      }
      finishInstances(seats);
      if (seats.boundingSphere) seats.boundingSphere.radius += 0.25;
    }
  }
  const pickableSeats = seatChunks.map((chunk) => chunk.mesh);
  const seatChunkInfo = new Map(seatChunks.map((chunk) => [chunk.mesh, chunk]));
  const supportMatrix = new T.Matrix4();
  let detailKey = "";
  function updateSeatDetail(
    seat: StadiumSeat,
    detailed: boolean,
    occupied: boolean,
    quality: QualityProfile,
  ): void {
    const key =
      detailed && !occupied && daylight
        ? `${seat.ring}:${seat.section}:${quality.name}`
        : `distant:${quality.name}`;
    if (detailKey === key) return;
    detailKey = key;
    let supportCount = 0;
    let detailedChunks = 0;
    for (const chunk of seatChunks) {
      const near =
        !key.startsWith("distant:") &&
        chunk.ring === seat.ring &&
        sectionDistance(chunk.section, seat.section) <=
          quality.detailSectionRadius;
      chunk.mesh.geometry = near
        ? seatGeometry
        : quality.name === "performance"
          ? compactSeatGeometry
          : distantSeatGeometry;
      if (!near) continue;
      detailedChunks++;
      if (seatSupports)
        for (let i = 0; i < chunk.mesh.count; i++) {
          chunk.mesh.getMatrixAt(i, supportMatrix);
          seatSupports.setMatrixAt(supportCount++, supportMatrix);
        }
    }
    if (seatSupports) {
      seatSupports.count = supportCount;
      seatSupports.visible = supportCount > 0;
      seatSupports.instanceMatrix.needsUpdate = true;
    }
    canvas.dataset.seatLod =
      quality.name === "performance" ? "compact-shell" : "box-shell";
    canvas.dataset.detailedSeatChunks = String(detailedChunks);
    canvas.dataset.detailedSeats = String(supportCount);
  }

  // Open perimeter terraces: separated slabs and columns expose circulation
  // floors rather than forming the old full-height cylindrical facade.
  const terraces = [
    { y: 8.5, inner: 21, outer: 62.5 },
    { y: 22.1, inner: 40, outer: 63.5 },
    { y: 39.2, inner: 50.5, outer: 64 },
    { y: 54.0, inner: 63.2, outer: 64.0 },
  ];
  const terraceMembers: Member[] = [];
  for (const level of terraces) {
    mesh(annularGeometry(level.inner, level.outer, level.y), fascia);
    mesh(
      annularGeometry(level.inner, level.outer, level.y - 0.85),
      structureMaterial,
    );
    mesh(createBandGeometry(level.outer, level.y - 0.85, level.y, 192), fascia);
    mesh(
      createBandGeometry(level.outer - 0.45, level.y, level.y + 0.93, 192),
      fascia,
    );
  }
  for (let i = 0; i < 96; i++) {
    const theta = (i / 96) * TAU;
    let from = bowlPoint(theta, 60.7, -2.3);
    for (const level of terraces) {
      const to = bowlPoint(theta, level.outer - 1.75, level.y - 0.85);
      terraceMembers.push({
        from,
        to,
        width: i % 2 === 0 ? 1.18 : 0.64,
        depth: 1.5,
      });
      from = bowlPoint(theta, level.outer - 1.75, level.y);
    }
  }
  // Raker beams follow the rear of each grandstand and connect to the
  // concourse, giving the model visible structural depth in exterior views.
  for (let i = 0; i < 48; i++) {
    const theta = (i / 48) * TAU;
    for (const tier of TIER_LIST) {
      const back = tierBack(tier);
      const start = bowlPoint(theta, tier.depth - 0.25, tier.height - 1.3);
      const end = bowlPoint(theta, back.depth, back.height - 1.25);
      terraceMembers.push({ from: start, to: end, width: 1.25, depth: 1.55 });
    }
  }
  members(terraceMembers, structureMaterial);
  const facadeFallback = new T.Group();
  scene.add(facadeFallback);
  if (daylight) {
    // The glazed envelope is recessed from the outer columns so the open
    // terrace slabs remain readable rather than becoming a solid cylinder.
    exteriorGlass = standard("#69849a", {
      map: glassMaterial.map,
      emissiveMap: trackTexture(createFacadeGlowTexture()),
      emissive: "#ffffff",
      emissiveIntensity: 0,
      roughness: 0.28,
      metalness: 0.38,
    });
    const frameMembers: Member[] = [];
    for (const band of EXTERIOR_GLASS_BANDS) {
      mesh(
        createBandGeometry(band.depth, band.bottom, band.top, 288, 144),
        exteriorGlass,
        facadeFallback,
      );
      const mid = (band.bottom + band.top) * 0.5;
      mesh(
        createBandGeometry(band.depth + 0.12, mid - 0.13, mid + 0.13, 192),
        roofSteel,
        facadeFallback,
      );
      for (let i = 0; i < 144; i++) {
        const a = (i / 144) * TAU;
        frameMembers.push({
          from: bowlPoint(a, band.depth + 0.17, band.bottom),
          to: bowlPoint(a, band.depth + 0.17, band.top),
          width: 0.12,
          depth: 0.16,
        });
      }
    }
    for (const level of terraces) {
      for (let i = 0; i < 192; i++) {
        const a = (i / 192) * TAU,
          b = ((i + 1) / 192) * TAU;
        frameMembers.push({
          from: bowlPoint(a, level.outer - 0.25, level.y + 1.12),
          to: bowlPoint(b, level.outer - 0.25, level.y + 1.12),
          width: 0.09,
        });
        if (i % 2 === 0)
          frameMembers.push({
            from: bowlPoint(a, level.outer - 0.25, level.y + 0.86),
            to: bowlPoint(a, level.outer - 0.25, level.y + 1.12),
            width: 0.075,
          });
      }
    }
    members(frameMembers, railMaterial, facadeFallback);
  }

  // Cable-supported roof: independent oval tension and compression rings,
  // paired radial cable runs, lower stabilising cables, and cladding zones.
  const roofGroup = new T.Group();
  scene.add(roofGroup);
  const canopyFallback = new T.Group();
  roofGroup.add(canopyFallback);
  const config = ARCHITECTURE.roof;
  const membrane = mesh(
    roofSurface(0, config.membraneEnd),
    membraneMaterial,
    canopyFallback,
  );
  const cladding = mesh(
    roofSurface(config.membraneEnd, 1),
    claddingMaterial,
    canopyFallback,
  );
  membrane.castShadow = daylight;
  cladding.castShadow = daylight;
  const undersideMap = daylight
    ? trackTexture(createCanopyUndersideTexture())
    : null;
  const undersideMaterial = daylight
    ? standard("#ffffff", {
        map: undersideMap,
        emissiveMap: undersideMap,
        emissive: "#fff1da",
        emissiveIntensity: 0.09,
        roughness: 0.93,
      })
    : null;
  if (undersideMaterial) {
    mesh(roofSurface(0, 1, -0.065), undersideMaterial, canopyFallback);
    installCanopyBounce(undersideMaterial);
    installCanopyBounce(membraneMaterial);
  }
  // Upper-side lighting skin, hidden from the seated underside. Preserves
  // the calibrated base roof mesh and the solar field in daytime.
  const canopyLight = daylight
    ? mesh(
        roofSurface(0, 1, 0.32),
        basic("#ffffff", {
          map: trackTexture(createCanopyLightTexture()),
          side: T.DoubleSide,
          transparent: true,
          opacity: 0.73,
          depthWrite: false,
          toneMapped: false,
        }),
        roofGroup,
      )
    : null;
  if (canopyLight) canopyLight.visible = false;
  // Real solar-array concept interpreted into low-poly module groups rather
  // than a photographed or copied architectural texture.
  if (daylight) {
    mesh(
      createSolarGeometry(),
      standard("#ffffff", {
        map: trackTexture(createSolarTexture()),
        roughness: 0.37,
        metalness: 0.4,
      }),
      canopyFallback,
    );
  }
  // Rim returns and horizontal caps give both rings real visible thickness.
  for (const [t, width, h] of [
    [0, 0.018, 1.55],
    [config.compressionT, 0.025, 2.25],
  ] as const) {
    const a = t === 0 ? 0 : t - width / 2;
    const b = t === 0 ? width : t + width / 2;
    mesh(roofSurface(a, b, -h / 2), roofSteel, roofGroup);
    mesh(roofSurface(a, b, h / 2), roofSteel, roofGroup);
    mesh(roofRing(a, h), roofSteel, roofGroup);
    mesh(roofRing(b, h), roofSteel, roofGroup);
  }
  mesh(roofRing(1, 0.55, -0.2), roofSteel, roofGroup);
  const eaveRafters: Member[] = [];
  const lampHaloGroup = new T.Group();
  roofGroup.add(lampHaloGroup);
  lampHaloGroup.visible = false;
  const fixtureGlow = daylight
    ? standard("#dde2e8", {
        emissive: "#e8f1ff",
        emissiveIntensity: 0,
        roughness: 0.32,
      })
    : null;
  if (fixtureGlow) {
    // Groups of four visible LED heads, placed below and inboard of the
    // tension ring/scoreboard so the emitters are visible from seated views.
    const bankCount = 24;
    const headsPerBank = 4;
    const modules = instances(
      new T.BoxGeometry(0.79, 0.22, 0.52),
      fixtureGlow,
      bankCount * headsPerBank,
      roofGroup,
    );
    const casing = instances(
      new T.BoxGeometry(0.87, 0.38, 0.65),
      roofSteel,
      bankCount * headsPerBank,
      roofGroup,
    );
    const lampPositions: number[] = [];
    const bankPositions: number[] = [];
    const lampMounts: Member[] = [];
    for (let bank = 0; bank < bankCount; bank++) {
      const theta = ((bank + 0.5) / bankCount) * TAU;
      const center = roofPoint(theta, 0, -2.6);
      const inward = new T.Vector3(-center.x, 0, -center.z).normalize();
      const tangent = new T.Vector3(-inward.z, 0, inward.x);
      center.addScaledVector(inward, 0.73);
      const rail = center.clone();
      rail.y += 0.34;
      lampMounts.push({
        from: rail.clone().addScaledVector(tangent, -1.95),
        to: rail.clone().addScaledVector(tangent, 1.95),
        width: 0.18,
        depth: 0.24,
      });
      for (const side of [-1, 1]) {
        const base = rail.clone().addScaledVector(tangent, side * 1.42);
        const anchor = base.clone().addScaledVector(inward, -0.86);
        anchor.y += 1.65;
        lampMounts.push({ from: base, to: anchor, width: 0.155 });
      }
      bankPositions.push(
        ...center.clone().addScaledVector(inward, 0.27).toArray(),
      );
      for (let head = 0; head < headsPerBank; head++) {
        const i = bank * headsPerBank + head;
        const p = center.clone().addScaledVector(tangent, (head - 1.5) * 0.95);
        dummy.position.copy(p);
        // The emitting face points down and slightly towards the field.
        dummy.quaternion.setFromUnitVectors(
          new T.Vector3(0, -1, 0),
          new T.Vector3(inward.x * 0.53, -0.85, inward.z * 0.53).normalize(),
        );
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        casing.setMatrixAt(i, dummy.matrix);
        dummy.position.addScaledVector(inward, 0.14);
        dummy.position.y -= 0.23;
        dummy.updateMatrix();
        modules.setMatrixAt(i, dummy.matrix);
        lampPositions.push(
          dummy.position.x + inward.x * 0.12,
          dummy.position.y - 0.14,
          dummy.position.z + inward.z * 0.12,
        );
      }
    }
    finishInstances(casing);
    finishInstances(modules);
    members(lampMounts, roofSteel, roofGroup);
    const haloTexture = trackTexture(createLampHaloTexture());
    for (const [positions, size, opacity] of [
      [lampPositions, 3.1, 0.68],
      [bankPositions, 8.5, 0.18],
    ] as const) {
      const haloGeometry = trackGeometry(new T.BufferGeometry());
      haloGeometry.setAttribute(
        "position",
        new T.Float32BufferAttribute(positions, 3),
      );
      lampHaloGroup.add(
        new T.Points(
          haloGeometry,
          trackMaterial(
            new T.PointsMaterial({
              map: haloTexture,
              color: "#f4f8ff",
              size,
              sizeAttenuation: true,
              transparent: true,
              opacity,
              depthTest: true,
              depthWrite: false,
              blending: T.AdditiveBlending,
              toneMapped: false,
            }),
          ),
        ),
      );
    }
  }
  // Deeper open lattice at the tensile opening: paired structural chords,
  // diagonal webs and radial brackets rather than a flat text-bearing rim.
  const rimMembers: Member[] = [];
  const trussSegments = 92;
  for (let i = 0; i < trussSegments; i++) {
    const a = (i / trussSegments) * TAU,
      b = ((i + 1) / trussSegments) * TAU;
    for (const y of [-1.4, 0.3, 1.85]) {
      rimMembers.push({
        from: roofPoint(a, 0.006, y),
        to: roofPoint(b, 0.006, y),
        width: 0.38,
        depth: 0.38,
      });
      rimMembers.push({
        from: roofPoint(a, 0.035, y),
        to: roofPoint(b, 0.035, y),
        width: 0.24,
      });
    }
    rimMembers.push(
      {
        from: roofPoint(a, 0.006, -1.4),
        to: roofPoint(b, 0.006, 1.85),
        width: 0.17,
      },
      {
        from: roofPoint(a, 0.006, 1.85),
        to: roofPoint(a, 0.035, 1.85),
        width: 0.23,
      },
      {
        from: roofPoint(a, 0.006, -1.4),
        to: roofPoint(a, 0.035, -1.4),
        width: 0.22,
      },
      {
        from: roofPoint(a, 0.006, 1.85),
        to: roofPoint(a, 0.035, -1.4),
        width: 0.15,
      },
    );
  }
  members(rimMembers, roofSteel, roofGroup);
  // Updated public renders depict three suspended scoreboards rather than
  // the earlier full 360-degree marker. Original screen art, no broadcast.
  const scoreboardSupports: Member[] = [];
  const screenTexture = daylight
    ? trackTexture(createStadiumVideoTexture())
    : null;
  const screenMaterial = daylight
    ? standard("#ffffff", {
        map: screenTexture,
        emissiveMap: screenTexture,
        emissive: "#ffffff",
        emissiveIntensity: 0.3,
        roughness: 0.66,
        side: T.DoubleSide,
      })
    : recessMaterial;
  if (daylight) ledBoardMaterials.push(screenMaterial);
  for (const theta of [Math.PI / 6, (Math.PI * 5) / 6, Math.PI * 1.5]) {
    const center = roofPoint(theta, 0, -2.9);
    const inward = new T.Vector3(-center.x, 0, -center.z).normalize();
    const tangent = new T.Vector3(-inward.z, 0, inward.x);
    // Wide, individually suspended screens sit below the ring.
    const frame = mesh(
      new T.BoxGeometry(23.5, 7.1, 0.58),
      recessMaterial,
      roofGroup,
    );
    frame.position.copy(center).addScaledVector(inward, 0.35);
    frame.position.y -= 1.75;
    frame.rotation.y = Math.atan2(inward.x, inward.z);
    const display = mesh(
      new T.PlaneGeometry(22.8, 6.45),
      screenMaterial,
      roofGroup,
    );
    display.position.copy(frame.position).addScaledVector(inward, 0.315);
    display.rotation.copy(frame.rotation);
    const reverse = mesh(
      new T.PlaneGeometry(22.8, 6.45),
      screenMaterial,
      roofGroup,
    );
    reverse.position.copy(frame.position).addScaledVector(inward, -0.315);
    reverse.rotation.set(0, frame.rotation.y + Math.PI, 0);
    for (const side of [-1, 1]) {
      const top = frame.position.clone().addScaledVector(tangent, side * 9.1);
      top.y += 3.6;
      const anchor = top.clone().addScaledVector(inward, -0.9);
      anchor.y += 4.6;
      scoreboardSupports.push({ from: top, to: anchor, width: 0.14 });
    }
  }
  members(scoreboardSupports, roofSteel, roofGroup, true);
  const supports: Member[] = [];
  const radialCables: Member[] = [];
  const seams: Member[] = [];
  const crossCables: Member[] = [];
  const subdivisions = 12;
  for (let i = 0; i < config.supportCount; i++) {
    const theta = (i / config.supportCount) * TAU;
    supports.push({
      from: bowlRayPoint(theta, 62.7, 53.0),
      to: roofPoint(theta, config.compressionT, -0.7),
      width: 1.18,
      depth: 1.55,
    });
    eaveRafters.push({
      from: roofPoint(theta, config.compressionT, -0.65),
      to: roofPoint(theta, 1, -0.27),
      width: 0.36,
      depth: 0.62,
    });
    for (let pair = 0; pair < 2; pair++) {
      const angle = theta + ((pair - 0.5) * TAU) / config.supportCount / 2;
      for (let j = 0; j < subdivisions; j++) {
        const t0 = j / subdivisions;
        const t1 = (j + 1) / subdivisions;
        const lower = (t: number) =>
          -0.42 - config.cableSag * Math.sin(t * Math.PI);
        radialCables.push({
          from: roofPoint(angle, t0 * config.compressionT, lower(t0)),
          to: roofPoint(angle, t1 * config.compressionT, lower(t1)),
          width: 0.18,
        });
        seams.push({
          from: roofPoint(angle, t0, 0.11),
          to: roofPoint(angle, t1, 0.11),
          width: 0.24,
        });
      }
      for (const t of [0.25, 0.5, 0.75]) {
        radialCables.push({
          from: roofPoint(angle, t * config.compressionT, -0.08),
          to: roofPoint(
            angle,
            t * config.compressionT,
            -0.42 - config.cableSag * Math.sin(t * Math.PI),
          ),
          width: 0.085,
        });
      }
    }
  }
  // Circumferential purlins divide the membrane/cladding into readable bays.
  for (const t of [0.18, 0.35, config.membraneEnd, 0.65, 0.82]) {
    for (let i = 0; i < 184; i++) {
      const a = (i / 184) * TAU;
      const b = ((i + 1) / 184) * TAU;
      crossCables.push({
        from: roofPoint(a, t, 0.12),
        to: roofPoint(b, t, 0.12),
        width: 0.15,
      });
      crossCables.push({
        from: roofPoint(a, t, -0.24),
        to: roofPoint(b, t, -0.24),
        width: 0.12,
      });
    }
  }
  members(supports, roofSteel, roofGroup);
  members(eaveRafters, roofSteel, roofGroup);
  members(radialCables, cableMaterial, roofGroup, true);
  members(seams, roofSteel, roofGroup, true);
  members(crossCables, roofSteel, roofGroup, true);

  if (daylight) {
    // Cast static shadow from heavyweight architectural surfaces only. Do
    // not include seats/handrails in the shadow map for the interactive demo.
    for (const deck of deckMeshes) deck.castShadow = true;
    base.castShadow = true;
  }
  const concourseGlow = new T.Group();
  scene.add(concourseGlow);
  concourseGlow.visible = false;
  if (daylight) {
    const warmLine = basic("#fff0d8", {
      transparent: true,
      opacity: 0.87,
      toneMapped: false,
    });
    const outerLine = basic("#ded5be", {
      transparent: true,
      opacity: 0.43,
      toneMapped: false,
    });
    for (const level of [MIDDLE_TIER, UPPER_TIER]) {
      mesh(
        createBandGeometry(
          level.depth - level.depthStep * 0.5 - 0.05,
          level.height - 0.41,
          level.height - 0.29,
          192,
        ),
        warmLine,
        concourseGlow,
      );
    }
    const facadeLightColors = ["#b83b67", "#3154b4", "#b83b67", "#465ec9"];
    for (const [index, level] of [8.5, 22.1, 39.2, 54.0].entries()) {
      const fasciaGlow = basic(facadeLightColors[index]!, {
        transparent: true,
        opacity: 0.66,
        toneMapped: false,
      });
      mesh(
        createBandGeometry(
          FACADE_DEPTH + 0.08,
          level - 0.79,
          level - 0.19,
          192,
        ),
        fasciaGlow,
        concourseGlow,
      );
      mesh(
        createBandGeometry(
          FACADE_DEPTH + 0.03,
          level - 0.28,
          level - 0.19,
          192,
        ),
        outerLine,
        concourseGlow,
      );
    }
  }
  const markerGroup = new T.Group();
  scene.add(markerGroup);
  const markerMaterial = basic(initialAccent, { toneMapped: false });
  const markerCore = new T.Mesh(
    trackGeometry(new T.OctahedronGeometry(0.48, 0)),
    markerMaterial,
  );
  markerCore.position.y = 0.9;
  markerGroup.add(markerCore);
  const markerRing = new T.Mesh(
    trackGeometry(new T.TorusGeometry(0.78, 0.065, 8, 32)),
    markerMaterial,
  );
  markerRing.rotation.x = Math.PI / 2;
  markerGroup.add(markerRing);
  const markerBeam = new T.Mesh(
    trackGeometry(new T.CylinderGeometry(0.04, 0.075, 2.1, 8)),
    markerMaterial,
  );
  markerBeam.position.y = 1.45;
  markerGroup.add(markerBeam);
  markerGroup.visible = false;
  const selectedChair = new T.Mesh(distantSeatGeometry, markerMaterial);
  selectedChair.matrixAutoUpdate = false;
  selectedChair.visible = false;
  scene.add(selectedChair);

  // Occupancy is independent of selection and generated only when needed.
  // Shuffled instancing makes density changes cheap; the occupied positions
  // always come from the exact same seat transforms used for ray picking.
  let crowd: {
    chunks: {
      bodies: T.InstancedMesh;
      heads: T.InstancedMesh;
      ranks: number[];
    }[];
    bodyHigh: T.BufferGeometry;
    bodyLow: T.BufferGeometry;
    localByRank: Uint32Array;
    order: Uint32Array;
    slots: Uint32Array;
    reserved: number;
  } | null = null;
  let nearCrowd: {
    bodies: T.InstancedMesh;
    heads: T.InstancedMesh;
    hair: T.InstancedMesh;
    legs: T.InstancedMesh;
    shoes: T.InstancedMesh;
    faces: T.InstancedMesh;
    sleeves: T.InstancedMesh;
    skinArms: T.InstancedMesh;
    hands: T.InstancedMesh;
    scarves: T.InstancedMesh;
  } | null = null;
  const nearSlots: number[] = [];
  const nearGestures = new Set<number>();
  let crowdKey = "";
  const NEAR_CAPACITY = 900;
  const hairColors = [
    "#2b2320",
    "#392a23",
    "#15191d",
    "#674735",
    "#a58460",
    "#6c6560",
    "#312624",
  ];
  const crowdChunkBySeat = Uint8Array.from(chunkBySeat, (index) => index >>> 1);
  const crowdSourceMatrix = new T.Matrix4();
  const crowdLocalMatrix = new T.Matrix4();
  const crowdMatrix = new T.Matrix4();
  const crowdDummy = new T.Object3D();
  const shirts = [
    "#162e60",
    "#9f233c",
    "#233e72",
    "#c82d49",
    "#701e3c",
    "#274e84",
    "#192f5a",
    "#b52c4d",
    "#e5ded0",
    "#333740",
    "#566272",
    "#d8b241",
    "#a6abba",
  ];
  const skin = [
    "#d7a984",
    "#a97458",
    "#744f3e",
    "#e5bd9c",
    "#905a41",
    "#c18c68",
  ];
  // Lightweight seat-anchored, double-sided cloth. Two shared meshes
  // animate only their small grids; poles remain attached to seat positions.
  const flagCapacity = 132;
  const supporterFlags = daylight
    ? [0, 1].map((kind) => {
        const grid = new T.PlaneGeometry(1.48, 0.94, 10, 6).translate(
          0.74,
          1.85,
          0,
        );
        const flagTexture = trackTexture(createSupporterFlagTexture(kind));
        const flag = instances(
          grid,
          standard("#ffffff", {
            map: flagTexture,
            emissiveMap: flagTexture,
            roughness: 0.92,
            side: T.DoubleSide,
            emissive: "#ffffff",
            emissiveIntensity: 0.24,
          }),
          flagCapacity,
        );
        flag.count = 0;
        flag.visible = false;
        flag.frustumCulled = false;
        const pole = instances(
          new T.CylinderGeometry(0.018, 0.025, 2.36, 5).translate(0, 1.18, 0),
          roofSteel,
          flagCapacity,
        );
        pole.count = 0;
        pole.visible = false;
        pole.frustumCulled = false;
        return {
          grid,
          flag,
          pole,
          original: Float32Array.from(grid.getAttribute("position").array),
        };
      })
    : [];
  function updateSupporterFlags(
    count: number,
    seat: StadiumSeat,
    detailed: boolean,
  ): void {
    if (!crowd) return;
    const candidates: number[] = [];
    // Sparse distant flags; concentrate a handful near the selected block.
    for (let ring = 1; ring <= 3; ring++) {
      const tier = tierFor(ring);
      for (let section = 0; section < SECTORS; section += 2) {
        candidates.push(
          seatInstanceId({
            ring,
            section,
            row: 2 + ((section * 11 + ring * 5) % Math.max(1, tier.rows - 3)),
            seat: 2 + ((section * 7) % (tier.cols - 2)),
          }),
        );
      }
    }
    if (detailed) {
      const tier = tierFor(seat.ring);
      for (let side = -1; side <= 1; side += 2)
        for (let i = 0; i < 5; i++) {
          const row = clamp(seat.row - 3 - i * 2, 1, tier.rows);
          const col = clamp(seat.seat + side * (4 + i * 2), 1, tier.cols);
          candidates.push(
            seatInstanceId({
              ring: seat.ring,
              section: seat.section,
              row,
              seat: col,
            }),
          );
        }
    }
    const eye = seatEyePoint(seat);
    let total = 0;
    for (let kind = 0; kind < supporterFlags.length; kind++) {
      const { flag, pole } = supporterFlags[kind]!;
      let at = 0;
      for (const id of new Set(candidates)) {
        if (
          crowd.slots[id]! >= count ||
          id === seatInstanceId(seat) ||
          id % 2 !== kind
        )
          continue;
        getSeatMatrix(id, crowdSourceMatrix);
        const flagWorld = new T.Vector3().setFromMatrixPosition(
          crowdSourceMatrix,
        );
        if (detailed && flagWorld.distanceToSquared(eye) < 42) continue;
        const variation = (Math.imul(id + 3, 2654435761) >>> 0) / 4294967295;
        crowdDummy.position.set(-0.12, 0, -0.16);
        crowdDummy.rotation.set(
          0,
          (variation - 0.5) * 0.85,
          (variation - 0.5) * 0.23,
        );
        crowdDummy.scale.setScalar(0.6 + variation * 0.35);
        crowdDummy.updateMatrix();
        crowdMatrix.multiplyMatrices(crowdSourceMatrix, crowdDummy.matrix);
        flag.setMatrixAt(at, crowdMatrix);
        pole.setMatrixAt(at++, crowdMatrix);
      }
      flag.count = pole.count = at;
      flag.visible = pole.visible = at > 0;
      flag.instanceMatrix.needsUpdate = pole.instanceMatrix.needsUpdate = true;
      total += at;
    }
    canvas.dataset.supporterFlags = String(total);
  }
  function waveSupporterFlags(time: number): void {
    for (const [kind, { grid, original, flag }] of supporterFlags.entries()) {
      if (!flag.visible) continue;
      const p = grid.getAttribute("position");
      for (let i = 0; i < p.count; i++) {
        const x = original[i * 3]!;
        const y = original[i * 3 + 1]!;
        const u = x / 1.48;
        p.setXYZ(
          i,
          x,
          y + Math.sin(x * 3.5 - time * 2 + kind) * u * 0.055,
          Math.sin(x * 6.4 - time * 3.2 + kind * 2 + y) * u * 0.22,
        );
      }
      p.needsUpdate = true;
      grid.computeVertexNormals();
    }
  }
  function spectatorTransform(
    slot: number,
    hidden: boolean,
    sway = 0,
  ): T.Matrix4 {
    if (!crowd) return crowdMatrix.identity();
    const id = crowd.order[slot]!;
    getSeatMatrix(id, crowdSourceMatrix);
    const variation = ((Math.imul(id + 1, 2654435761) >>> 12) & 255) / 255;
    crowdDummy.position.set((variation - 0.5) * 0.06, 0, -0.025);
    crowdDummy.rotation.set(0, (variation - 0.5) * 0.32, sway);
    crowdDummy.scale.set(
      hidden ? 0.00001 : 0.93 + variation * 0.12,
      hidden ? 0.00001 : 0.88 + variation * 0.19,
      hidden ? 0.00001 : 0.93 + variation * 0.1,
    );
    crowdDummy.updateMatrix();
    crowdLocalMatrix.copy(crowdDummy.matrix);
    return crowdMatrix.multiplyMatrices(crowdSourceMatrix, crowdLocalMatrix);
  }
  function writeSpectator(slot: number, hidden: boolean): void {
    if (!crowd) return;
    const matrix = spectatorTransform(slot, hidden);
    const chunk = crowd.chunks[crowdChunkBySeat[crowd.order[slot]!]!]!;
    const local = crowd.localByRank[slot]!;
    chunk.bodies.setMatrixAt(local, matrix);
    chunk.heads.setMatrixAt(local, matrix);
  }
  const farCrowdTime = { value: 0 },
    farCrowdMotion = { value: 0 };
  function buildCrowd(): void {
    if (crowd || !daylight) return;
    const order = spectatorOrder(totalSeats);
    const slots = new Uint32Array(totalSeats);
    const torso = trackGeometry(
      new T.CylinderGeometry(0.195, 0.135, 0.49, 6, 1, false)
        .scale(1, 1, 0.69)
        .translate(0, 0.68, -0.08),
    );
    const compactTorso = trackGeometry(
      new T.CylinderGeometry(0.195, 0.135, 0.49, 4, 1, false)
        .rotateY(Math.PI / 4)
        .scale(1, 1, 0.69)
        .translate(0, 0.68, -0.08),
    );
    const farHead = trackGeometry(new T.OctahedronGeometry(0.135, 0));
    farHead.scale(0.82, 1.12, 0.92);
    farHead.translate(0, 1.05, -0.105);
    const material = standard("#ffffff", {
      roughness: 0.92,
      side: T.FrontSide,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.stCrowdTime = farCrowdTime;
      shader.uniforms.stCrowdMotion = farCrowdMotion;
      shader.vertexShader =
        "uniform float stCrowdTime; uniform float stCrowdMotion;\n" +
        shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
#ifdef USE_INSTANCING
float stPhase=instanceMatrix[3].x*.31+instanceMatrix[3].z*.23;
float stWeight=clamp(transformed.y,0.0,1.2);
transformed.x+=sin(stCrowdTime*1.8+stPhase)*0.021*stWeight*stCrowdMotion;
transformed.y+=sin(stCrowdTime*2.15+stPhase*.74)*0.012*stWeight*stCrowdMotion;
#endif`,
      );
    };
    material.customProgramCacheKey = () => "stadium-far-crowd-v1";
    const { ranks, localByRank } = partitionSpectatorRanks(
      order,
      crowdChunkBySeat,
      Math.ceil(seatChunks.length / 2),
    );
    const chunks = ranks.map((rankList) => ({
      bodies: instances(torso, material, rankList.length),
      heads: instances(farHead, material, rankList.length),
      ranks: rankList,
    }));
    crowd = {
      chunks,
      bodyHigh: torso,
      bodyLow: compactTorso,
      localByRank,
      order,
      slots,
      reserved: -1,
    };
    const color = new T.Color();
    for (let slot = 0; slot < totalSeats; slot++) {
      const id = order[slot]!;
      slots[id] = slot;
      writeSpectator(slot, false);
      const hash = Math.imul(id + 17, 2654435761) >>> 0;
      color.set(shirts[(hash >>> 9) % shirts.length]!);
      color.multiplyScalar(0.86 + ((hash >>> 20) & 15) / 70);
      const chunk = chunks[crowdChunkBySeat[id]!]!;
      const local = localByRank[slot]!;
      chunk.bodies.setColorAt(local, color);
      chunk.heads.setColorAt(
        local,
        color.set(skin[(hash >>> 16) % skin.length]!),
      );
    }
    for (const { bodies, heads } of chunks) {
      finishInstances(bodies);
      finishInstances(heads);
      // Accommodate the tiny vertex-shader movement as well as both torso LODs.
      if (bodies.boundingSphere) bodies.boundingSphere.radius += 0.1;
      if (heads.boundingSphere) heads.boundingSphere.radius += 0.1;
      bodies.count = heads.count = 0;
      bodies.visible = heads.visible = false;
    }
    canvas.dataset.crowdChunks = String(chunks.length);
  }

  function buildNearCrowd(): void {
    if (nearCrowd) return;
    const mat = standard("#ffffff", { roughness: 0.83, side: T.FrontSide });
    const skinMat = standard("#ffffff", { roughness: 0.73, side: T.FrontSide });
    const cloth = standard("#ffffff", {
      roughness: 0.92,
      side: T.FrontSide,
      bumpMap: trackTexture(createGrainTexture(anisotropy, 5)),
      bumpScale: 0.012,
    });
    const sphere = (
      radius: number,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
    ) =>
      new T.SphereGeometry(radius, 10, 8).scale(sx, sy, sz).translate(x, y, z);
    const torso = playerProfile(
      [
        [0.45, 0.115, 0.09, -0.063],
        [0.51, 0.145, 0.095, -0.065],
        [0.65, 0.145, 0.098, -0.065],
        [0.76, 0.165, 0.104, -0.068],
        [0.81, 0.151, 0.085, -0.068],
        [0.88, 0.06, 0.057, -0.075],
      ],
      16,
    );
    const head = joinSpectatorParts([
      playerProfile(
        [
          [0.937, 0.035, 0.036, -0.106],
          [0.951, 0.059, 0.061, -0.104],
          [0.982, 0.08, 0.081, -0.096],
          [1.016, 0.095, 0.092, -0.094],
          [1.056, 0.102, 0.099, -0.092],
          [1.093, 0.101, 0.098, -0.088],
          [1.129, 0.082, 0.081, -0.083],
          [1.153, 0.046, 0.047, -0.081],
          [1.164, 0.001, 0.001, -0.081],
        ],
        18,
      ),
      new T.CylinderGeometry(0.048, 0.057, 0.13, 8).translate(0, 0.91, -0.075),
      new T.SphereGeometry(0.025, 6, 4)
        .scale(0.82, 1.2, 1)
        .translate(0, 1.037, -0.196),
      ...[-1, 1].map((side) =>
        sphere(0.027, side * 0.102, 1.038, -0.09, 0.55, 1, 0.73),
      ),
    ]);
    const hair = new T.SphereGeometry(0.119, 18, 12, 0, TAU, 0, Math.PI * 0.61)
      .scale(0.92, 0.92, 0.95)
      .rotateX(0.13);
    const hairPositions = hair.getAttribute("position");
    for (let j = 0; j < hairPositions.count; j++) {
      const x = hairPositions.getX(j),
        y = hairPositions.getY(j),
        z = hairPositions.getZ(j);
      const tuft =
        1 + Math.sin(210 * x + 193 * z) * Math.cos(120 * y - 97 * z) * 0.026;
      hairPositions.setXYZ(j, x * tuft, y * tuft, z * tuft);
    }
    hair.computeVertexNormals();
    const legs = joinSpectatorParts(
      [-1, 1].flatMap((side) => [
        new T.CapsuleGeometry(0.067, 0.17, 3, 7)
          .rotateX(Math.PI / 2)
          .translate(side * 0.081, 0.46, -0.178),
        new T.CylinderGeometry(0.052, 0.039, 0.34, 7)
          .rotateX(-0.12)
          .translate(side * 0.083, 0.265, -0.26),
      ]),
    );
    const shoes = joinSpectatorParts(
      [-1, 1].map((side) =>
        new T.SphereGeometry(0.085, 8, 5)
          .scale(0.6, 0.43, 1.14)
          .translate(side * 0.082, 0.065, -0.307),
      ),
    );
    const faces = joinSpectatorParts([
      ...[-1, 1].map((side) =>
        new T.SphereGeometry(0.012, 6, 4)
          .scale(1, 0.55, 0.36)
          .translate(side * 0.039, 1.065, -0.194),
      ),
      new T.SphereGeometry(0.019, 6, 4)
        .scale(1, 0.22, 0.25)
        .translate(0, 1.01, -0.195),
    ]);
    const sleeves = new T.CylinderGeometry(0.058, 0.051, 1, 8);
    const arms = new T.CylinderGeometry(0.043, 0.032, 1, 8);
    const hands = new T.SphereGeometry(0.041, 8, 5).scale(0.75, 1.25, 0.65);
    const scarf = joinSpectatorParts([
      new T.TorusGeometry(0.071, 0.019, 5, 12)
        .rotateX(Math.PI / 2)
        .scale(1.35, 0.9, 1.12)
        .translate(0, 0.905, -0.076),
      new T.BoxGeometry(0.065, 0.19, 0.025).translate(-0.043, 0.79, -0.195),
      new T.BoxGeometry(0.065, 0.15, 0.025).translate(0.043, 0.81, -0.194),
    ]);
    nearCrowd = {
      bodies: instances(torso, cloth, NEAR_CAPACITY),
      heads: instances(head, skinMat, NEAR_CAPACITY),
      hair: instances(hair, mat, NEAR_CAPACITY),
      legs: instances(legs, mat, NEAR_CAPACITY),
      shoes: instances(shoes, mat, NEAR_CAPACITY),
      faces: instances(faces, standard("#4b342e"), NEAR_CAPACITY),
      sleeves: instances(sleeves, cloth, NEAR_CAPACITY * 2),
      skinArms: instances(arms, skinMat, NEAR_CAPACITY * 4),
      hands: instances(hands, skinMat, NEAR_CAPACITY * 2),
      scarves: instances(scarf, mat, NEAR_CAPACITY),
    };
    for (const m of Object.values(nearCrowd)) {
      m.count = 0;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    }
  }
  const armDummy = new T.Object3D();
  const armWorld = new T.Matrix4();
  const armUp = new T.Vector3(0, 1, 0);
  function writeNearSpectator(
    slot: number,
    index: number,
    sway = 0,
    time = 0,
  ): void {
    if (!nearCrowd || !crowd) return;
    const matrix = spectatorTransform(slot, false, sway);
    const {
      bodies,
      heads,
      hair,
      legs,
      shoes,
      faces,
      scarves,
      sleeves,
      skinArms,
      hands,
    } = nearCrowd;
    for (const mesh of [bodies, heads, legs, shoes, faces, scarves])
      mesh.setMatrixAt(index, matrix);
    const between = (
      mesh: T.InstancedMesh,
      at: number,
      a: T.Vector3,
      b: T.Vector3,
    ) => {
      const delta = b.clone().sub(a);
      armDummy.position.copy(a).lerp(b, 0.5);
      armDummy.quaternion.setFromUnitVectors(armUp, delta.clone().normalize());
      armDummy.scale.set(1, delta.length(), 1);
      armDummy.updateMatrix();
      mesh.setMatrixAt(at, armWorld.multiplyMatrices(matrix, armDummy.matrix));
    };
    const id = crowd.order[slot]!;
    const hairVariant = (Math.imul(id + 5, 1597334677) >>> 12) % 5;
    armDummy.position.set(0, 1.078, -0.074);
    armDummy.rotation.set(0, 0, 0);
    armDummy.scale.set(
      0.97 + hairVariant * 0.015,
      0.82 + hairVariant * 0.065,
      0.94 + hairVariant * 0.025,
    );
    armDummy.updateMatrix();
    hair.setMatrixAt(index, armWorld.multiplyMatrices(matrix, armDummy.matrix));
    for (const side of [-1, 1]) {
      const at = index * 2 + (side > 0 ? 1 : 0);
      const { shoulder, elbow, wrist } = supporterArmPose(
        id,
        side,
        time,
        nearGestures.has(index),
      );
      const cuff = shoulder.clone().lerp(elbow, 0.48);
      between(sleeves, at, shoulder, cuff);
      between(skinArms, at * 2, cuff, elbow);
      between(skinArms, at * 2 + 1, elbow, wrist);
      armDummy.position.copy(wrist);
      armDummy.quaternion.setFromUnitVectors(
        armUp,
        wrist.clone().sub(elbow).normalize(),
      );
      armDummy.scale.setScalar(1);
      armDummy.updateMatrix();
      hands.setMatrixAt(at, armWorld.multiplyMatrices(matrix, armDummy.matrix));
    }
    if (id % 5 > 1) {
      crowdLocalMatrix.makeScale(0.00001, 0.00001, 0.00001);
      scarves.setMatrixAt(
        index,
        armWorld.multiplyMatrices(matrix, crowdLocalMatrix),
      );
    }
  }
  function updateCrowd(
    density: number,
    seat: StadiumSeat,
    detailed: boolean,
    quality: QualityProfile,
  ): void {
    const count = Math.round(normalizeCrowdDensity(density) * totalSeats);
    if (count > 0 && !crowd) buildCrowd();
    if (!crowd) {
      canvas.dataset.spectators = "0";
      canvas.dataset.nearSpectators = "0";
      canvas.dataset.animatedSupporters = "0";
      canvas.dataset.gestureSupporters = "0";
      canvas.dataset.supporterFlags = "0";
      return;
    }
    const selectedId = seatInstanceId(seat);
    const key = `${count}:${selectedId}:${detailed}:${quality.name}`;
    if (key === crowdKey) return;
    crowdKey = key;
    // Restore previous near-LOD replacements and camera reservation before
    // selecting the new local patch. This prevents duplicated spectators.
    for (const slot of nearSlots) writeSpectator(slot, false);
    nearSlots.length = 0;
    nearGestures.clear();
    if (crowd.reserved >= 0) writeSpectator(crowd.reserved, false);
    const reserved = crowd.slots[selectedId]!;
    writeSpectator(reserved, true);
    crowd.reserved = reserved;
    if (detailed && count > 0) {
      buildNearCrowd();
      const tier = tierFor(seat.ring);
      const color = new T.Color();
      const candidates: { id: number; slot: number; distance: number }[] = [];
      const eye = seatEyePoint(seat);
      for (let d = -1; d <= 1; d++) {
        const section = (seat.section + d + SECTORS) % SECTORS;
        for (
          let row = Math.max(1, seat.row - 10);
          row <= Math.min(tier.rows, seat.row + 4);
          row++
        ) {
          for (let col = 1; col <= tier.cols; col++) {
            const id = seatInstanceId({
              ring: seat.ring,
              section,
              row,
              seat: col,
            });
            const slot = crowd.slots[id]!;
            if (slot >= count || slot === reserved) continue;
            candidates.push({
              id,
              slot,
              distance: eye.distanceToSquared(
                seatPoint(seat.ring, section, row, col),
              ),
            });
          }
        }
      }
      // The closest occupied seats retain detail first even under a tight
      // profile, rather than exhausting the budget in an adjacent block.
      candidates.sort((a, b) => a.distance - b.distance || a.id - b.id);
      for (const { id, slot, distance } of candidates.slice(
        0,
        Math.min(NEAR_CAPACITY, quality.nearCrowdLimit),
      )) {
        if (!nearCrowd) break;
        const at = nearSlots.length;
        nearSlots.push(slot);
        // Keep gestures away from the viewer's immediate near-eye envelope.
        if (
          distance > 6.25 &&
          supporterGesture(id) !== "rest" &&
          nearGestures.size < (quality.name === "high" ? 96 : 36)
        )
          nearGestures.add(at);
        writeSpectator(slot, true);
        writeNearSpectator(slot, at);
        const farChunk = crowd.chunks[crowdChunkBySeat[id]!]!;
        const farIndex = crowd.localByRank[slot]!;
        farChunk.bodies.getColorAt(farIndex, color);
        nearCrowd.bodies.setColorAt(at, color);
        for (let side = 0; side < 2; side++)
          nearCrowd.sleeves.setColorAt(at * 2 + side, color);
        farChunk.heads.getColorAt(farIndex, color);
        nearCrowd.heads.setColorAt(at, color);
        for (let side = 0; side < 2; side++)
          nearCrowd.hands.setColorAt(at * 2 + side, color);
        for (let part = 0; part < 4; part++)
          nearCrowd.skinArms.setColorAt(at * 4 + part, color);
        const hash = Math.imul(id + 5, 2654435761) >>> 0;
        nearCrowd.hair.setColorAt(
          at,
          color.set(hairColors[(hash >>> 13) % hairColors.length]!),
        );
        nearCrowd.scarves.setColorAt(
          at,
          color.set(hash % 2 ? "#ddb64d" : "#a02849"),
        );
        nearCrowd.legs.setColorAt(
          at,
          color.set(hash % 3 === 0 ? "#485269" : "#2c3037"),
        );
        nearCrowd.shoes.setColorAt(
          at,
          color.set(hash % 4 === 0 ? "#b9b6af" : "#2d3032"),
        );
      }
    }
    let occupiedChunks = 0;
    for (const chunk of crowd.chunks) {
      const occupied = occupiedChunkCount(chunk.ranks, count);
      chunk.bodies.geometry =
        quality.name === "performance" ? crowd.bodyLow : crowd.bodyHigh;
      chunk.bodies.count = chunk.heads.count = occupied;
      chunk.bodies.visible = chunk.heads.visible = occupied > 0;
      chunk.bodies.instanceMatrix.needsUpdate =
        chunk.heads.instanceMatrix.needsUpdate = true;
      if (occupied) occupiedChunks++;
    }
    canvas.dataset.occupiedCrowdChunks = String(occupiedChunks);
    canvas.dataset.seatLod =
      quality.name === "performance" ? "compact-shell" : "box-shell";
    canvas.dataset.crowdLod =
      quality.name === "performance" ? "compact-frustum" : "standard-frustum";
    if (nearCrowd)
      for (const [part, m] of Object.entries(nearCrowd)) {
        const multiplier =
          part === "skinArms"
            ? 4
            : part === "sleeves" || part === "hands"
              ? 2
              : 1;
        m.count = nearSlots.length * multiplier;
        m.visible = nearSlots.length > 0;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    canvas.dataset.spectators = String(count - (reserved < count ? 1 : 0));
    canvas.dataset.nearSpectators = String(nearSlots.length);
    canvas.dataset.gestureSupporters = String(nearGestures.size);
    canvas.dataset.animatedSupporters = "0";
    updateSupporterFlags(count, seat, detailed);
    waveSupporterFlags(0.8);
  }

  function drawCrowdMotion(time: number): void {
    farCrowdTime.value = time;
    farCrowdMotion.value = 1;
    canvas.dataset.crowdShaderMotion = "true";
    waveSupporterFlags(time);
    if (!nearCrowd || !nearSlots.length) return;
    // Animate only a bounded subset of the detailed occupants. Far
    // occupants remain instanced and static, with no 90k matrix updates.
    canvas.dataset.animatedSupporters = String(nearGestures.size);
    const animated = new Set(nearGestures);
    for (let i = 0; i < nearSlots.length; i += 23) animated.add(i);
    for (const i of animated) {
      const slot = nearSlots[i]!;
      writeNearSpectator(
        slot,
        i,
        Math.sin(time * 0.93 + slot * 0.63) * 0.036 +
          Math.sin(time * 0.37 + slot) * 0.018,
        time,
      );
    }
    for (const m of Object.values(nearCrowd))
      m.instanceMatrix.needsUpdate = true;
  }

  // Anatomically shaped, original footballers; no external models, likenesses
  // or branded kit imagery. Shared instanced pools keep the detail bounded.
  const matchGroup = new T.Group();
  scene.add(matchGroup);
  matchGroup.visible = false;
  const players = daylight
    ? (() => {
        const skinMat = standard("#ffffff", {
          roughness: 0.86,
          side: T.FrontSide,
        });
        const fabric = standard("#ffffff", {
          roughness: 0.84,
          side: T.FrontSide,
        });
        const hairMat = standard("#ffffff", {
          roughness: 0.91,
          side: T.FrontSide,
        });
        const made = (geo: T.BufferGeometry, mat: T.Material, count = 22) =>
          instances(geo, mat, count, matchGroup);
        const shirt = playerProfile([
          [0.94, 0.116, 0.084],
          [0.98, 0.157, 0.099],
          [1.08, 0.136, 0.099],
          [1.19, 0.151, 0.108],
          [1.33, 0.19, 0.115],
          [1.41, 0.202, 0.101],
          [1.46, 0.163, 0.08],
          [1.48, 0.071, 0.064],
          [1.48 + 0.001, 0.066, 0.061],
        ]);
        const jerseys = [0, 1, 2].map((group) =>
          made(
            shirt,
            standard("#ffffff", {
              map: trackTexture(makePlayerKitTexture(group)),
              roughness: 0.82,
              side: T.FrontSide,
            }),
            group === 2 ? 2 : 10,
          ),
        );
        const head = joinSpectatorParts([
          playerProfile(
            [
              [1.53, 0.025, 0.027, 0.018],
              [1.55, 0.048, 0.055, 0.022],
              [1.575, 0.064, 0.067, 0.014],
              [1.605, 0.079, 0.072, 0.011],
              [1.635, 0.084, 0.075, 0],
              [1.66, 0.085, 0.075, -0.004],
              [1.7, 0.086, 0.077, -0.005],
              [1.75, 0.069, 0.068, -0.008],
              [1.78, 0.026, 0.025, -0.006],
              [1.785, 0.001, 0.001, -0.006],
            ],
            20,
          ),
          new T.SphereGeometry(0.023, 14, 10)
            .scale(0.64, 1.14, 0.74)
            .translate(0, 1.635, 0.074),
          new T.SphereGeometry(0.017, 12, 8)
            .scale(1.05, 0.56, 0.67)
            .translate(0, 1.615, 0.083),
          ...[-1, 1].map((side) =>
            new T.SphereGeometry(0.022, 10, 6)
              .scale(0.55, 1.23, 0.78)
              .translate(side * 0.084, 1.642, -0.008),
          ),
          new T.CylinderGeometry(0.049, 0.054, 0.13, 14).translate(0, 1.51, 0),
        ]);
        // Sculpted lids, small catchlights, brows and lips for QA closeups.
        const whites = joinSpectatorParts(
          [-1, 1].map((side) =>
            new T.SphereGeometry(0.012, 12, 8)
              .scale(1.0, 0.34, 0.28)
              .translate(side * 0.034, 1.654, 0.07),
          ),
        );
        const eyes = joinSpectatorParts([
          ...[-1, 1].map((side) =>
            new T.SphereGeometry(0.007, 10, 6)
              .scale(0.68, 0.72, 0.47)
              .translate(side * 0.034, 1.654, 0.075),
          ),
          ...[-1, 1].map((side) =>
            new T.SphereGeometry(0.012, 10, 6)
              .scale(1.5, 0.28, 0.35)
              .rotateZ(side * 0.09)
              .translate(side * 0.034, 1.67, 0.071),
          ),
          new T.SphereGeometry(0.017, 12, 6)
            .scale(1, 0.16, 0.28)
            .translate(0, 1.589, 0.079),
        ]);
        const hair = new T.SphereGeometry(
          0.093,
          28,
          16,
          0,
          TAU,
          0,
          Math.PI * 0.67,
        ).scale(0.97, 0.92, 0.92);
        const hairPos = hair.getAttribute("position");
        for (let j = 0; j < hairPos.count; j++) {
          const x = hairPos.getX(j),
            y = hairPos.getY(j),
            z = hairPos.getZ(j);
          const texture =
            1 + Math.sin(x * 113 + z * 37) * Math.cos(z * 145 - y * 57) * 0.026;
          hairPos.setXYZ(j, x * texture, y * texture, z * texture);
        }
        hair.computeVertexNormals();
        const pelvis = playerProfile([
          [0.82, 0.099, 0.071],
          [0.87, 0.154, 0.103],
          [0.94, 0.169, 0.108],
          [1.005, 0.145, 0.1],
          [1.006, 0.001, 0.001],
        ]);
        const shortsLeg = playerProfile(
          [
            [-0.61, 0.086, 0.076],
            [-0.5, 0.094, 0.084],
            [-0.2, 0.09, 0.081],
            [0.1, 0.085, 0.075],
            [0.5, 0.079, 0.072],
            [0.59, 0.075, 0.068],
          ],
          14,
        );
        const thigh = playerProfile(
          [
            [-0.58, 0.072, 0.074],
            [-0.5, 0.075, 0.077],
            [-0.14, 0.074, 0.075],
            [0.24, 0.06, 0.062],
            [0.5, 0.054, 0.056],
            [0.58, 0.051, 0.052],
          ],
          14,
        );
        const shin = playerProfile(
          [
            [-0.6, 0.053, 0.057],
            [-0.5, 0.056, 0.06],
            [-0.15, 0.063, 0.067],
            [0.15, 0.053, 0.057],
            [0.5, 0.035, 0.039],
            [0.58, 0.033, 0.037],
          ],
          14,
        );
        const sleeve = playerProfile(
          [
            [-0.67, 0.071, 0.067],
            [-0.5, 0.074, 0.071],
            [-0.15, 0.076, 0.071],
            [0.5, 0.063, 0.06],
            [0.58, 0.06, 0.058],
          ],
          14,
        );
        const upperArm = playerProfile(
          [
            [-0.68, 0.054, 0.052],
            [-0.5, 0.054, 0.052],
            [-0.19, 0.061, 0.06],
            [0.25, 0.05, 0.047],
            [0.5, 0.043, 0.043],
            [0.57, 0.04, 0.041],
          ],
          12,
        );
        const forearm = playerProfile(
          [
            [-0.57, 0.043, 0.045],
            [-0.5, 0.043, 0.045],
            [-0.12, 0.047, 0.047],
            [0.5, 0.027, 0.032],
            [0.63, 0.026, 0.03],
          ],
          12,
        );
        const hand = playerProfile(
          [
            [-0.68, 0.026, 0.027],
            [-0.5, 0.027, 0.027],
            [-0.37, 0.032, 0.018],
            [0.07, 0.037, 0.023],
            [0.42, 0.027, 0.02],
            [0.5, 0.01, 0.01],
          ],
          12,
        );
        const boot = playerProfile(
          [
            [-0.065, 0.009, 0.012, -0.01],
            [-0.058, 0.035, 0.036, -0.008],
            [-0.028, 0.043, 0.058, -0.01],
            [0.008, 0.048, 0.062, -0.005],
            [0.05, 0.047, 0.043, 0.018],
            [0.095, 0.055, 0.033, 0.028],
            [0.143, 0.047, 0.026, 0.035],
            [0.171, 0.027, 0.016, 0.039],
            [0.178, 0.001, 0.001, 0.04],
          ],
          24,
        ).rotateX(Math.PI / 2);
        const laces = joinSpectatorParts(
          [0.024, 0.041, 0.058, 0.075].map((z, i) =>
            new T.CapsuleGeometry(0.0032, 0.05, 3, 8)
              .rotateZ(Math.PI / 2)
              .rotateY(i % 2 ? 0.18 : -0.18)
              .translate(0, 0.035 - i * 0.007, z),
          ),
        );
        const sole = new T.SphereGeometry(1, 20, 8)
          .scale(0.049, 0.009, 0.116)
          .translate(0, -0.067, 0.055);
        const joint = new T.SphereGeometry(1, 16, 10);
        const numMaterial = basic("#ffffff", {
          map: trackTexture(createPlayerNumberTexture()),
          transparent: true,
          depthWrite: false,
          alphaTest: 0.15,
          side: T.FrontSide,
        });
        const numbers = Array.from({ length: 11 }, (_, i) => {
          const geo = new T.PlaneGeometry(0.142, 0.196, 4, 2);
          const attr = geo.getAttribute("uv");
          for (let j = 0; j < attr.count; j++)
            attr.setX(j, (attr.getX(j) + i) / 11);
          geo.rotateY(Math.PI);
          geo.translate(0, 1.245, -0.119);
          return made(geo, numMaterial, 2);
        });
        const shadowMaterial = basic("#15261c", {
          map: trackTexture(createContactShadow()),
          transparent: true,
          opacity: 0.7,
          depthWrite: false,
        });
        return {
          jerseys,
          numbers,
          pelvis: made(pelvis, fabric),
          heads: made(head, skinMat),
          eyes: made(eyes, standard("#342923")),
          whites: made(whites, standard("#d3cfc3", { roughness: 0.7 })),
          knees: made(joint, skinMat, 44),
          elbows: made(joint, skinMat, 44),
          sleeveJoins: made(joint, fabric, 44),
          lowerSkin: made(
            playerProfile(
              [
                [-0.64, 0.052, 0.054],
                [0.5, 0.053, 0.056],
                [0.65, 0.052, 0.053],
              ],
              16,
            ),
            skinMat,
            44,
          ),
          sole: made(sole, standard("#252932"), 44),
          laces: made(laces, standard("#d4d6d7"), 44),
          hair: made(hair, hairMat),
          sleeves: made(sleeve, fabric, 44),
          upperArms: made(upperArm, skinMat, 44),
          forearms: made(forearm, skinMat, 44),
          hands: made(hand, skinMat, 44),
          shortsLegs: made(shortsLeg, fabric, 44),
          thighs: made(thigh, skinMat, 44),
          socks: made(shin, fabric, 44),
          boots: made(boot, fabric, 44),
          shadows: made(
            new T.PlaneGeometry(0.84, 0.67).rotateX(-Math.PI / 2),
            shadowMaterial,
          ),
          ball: mesh(
            new T.SphereGeometry(0.122, 24, 16),
            standard("#ffffff", {
              map: trackTexture(createMatchBallTexture()),
              roughness: 0.52,
            }),
            matchGroup,
          ),
          ballShadow: mesh(
            new T.PlaneGeometry(0.34, 0.34).rotateX(-Math.PI / 2),
            shadowMaterial,
            matchGroup,
          ),
        };
      })()
    : null;
  const playerMeshes = players
    ? [
        ...players.jerseys,
        ...players.numbers,
        players.pelvis,
        players.heads,
        players.eyes,
        players.whites,
        players.knees,
        players.elbows,
        players.sleeveJoins,
        players.lowerSkin,
        players.sole,
        players.laces,
        players.hair,
        players.sleeves,
        players.upperArms,
        players.forearms,
        players.hands,
        players.shortsLegs,
        players.thighs,
        players.socks,
        players.boots,
        players.shadows,
      ]
    : [];
  if (players) {
    const pc = new T.Color();
    for (let i = 0; i < 22; i++) {
      const keeper = i % 11 === 0,
        home = i < 11;
      const kit = keeper ? "#d5b64c" : home ? "#222f68" : "#e5e5dc";
      const shorts = keeper ? "#a88a37" : home ? "#1e2e60" : "#273848";
      const complexion = skin[(i * 7 + 3) % skin.length]!;
      players.pelvis.setColorAt(i, pc.set(shorts));
      players.heads.setColorAt(i, pc.set(complexion));
      players.hair.setColorAt(
        i,
        pc.set(hairColors[(i * 11 + 2) % hairColors.length]!),
      );
      players.numbers[i % 11]!.setColorAt(
        home ? 0 : 1,
        pc.set(home || keeper ? "#eee5bb" : "#273848"),
      );
      for (let j = 0; j < 2; j++) {
        const at = i * 2 + j;
        players.shortsLegs.setColorAt(at, pc.set(shorts));
        players.socks.setColorAt(
          at,
          pc.set(keeper ? "#cba947" : home ? "#a82042" : "#e0e4df"),
        );
        players.sleeves.setColorAt(at, pc.set(kit));
        players.sleeveJoins.setColorAt(at, pc.set(kit));
        for (const m of [
          players.upperArms,
          players.forearms,
          players.hands,
          players.thighs,
          players.knees,
          players.elbows,
          players.lowerSkin,
        ])
          m.setColorAt(at, pc.set(complexion));
        players.boots.setColorAt(
          at,
          pc.set(["#1b2330", "#f1eee6", "#b85b33", "#778b37"][i % 4]!),
        );
      }
    }
    for (const item of playerMeshes) {
      if (item.instanceColor) item.instanceColor.needsUpdate = true;
      item.instanceMatrix.setUsage(T.DynamicDrawUsage);
      item.frustumCulled = false;
    }
  }
  type PlayerRig = { model: T.Object3D; bones: Map<string, T.Bone> };
  let playerRigs: PlayerRig[] = [];
  let playerTemplate: T.Object3D | undefined;
  let playerAssetState: StadiumPlayerAssetStatus = "procedural";
  let playerAssetSource: string | undefined;
  let playerAssetRequest: AbortController | undefined;
  let playerAssetTriangles = 0;
  function showPlayerFallback() {
    for (const mesh of playerMeshes) mesh.visible = true;
  }
  function clearPlayerRig() {
    playerAssetRequest?.abort();
    playerAssetRequest = undefined;
    for (const { model } of playerRigs) {
      model.removeFromParent();
      const materials = new Set<T.Material>(),
        skeletons = new Set<T.Skeleton>();
      model.traverse((child) => {
        if (child instanceof T.SkinnedMesh) {
          skeletons.add(child.skeleton);
          for (const mat of Array.isArray(child.material)
            ? child.material
            : [child.material])
            materials.add(mat);
        }
      });
      for (const skeleton of skeletons) skeleton.dispose();
      for (const mat of materials) mat.dispose();
    }
    playerRigs = [];
    if (playerTemplate) disposeArchitectureModel(playerTemplate);
    playerTemplate = undefined;
    playerAssetTriangles = 0;
    showPlayerFallback();
  }
  function poseFootballModel(
    rig: PlayerRig,
    x: number,
    z: number,
    motion: ReturnType<typeof playerMotion>,
    headTurn: number,
  ) {
    rig.model.position.set(x, 0, z);
    rig.model.rotation.set(0, motion.facing, 0);
    rig.model.scale.setScalar(motion.scale);
    const pose = footballRigPose(motion, headTurn);
    for (const [name, bone] of rig.bones) {
      bone.position.copy(pose[name]!.position);
      bone.quaternion.copy(pose[name]!.rotation);
    }
    return pose.Torso!;
  }
  const limbUp = new T.Vector3(0, 1, 0),
    limb = new T.Vector3();
  function drawMatch(time: number): void {
    if (!players) return;
    const frame = sampleMatchFrame(time),
      prior = sampleMatchFrame(time - 0.055),
      next = sampleMatchFrame(time + 0.055);
    for (let i = 0; i < 22; i++) {
      const p = frame.players[i]!,
        motion = playerMotion(i, time, frame, prior, next);
      const { facing, effort, scale, phase, kick } = motion;
      const bob = Math.abs(Math.sin(phase * 2)) * effort * 0.013;
      const lean = effort * 0.12 - kick * 0.085;
      const root = new T.Vector3(p.x, 0, p.z);
      const yaw = new T.Quaternion().setFromAxisAngle(limbUp, facing);
      const ballHeading = Math.atan2(frame.ball.x - p.x, frame.ball.z - p.z);
      const headTurn =
        clamp(
          Math.atan2(
            Math.sin(ballHeading - facing),
            Math.cos(ballHeading - facing),
          ),
          -0.36,
          0.36,
        ) * 0.65;
      if (playerRigs.length === 22) {
        const rigPose = poseFootballModel(
          playerRigs[i]!,
          p.x,
          p.z,
          motion,
          headTurn,
        );
        dummy.position.copy(root);
        dummy.position.y = 0.042;
        dummy.rotation.set(0, facing, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        players.shadows.setMatrixAt(i, dummy.matrix);
        const tilt = rigPose.rotation.clone();
        dummy.quaternion.copy(yaw).multiply(tilt);
        dummy.position.copy(
          rigPose.position
            .clone()
            .sub(FOOTBALL_RIG_BIND.Torso!.clone().applyQuaternion(tilt))
            .multiplyScalar(scale)
            .applyQuaternion(yaw)
            .add(root),
        );
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        players.numbers[i % 11]!.setMatrixAt(i < 11 ? 0 : 1, dummy.matrix);
        continue;
      }
      const local = (v: T.Vector3) =>
        v.clone().multiplyScalar(scale).applyQuaternion(yaw).add(root);
      const torsoRotation = new T.Quaternion()
        .copy(yaw)
        .multiply(
          new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), lean),
        );
      // Body geometry uses absolute anatomical heights. Tilt about the hips,
      // not the field origin, so the shirt, head and number remain aligned.
      const hipPivot = new T.Vector3(0, 0.9, 0).multiplyScalar(scale);
      const torsoOrigin = root
        .clone()
        .add(new T.Vector3(0, bob * scale, 0))
        .add(hipPivot.clone().applyQuaternion(yaw))
        .sub(hipPivot.clone().applyQuaternion(torsoRotation));
      const body = (
        m: T.InstancedMesh,
        index: number,
        rotation = torsoRotation,
        origin = torsoOrigin,
      ) => {
        dummy.position.copy(origin);
        dummy.quaternion.copy(rotation);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        m.setMatrixAt(index, dummy.matrix);
      };
      const between = (
        m: T.InstancedMesh,
        index: number,
        a: T.Vector3,
        b: T.Vector3,
      ) => {
        const start = local(a),
          end = local(b);
        limb.copy(end).sub(start);
        dummy.position.copy(start).lerp(end, 0.5);
        dummy.quaternion.setFromUnitVectors(limbUp, limb.clone().normalize());
        dummy.scale.set(scale, limb.length(), scale);
        dummy.updateMatrix();
        m.setMatrixAt(index, dummy.matrix);
      };
      const keeper = i % 11 === 0,
        group = keeper ? 2 : i < 11 ? 0 : 1;
      body(players.jerseys[group]!, keeper ? (i < 11 ? 0 : 1) : (i % 11) - 1);
      body(players.numbers[i % 11]!, i < 11 ? 0 : 1);
      body(
        players.pelvis,
        i,
        yaw,
        root.clone().add(new T.Vector3(0, bob * scale, 0)),
      );
      const headRotation = torsoRotation
        .clone()
        .multiply(new T.Quaternion().setFromAxisAngle(limbUp, headTurn));
      const headPivot = new T.Vector3(0, 1.5, 0).multiplyScalar(scale);
      const headOrigin = torsoOrigin
        .clone()
        .add(headPivot.clone().applyQuaternion(torsoRotation))
        .sub(headPivot.clone().applyQuaternion(headRotation));
      body(players.heads, i, headRotation, headOrigin);
      body(players.eyes, i, headRotation, headOrigin);
      body(players.whites, i, headRotation, headOrigin);
      // Vary the hairstyle relative to the scalp, rather than scaling its
      // absolute height around the world origin.
      dummy.position.copy(
        new T.Vector3(0, 1.707, -0.012)
          .multiplyScalar(scale)
          .applyQuaternion(headRotation)
          .add(headOrigin),
      );
      dummy.quaternion.copy(headRotation);
      dummy.scale.set(
        scale * (0.94 + (i % 4) * 0.023),
        scale * (0.9 + (i % 6) * 0.035),
        scale,
      );
      dummy.updateMatrix();
      players.hair.setMatrixAt(i, dummy.matrix);
      dummy.position.copy(root);
      dummy.position.y = 0.042;
      dummy.rotation.set(0, facing, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      players.shadows.setMatrixAt(i, dummy.matrix);
      for (const side of [-1, 1]) {
        const at = i * 2 + (side > 0 ? 1 : 0),
          pose = playerLegPose(side, motion);
        const hem = pose.hip.clone().lerp(pose.knee, 0.5);
        const sockTop = pose.knee.clone().lerp(pose.ankle, 0.12);
        const jointAt = (
          mesh: T.InstancedMesh,
          point: T.Vector3,
          radius: number,
        ) => {
          dummy.position.copy(local(point));
          dummy.quaternion.copy(yaw);
          dummy.scale.setScalar(radius * scale);
          dummy.updateMatrix();
          mesh.setMatrixAt(at, dummy.matrix);
        };
        between(players.shortsLegs, at, pose.hip, hem);
        between(players.thighs, at, hem, pose.knee);
        jointAt(players.knees, pose.knee, 0.058);
        between(players.lowerSkin, at, pose.knee, sockTop);
        between(players.socks, at, sockTop, pose.ankle);
        dummy.position.copy(local(pose.ankle));
        dummy.quaternion.copy(yaw);
        dummy.quaternion.multiply(
          new T.Quaternion().setFromAxisAngle(
            new T.Vector3(1, 0, 0),
            -pose.lift * 0.32 - pose.kick * 0.22,
          ),
        );
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        players.boots.setMatrixAt(at, dummy.matrix);
        players.sole.setMatrixAt(at, dummy.matrix);
        players.laces.setMatrixAt(at, dummy.matrix);
        const { shoulder, elbow, wrist } = playerArmPose(
          side,
          motion,
          bob,
          lean,
        );
        const sleeveEnd = shoulder.clone().lerp(elbow, 0.66);
        jointAt(players.sleeveJoins, shoulder, 0.068);
        between(players.sleeves, at, shoulder, sleeveEnd);
        between(players.upperArms, at, sleeveEnd, elbow);
        jointAt(players.elbows, elbow, 0.043);
        between(players.forearms, at, elbow, wrist);
        const handTip = wrist
          .clone()
          .addScaledVector(wrist.clone().sub(elbow).normalize(), 0.065);
        between(players.hands, at, wrist, handTip);
      }
    }
    for (const item of playerMeshes) item.instanceMatrix.needsUpdate = true;
    players.ball.position.set(frame.ball.x, frame.ball.y, frame.ball.z);
    players.ball.rotation.set(time * 2.1, 0, time * 2.8);
    players.ballShadow.position.set(frame.ball.x, 0.043, frame.ball.z);
    canvas.dataset.possession = String(frame.owner);
    canvas.dataset.playerModel =
      playerRigs.length === 22 ? "skinned-glb" : "anatomical";
    canvas.dataset.playerRig =
      playerRigs.length === 22 ? "davinci-football-v1" : "fixed-length-limbs";
    canvas.dataset.riggedPlayers = String(playerRigs.length);
  }

  let currentAtmosphere = EMPTY_ATMOSPHERE;
  let activeLighting: StadiumEnvironment | null = null;
  function applyLighting(preset: StadiumEnvironment): void {
    if (!daylight || activeLighting === preset) return;
    activeLighting = preset;
    let environment = environmentTextures.get(preset);
    if (!environment) {
      environment = trackTexture(createStadiumEnvironment(preset));
      environmentTextures.set(preset, environment);
    }
    scene.environment = environment;
    scene.background = environment;
    const night = preset === "night";
    const sunset = preset === "sunset";
    const lighting = STADIUM_LIGHTING[preset];
    renderer.toneMappingExposure = lighting.exposure;
    scene.environmentIntensity = lighting.environment;
    hemisphere.color.set(lighting.skyColor);
    hemisphere.groundColor.set(lighting.groundColor);
    hemisphere.intensity = lighting.hemi;
    key.color.set(lighting.sunColor);
    key.intensity = lighting.sun;
    key.position.set(
      lighting.sunPosition[0],
      lighting.sunPosition[1],
      lighting.sunPosition[2],
    );
    key.castShadow = !night;
    fill.color.set(night ? "#e8efff" : "#e6eaf2");
    fill.intensity = lighting.fill;
    for (const light of floodlights) light.intensity = lighting.flood;
    pitchMaterial.emissiveIntensity = lighting.turfEmission;
    canopyBounce.value = lighting.roofBounce;
    canvas.dataset.lightingModel = "linear-hdr-v1";
    canvas.dataset.exposure = lighting.exposure.toFixed(2);
    canvas.dataset.ledIntensity = String(lighting.flood);
    groundMaterial.color.set(night ? "#30333a" : "#a7a8a4");
    membraneMaterial.emissive.set(night ? "#e6d1b1" : "#f1d9b0");
    membraneMaterial.emissiveIntensity = night ? 0.14 : sunset ? 0.24 : 0.12;
    claddingMaterial.emissive.set(night ? "#c9b99e" : "#000000");
    claddingMaterial.emissiveIntensity = night ? 0.055 : 0;
    if (undersideMaterial)
      undersideMaterial.emissiveIntensity = night ? 0.19 : sunset ? 0.29 : 0.08;
    // Slightly warm reflected light under the canopy balances the neutral pitch.
    if (canopyLight)
      canopyLight.visible =
        night &&
        (inspectionView === "exterior" ||
          inspectionView === "plan" ||
          state.exterior);
    for (const board of ledBoardMaterials)
      board.emissiveIntensity = night ? 1.05 : sunset ? 0.65 : 0.08;
    lampHaloGroup.visible = night || sunset;
    concourseGlow.visible = night || sunset;
    scene.fog = night ? new T.FogExp2("#253040", 0.0008) : null;
    if (fixtureGlow) fixtureGlow.emissiveIntensity = night ? 8 : sunset ? 5 : 0;
    glassMaterial.emissive.set(night ? "#dec49a" : "#000000");
    glassMaterial.emissiveIntensity = night ? 0.09 : 0;
    if (exteriorGlass) {
      exteriorGlass.emissive.set("#fff4dc");
      exteriorGlass.emissiveIntensity = night ? 0.8 : sunset ? 0.28 : 0;
    }
    for (const slot of ARCHITECTURE_SLOTS) {
      const model = shells[slot].model;
      if (model) applyImportedLighting(model, slot, preset);
    }
    canvas.dataset.lightingPreset = preset;
    renderer.shadowMap.needsUpdate = true;
  }

  const target = new T.Vector3();
  const destination = new T.Vector3();
  const aim = new T.Vector3();
  const center = new T.Vector3();
  const outward = new T.Vector3();
  let state = INITIAL_SELECTION;
  let active = true;
  let visible = true;
  let width = 1;
  let height = 1;
  let pixelRatioCap = 1.5;
  let raf = 0;
  let previousTime = 0;
  let matchTime = 0;
  let crowdTime = 0;
  let lastDraw = 0;
  let drawnFrames = 0;
  let initialised = false;
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let forceReduced = false;
  let reduced = motionQuery.matches;
  let qualityRequest: StadiumRenderQuality = "auto";
  let adaptiveLow = false;
  let slowFrames = 0;
  let sampleAfter = performance.now() + 2500;
  let submissionMs = 0;
  let lastPresented = 0;
  let presentedInterval = 0;
  let profile = qualityProfile(
    qualityRequest,
    host.clientWidth,
    !!inspectionView,
  );

  let offsets = { ...DEFAULT_CAMERA };
  let desiredFov = camera.fov;
  let roofWanted = false;
  let travel: {
    curve: T.CurvePath<T.Vector3>;
    startQuaternion: T.Quaternion;
    startDistance: number;
    start: number;
    duration: number;
  } | null = null;
  type Shell = {
    source?: string;
    state: ArchitectureAssetState;
    model?: T.Object3D;
    request?: AbortController;
    triangles?: number;
  };
  const shells: Record<ArchitectureSlot, Shell> = {
    canopy: { state: "procedural" },
    facade: { state: "procedural" },
  };
  const shellParents = { canopy: roofGroup, facade: scene };
  const shellFallbacks = { canopy: canopyFallback, facade: facadeFallback };

  const authoredEmission = new WeakMap<T.MeshStandardMaterial, number>();
  function applyImportedLighting(
    model: T.Object3D,
    slot: ArchitectureSlot,
    preset: StadiumEnvironment,
  ) {
    model.traverse((child) => {
      if (!(child instanceof T.Mesh)) return;
      for (const material of Array.isArray(child.material)
        ? child.material
        : [child.material]) {
        if (!(material instanceof T.MeshStandardMaterial)) continue;
        if (slot === "canopy") installCanopyBounce(material);
        if (!authoredEmission.has(material))
          authoredEmission.set(material, material.emissiveIntensity);
        const base = authoredEmission.get(material)!;
        if (material.emissiveMap || material.emissive.getHex() !== 0) {
          const factor =
            slot === "facade"
              ? preset === "night"
                ? 1.65
                : preset === "sunset"
                  ? 0.65
                  : 0.12
              : preset === "night"
                ? 1.1
                : preset === "sunset"
                  ? 1.2
                  : 0.48;
          material.emissiveIntensity = base * factor;
        }
      }
    });
  }
  function publishArchitecture() {
    const status = { canopy: shells.canopy.state, facade: shells.facade.state };
    canvas.dataset.canopyAsset = status.canopy;
    canvas.dataset.facadeAsset = status.facade;
    canvas.dataset.assetTriangles = String(
      (shells.canopy.triangles ?? 0) + (shells.facade.triangles ?? 0),
    );
    reportArchitecture(status);
  }
  function clearShell(slot: ArchitectureSlot) {
    const previous = shells[slot];
    previous.request?.abort();
    if (previous.model) disposeArchitectureModel(previous.model);
    shellFallbacks[slot].visible = true;
    shells[slot] = { state: "procedural" };
    renderer.shadowMap.needsUpdate = true;
  }
  async function loadShell(slot: ArchitectureSlot, shell: Shell, url: string) {
    const controller = new AbortController();
    shell.request = controller;
    const timer = window.setTimeout(() => controller.abort(), 25_000);
    let model: T.Object3D | undefined;
    try {
      const buffer = await fetchArchitectureGlb(url, controller.signal);
      // The loader and Meshopt decoder are loaded only for an optional asset.
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
        import("three/addons/loaders/GLTFLoader.js"),
        import("three/addons/libs/meshopt_decoder.module.js"),
      ]);
      if (controller.signal.aborted || shells[slot] !== shell || !active)
        throw new Error("Architecture request is obsolete.");
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const gltf = await loader.parseAsync(buffer, "");
      model = gltf.scene;
      if (controller.signal.aborted || shells[slot] !== shell || !active)
        throw new Error("Architecture request is obsolete.");
      const triangles = validateArchitectureModel(model, slot);
      model.traverse((child) => {
        if (!(child instanceof T.Mesh)) return;
        for (const material of Array.isArray(child.material)
          ? child.material
          : [child.material]) {
          for (const item of Object.values(material))
            if (item instanceof T.Texture) item.anisotropy = anisotropy;
        }
      });
      applyImportedLighting(model, slot, currentAtmosphere.environment);
      // Atomic replacement: fallback stays visible during fetch/decode.
      shellParents[slot].add(model);
      shell.model = model;
      shell.triangles = triangles;
      shellFallbacks[slot].visible = false;
      shell.state = "ready";
      model = undefined;
      renderer.shadowMap.needsUpdate = true;
    } catch {
      if (model) disposeArchitectureModel(model);
      if (shells[slot] === shell && active) {
        shell.state = "fallback";
        shellFallbacks[slot].visible = true;
      }
    } finally {
      window.clearTimeout(timer);
      if (shells[slot] === shell && active) {
        shell.request = undefined;
        publishArchitecture();
        schedule();
      }
    }
  }
  function setArchitectureAssets(
    assets?: StadiumArchitectureAssets,
    retry = false,
  ) {
    for (const slot of ARCHITECTURE_SLOTS) {
      const source = daylight ? assets?.[slot] : undefined;
      const previous = shells[slot];
      if (
        source === previous.source &&
        !(retry && previous.state === "fallback")
      )
        continue;
      clearShell(slot);
      const shell = shells[slot];
      shell.source = source;
      if (!source) continue;
      const url = architectureAssetUrl(source, window.location.href);
      if (!url) {
        shell.state = "fallback";
        continue;
      }
      shell.state = "loading";
      void loadShell(slot, shell, url);
    }
    publishArchitecture();
    schedule();
  }

  function publishPlayerAsset() {
    canvas.dataset.playerAsset = playerAssetState;
    canvas.dataset.playerAssetTriangles = String(playerAssetTriangles);
    canvas.dataset.riggedPlayers = String(playerRigs.length);
    reportPlayerAsset(playerAssetState);
  }
  function refreshPlayerPose() {
    if (matchGroup.visible)
      drawMatch(
        inspectionView === "player-detail"
          ? PLAYER_REVIEW_TIME
          : inspectionView
            ? 9.6
            : matchTime,
      );
    schedule();
  }
  async function loadPlayerAsset(url: string, controller: AbortController) {
    const timer = window.setTimeout(() => controller.abort(), 25000);
    let model: T.Object3D | undefined;
    try {
      const data = await fetchArchitectureGlb(url, controller.signal, true);
      const [{ GLTFLoader }, { MeshoptDecoder }, { clone }] = await Promise.all(
        [
          import("three/addons/loaders/GLTFLoader.js"),
          import("three/addons/libs/meshopt_decoder.module.js"),
          import("three/addons/utils/SkeletonUtils.js"),
        ],
      );
      if (
        controller.signal.aborted ||
        playerAssetRequest !== controller ||
        !active
      )
        throw new Error("Obsolete player request.");
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      model = (await loader.parseAsync(data, "")).scene;
      if (
        controller.signal.aborted ||
        playerAssetRequest !== controller ||
        !active
      )
        throw new Error("Obsolete player request.");
      const triangles = validateFootballRig(model);
      if (!players) throw new Error("No player renderer.");
      playerTemplate = model;
      model = undefined;
      for (let i = 0; i < 22; i++) {
        const keeper = i % 11 === 0,
          home = i < 11,
          team = keeper ? 2 : home ? 0 : 1;
        const instance = clone(playerTemplate);
        const bones = collectFootballRig(instance);
        instance.traverse((child) => {
          if (!(child instanceof T.SkinnedMesh)) return;
          const tint = (source: T.Material) => {
            const material = source.clone() as T.MeshStandardMaterial;
            switch (source.name) {
              case "Skin":
                material.color.set(skin[(i * 7 + 3) % skin.length]!);
                break;
              case "Hair":
                material.color.set(
                  hairColors[(i * 11 + 2) % hairColors.length]!,
                );
                break;
              case "Jersey":
                material.map = (
                  players.jerseys[team]!.material as T.MeshStandardMaterial
                ).map;
                break;
              case "Shorts":
                material.color.set(
                  keeper ? "#a88a37" : home ? "#1e2e60" : "#273848",
                );
                break;
              case "Socks":
                material.color.set(
                  keeper ? "#c4a742" : home ? "#a82042" : "#e4e5df",
                );
                break;
              case "Boots":
                material.color.set(
                  ["#242934", "#e5e8e4", "#af5d37", "#686c65"][i % 4]!,
                );
                break;
            }
            return material;
          };
          child.material = Array.isArray(child.material)
            ? child.material.map(tint)
            : tint(child.material);
          child.frustumCulled = false;
        });
        matchGroup.add(instance);
        playerRigs.push({ model: instance, bones });
      }
      for (const mesh of playerMeshes)
        mesh.visible =
          mesh === players.shadows || players.numbers.includes(mesh);
      playerAssetTriangles = triangles;
      playerAssetState = "ready";
    } catch {
      if (model) disposeArchitectureModel(model);
      if (playerAssetRequest === controller && active) {
        clearPlayerRig();
        playerAssetState = "fallback";
      }
    } finally {
      window.clearTimeout(timer);
      if (
        playerAssetRequest === controller ||
        (!playerAssetRequest && playerAssetState === "fallback" && active)
      ) {
        playerAssetRequest = undefined;
        publishPlayerAsset();
        refreshPlayerPose();
      }
    }
  }
  function setPlayerAsset(source?: string, retry = false) {
    if (!daylight) source = undefined;
    if (
      source === playerAssetSource &&
      !(retry && playerAssetState === "fallback")
    ) {
      publishPlayerAsset();
      return;
    }
    clearPlayerRig();
    playerAssetSource = source;
    playerAssetState = "procedural";
    if (source) {
      const url = architectureAssetUrl(source, window.location.href);
      if (!url) playerAssetState = "fallback";
      else {
        playerAssetState = "loading";
        const controller = new AbortController();
        playerAssetRequest = controller;
        void loadPlayerAsset(url, controller);
      }
    }
    publishPlayerAsset();
    refreshPlayerPose();
  }

  const travelRotation = new T.Quaternion();
  const travelEndRotation = new T.Quaternion();
  const travelMatrix = new T.Matrix4();
  const travelDirection = new T.Vector3();
  function beginTravel(entering: boolean): void {
    travel = {
      curve: makeSeatTravel(camera.position, destination, entering),
      startQuaternion: camera.quaternion.clone(),
      startDistance: Math.max(1, camera.position.distanceTo(target)),
      start: performance.now(),
      duration: travelDuration(camera.position.distanceTo(destination)),
    };
    canvas.dataset.cameraTravel = "true";
    canvas.dataset.cameraMoving = "true";
    setRoofVisible(false);
  }
  function setRoofVisible(value: boolean): void {
    if (canopyLight)
      canopyLight.visible =
        value &&
        currentAtmosphere.environment === "night" &&
        (inspectionView === "exterior" ||
          inspectionView === "plan" ||
          state.exterior);
    if (roofGroup.visible !== value && daylight)
      renderer.shadowMap.needsUpdate = true;
    roofGroup.visible = value;
  }
  function cancelTravel(snap = false): void {
    if (!travel) return;
    travel = null;
    canvas.dataset.cameraTravel = "false";
    setRoofVisible(roofWanted);
    if (snap) {
      camera.position.copy(destination);
      target.copy(aim);
      camera.fov = desiredFov;
      camera.updateProjectionMatrix();
      camera.lookAt(target);
    }
  }
  function setFov(fov: number, seated = false): void {
    desiredFov = fov;
    camera.near = seated ? 0.15 : 0.8;
    camera.updateProjectionMatrix();
  }
  function publishCamera(): void {
    canvas.dataset.cameraYaw = offsets.yaw.toFixed(3);
    canvas.dataset.cameraPitch = offsets.pitch.toFixed(3);
    canvas.dataset.cameraZoom = offsets.zoom.toFixed(3);
  }
  function fitStadium(
    direction: T.Vector3,
    y: number,
    margin: number,
    includeRoof = true,
  ): void {
    const dir = direction.normalize();
    const right = new T.Vector3(0, 1, 0).cross(dir).normalize();
    const up = dir.clone().cross(right);
    aim.set(0, y, 0);
    const tanV = Math.tan(T.MathUtils.degToRad(desiredFov / 2));
    const tanH = tanV * Math.max(camera.aspect, 0.35);
    let distance = 0;
    const fit = (point: T.Vector3) => {
      const p = point.sub(aim);
      distance = Math.max(
        distance,
        p.dot(dir) + Math.abs(p.dot(right)) / (tanH * margin),
        p.dot(dir) + Math.abs(p.dot(up)) / (tanV * margin),
      );
    };
    for (let i = 0; i < 96; i++) {
      const theta = (i / 96) * TAU;
      fit(bowlPoint(theta, FACADE_DEPTH, -2.4));
      fit(bowlPoint(theta, FACADE_DEPTH, 54));
      if (includeRoof) fit(roofPoint(theta, 1, 0.4));
    }
    destination.copy(aim).addScaledVector(dir, distance);
  }
  function spectatorCamera(seat: StadiumSeat): void {
    destination.copy(seatEyePoint(seat));
    // The target is at pitch level; the selected seat controls the camera
    // origin rather than a visually convenient free-floating viewpoint.
    aim.set(0, T.MathUtils.clamp(4 + (destination.y - 8) * 0.18, 4, 11.5), 0);
    // Preserve a natural sightline on wide displays, but widen the vertical
    // lens modestly on square review captures so more of the pitch is visible.
    const horizontalFov = T.MathUtils.radToDeg(
      2 *
        Math.atan(
          Math.tan(T.MathUtils.degToRad(75 / 2)) / Math.max(camera.aspect, 0.5),
        ),
    );
    const lens = Math.max(62, Math.min(78, horizontalFov));
    setFov(clamp(lens / (inspectionView ? 1 : offsets.zoom), 38, 85), true);
    if (!inspectionView) {
      const look = offsetDirection(aim.clone().sub(destination), offsets);
      aim.copy(destination).add(look);
    }
  }
  function positionCamera(selection: Selection): void {
    if (inspectionView) {
      if (inspectionView === "plan") {
        setFov(48);
        fitStadium(new T.Vector3(0, 1, 0.00001), 24, 0.88);
      } else if (inspectionView === "exterior") {
        setFov(45);
        fitStadium(new T.Vector3(0.85, 0.79, 1), 27, 0.94);
      } else if (inspectionView === "player-detail") {
        const frame = sampleMatchFrame(PLAYER_REVIEW_TIME),
          index = MATCH_SEQUENCE[frame.segment]!.owner;
        const p = frame.players[index]!,
          motion = playerMotion(index, PLAYER_REVIEW_TIME);
        const angle = motion.facing + 0.69;
        const distance = Math.max(3.3, 2.2 / Math.max(camera.aspect, 0.45));
        aim.set(p.x, 0.91, p.z);
        destination.set(
          p.x + Math.sin(angle) * distance,
          1.47,
          p.z + Math.cos(angle) * distance,
        );
        setFov(43, true);
      } else {
        const reviewSeat = REFERENCE_SEATS[inspectionView];
        spectatorCamera(reviewSeat);
        if (inspectionView === "crowd-detail") {
          aim.copy(
            seatPoint(
              reviewSeat.ring,
              reviewSeat.section,
              reviewSeat.row - 2,
              reviewSeat.seat + 3,
            ),
          );
          aim.y += 0.82;
          setFov(56, true);
        }
      }
      return;
    }
    if (selection.stage === "overview") {
      setFov(48);
      if (selection.exterior)
        fitStadium(
          offsetDirection(new T.Vector3(0.78, 0.57, 1), offsets, 0.25, 1.4),
          26,
          0.85 * offsets.zoom,
        );
      else
        fitStadium(
          offsetDirection(new T.Vector3(0.36, 0.95, 1), offsets, 0.25, 1.4),
          22,
          0.91 * offsets.zoom,
          false,
        );
      return;
    }
    if (selection.stage === "section") {
      setFov(51);
      const tier = tierFor(selection.ring);
      const midRow = Math.max(1, Math.round(tier.rows * 0.48));
      const midSeat = Math.max(1, Math.round(tier.cols / 2));
      center.copy(
        seatPoint(selection.ring, selection.section, midRow, midSeat),
      );
      outward.set(center.x, 0, center.z).normalize();
      const radial = Math.hypot(center.x, center.z);
      const backoff = Math.max(84, 75 / Math.max(camera.aspect, 0.45));
      destination.copy(center).addScaledVector(outward, -(radial + backoff));
      destination.y = 68 + selection.ring * 3;
      aim.copy(center).multiplyScalar(0.45);
      aim.y = center.y * 0.6;
      const orbit = offsetDirection(
        destination.clone().sub(aim),
        offsets,
        0.28,
        1.32,
      );
      destination.copy(aim).addScaledVector(orbit, 1 / offsets.zoom);
      // Keep the section camera above the rear tier and outer facade.
      destination.y = Math.max(60, destination.y);
      return;
    }
    spectatorCamera(selection);
  }

  function refreshDetail(): void {
    const detailed = inspectionView
      ? inspectionView !== "plan" &&
        inspectionView !== "exterior" &&
        inspectionView !== "player-detail"
      : state.stage === "view";
    const cameraSeat =
      inspectionView &&
      inspectionView !== "plan" &&
      inspectionView !== "exterior" &&
      inspectionView !== "player-detail"
        ? REFERENCE_SEATS[inspectionView]
        : state;
    const density = daylight ? currentAtmosphere.crowdDensity : 0;
    updateSeatDetail(cameraSeat, detailed, density > 0, profile);
    updateCrowd(density, cameraSeat, detailed, profile);
  }
  function applyShadowQuality() {
    const enabled = daylight && activeLighting !== "night";
    const size = profile.name === "performance" ? 1024 : 2048;
    if (renderer.shadowMap.enabled !== enabled) {
      renderer.shadowMap.enabled = enabled;
      renderer.shadowMap.needsUpdate = enabled;
    }
    if (key.shadow.mapSize.x !== size) {
      key.shadow.map?.dispose();
      key.shadow.map = null;
      key.shadow.mapSize.set(size, size);
      renderer.shadowMap.needsUpdate = enabled;
    }
    canvas.dataset.shadowMapSize = enabled ? String(size) : "0";
  }
  function applyPixelRatio(): void {
    applyShadowQuality();
    const ratio = Math.min(
      window.devicePixelRatio || 1,
      Math.max(
        0.6,
        Math.min(
          profile.pixelRatio,
          Number.isFinite(pixelRatioCap) ? pixelRatioCap : 1.5,
        ),
      ),
    );
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    canvas.dataset.renderQuality = profile.name;
    canvas.dataset.qualityReason =
      qualityRequest !== "auto"
        ? "explicit"
        : adaptiveLow
          ? "adaptive"
          : !inspectionView && width < 600
            ? "compact"
            : "default";
    canvas.dataset.pixelRatio = ratio.toFixed(2);
  }

  function update(
    selection: Selection,
    maxPixelRatio: number,
    accent: string,
    atmosphere: Atmosphere,
    quality: StadiumRenderQuality,
    reduceMotion: boolean,
  ): void {
    const previous = state;
    const wasTravelling = !!travel;
    const enteredSeat =
      selection.stage === "view" &&
      (previous.stage !== "view" || wasTravelling);
    const leftSeat =
      selection.stage !== "view" &&
      (previous.stage === "view" || wasTravelling);
    forceReduced = reduceMotion;
    reduced = forceReduced || motionQuery.matches;
    canvas.dataset.reducedMotion = String(reduced);
    if (reduced || inspectionView) {
      canvas.dataset.animatedSupporters = "0";
      farCrowdMotion.value = 0;
      canvas.dataset.crowdShaderMotion = "false";
    }
    if (qualityRequest !== quality) {
      adaptiveLow = false;
      slowFrames = 0;
      sampleAfter = performance.now() + 2500;
    }
    qualityRequest = quality;
    profile = qualityProfile(
      qualityRequest,
      width,
      !!inspectionView,
      adaptiveLow,
    );
    const cameraChanged = cameraSelectionChanged(previous, selection);
    if (cameraChanged) {
      cancelTravel();
      offsets = { ...DEFAULT_CAMERA };
    }
    state = selection;
    currentAtmosphere = daylight ? atmosphere : EMPTY_ATMOSPHERE;
    applyLighting(currentAtmosphere.environment);
    pixelRatioCap = maxPixelRatio;
    highlight.color.set(accent);
    markerMaterial.color.set(accent);
    for (const deck of deckMeshes) {
      const info = deckInfo.get(deck);
      const isSelected =
        !inspectionView &&
        selection.stage !== "view" &&
        !!info &&
        info.ring === selection.ring &&
        info.section === selection.section;
      deck.material = isSelected ? highlight : concrete;
    }
    const pos = seatPoint(
      selection.ring,
      selection.section,
      selection.row,
      selection.seat,
    );
    markerGroup.position.copy(pos);
    markerGroup.position.y += 1.05;
    markerGroup.visible = !inspectionView && selection.stage === "section";
    selectedChair.visible = markerGroup.visible;
    getSeatMatrix(seatInstanceId(selection), selectedChair.matrix);
    selectedChair.matrix.scale(new T.Vector3(1.035, 1.035, 1.035));
    selectedChair.matrixWorldNeedsUpdate = true;
    roofWanted =
      !!inspectionView ||
      selection.stage === "view" ||
      (selection.stage === "overview" && selection.exterior);
    setRoofVisible(roofWanted && !travel);
    refreshDetail();
    matchGroup.visible =
      daylight &&
      (currentAtmosphere.matchActivity || inspectionView === "player-detail");
    if (matchGroup.visible)
      drawMatch(
        inspectionView === "player-detail"
          ? PLAYER_REVIEW_TIME
          : inspectionView
            ? 9.6
            : matchTime,
      );
    canvas.dataset.players = matchGroup.visible ? "22" : "0";
    canvas.style.cursor = inspectionView ? "default" : "grab";
    positionCamera(selection);
    if (
      !inspectionView &&
      !reduced &&
      initialised &&
      cameraChanged &&
      (enteredSeat || leftSeat)
    ) {
      beginTravel(enteredSeat);
    }
    if (cameraChanged) canvas.dataset.cameraMoving = "true";
    publishCamera();
    applyPixelRatio();
    schedule();
  }

  const acousticForward = new T.Vector3();
  function draw(): void {
    camera.getWorldDirection(acousticForward);
    const acoustics = stadiumAcousticPerspective(
      camera.position,
      acousticForward,
      state.stage === "view",
      roofGroup.visible,
    );
    canvas.dataset.audioPan = acoustics.pan.toFixed(3);
    canvas.dataset.audioWet = acoustics.wet.toFixed(3);
    reportAcoustics(acoustics);
    const start = performance.now();
    const benchmarking =
      !inspectionView &&
      !reduced &&
      state.stage === "view" &&
      canvas.dataset.cameraMoving === "false" &&
      (matchGroup.visible || currentAtmosphere.crowdDensity > 0);
    const benchmarkKey = benchmarking
      ? `${profile.name}:${canvas.width}x${canvas.height}:${currentAtmosphere.environment}:${currentAtmosphere.crowdDensity}:${matchGroup.visible}:${playerAssetState}:${shells.canopy.state}:${shells.facade.state}`
      : "";
    monitor?.before(benchmarkKey, start);
    try {
      renderer.render(scene, camera);
    } catch {
      monitor?.dispose();
      active = false;
      fail();
      return;
    }
    const ended = performance.now();
    monitor?.after(ended, ended - start);
    submissionMs = drawnFrames
      ? submissionMs * 0.85 + (ended - start) * 0.15
      : ended - start;
    if (lastPresented && ended - lastPresented <= 250) {
      const interval = ended - lastPresented;
      presentedInterval = presentedInterval
        ? presentedInterval * 0.85 + interval * 0.15
        : interval;
    } else presentedInterval = 0;
    lastPresented = ended;
    canvas.dataset.submitMs = submissionMs.toFixed(1);
    canvas.dataset.frameIntervalMs = presentedInterval.toFixed(1);
    canvas.dataset.geometries = String(renderer.info.memory.geometries);
    canvas.dataset.textures = String(renderer.info.memory.textures);
    const { triangles, calls } = renderer.info.render;
    canvas.dataset.frames = String(++drawnFrames);
    if (canvas.dataset.triangles !== String(triangles))
      canvas.dataset.triangles = String(triangles);
    if (canvas.dataset.drawCalls !== String(calls))
      canvas.dataset.drawCalls = String(calls);
  }

  function render(time: number): void {
    raf = 0;
    if (!active || !visible || document.hidden) return;
    const elapsed = previousTime ? time - previousTime : 0;
    const delta = elapsed ? Math.min(elapsed / 1000, 0.066) : 0.016;
    previousTime = time;
    if (
      qualityRequest === "auto" &&
      !inspectionView &&
      !reduced &&
      profile.name === "high" &&
      time >= sampleAfter
    ) {
      slowFrames = slowFrameSample(slowFrames, elapsed);
      if (slowFrames >= 18) {
        adaptiveLow = true;
        profile = qualityProfile(qualityRequest, width, false, true);
        refreshDetail();
        applyPixelRatio();
      }
    }
    const blend =
      reduced || inspectionView || !initialised
        ? 1
        : 1 - Math.exp(-4.2 * delta);
    if (travel && !reduced) {
      const progress = clamp((time - travel.start) / travel.duration, 0, 1);
      const u = smooth01(progress);
      camera.position.copy(travel.curve.getPoint(u));
      // Rotate along the shortest quaternion arc instead of interpolating
      // two world targets that can cross the camera during the flight.
      travelMatrix.lookAt(destination, aim, camera.up);
      travelEndRotation.setFromRotationMatrix(travelMatrix);
      travelRotation.copy(travel.startQuaternion).slerp(travelEndRotation, u);
      travelDirection.set(0, 0, -1).applyQuaternion(travelRotation);
      target
        .copy(camera.position)
        .addScaledVector(
          travelDirection,
          T.MathUtils.lerp(
            travel.startDistance,
            destination.distanceTo(aim),
            u,
          ),
        );
      if (progress >= 1) {
        const atDestination =
          camera.position.distanceToSquared(destination) < 0.001;
        cancelTravel(atDestination);
      }
    } else {
      cancelTravel(true);
      camera.position.lerp(destination, blend);
      target.lerp(aim, blend);
    }
    camera.fov = T.MathUtils.lerp(camera.fov, desiredFov, blend);
    if (Math.abs(camera.fov - desiredFov) < 0.05) camera.fov = desiredFov;
    if (camera.position.distanceToSquared(destination) < 0.001 && !travel)
      camera.position.copy(destination);
    if (target.distanceToSquared(aim) < 0.001 && !travel) target.copy(aim);
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    canvas.dataset.cameraPosition = camera.position
      .toArray()
      .map((value) => value.toFixed(3))
      .join(",");
    canvas.dataset.cameraTravel = travel ? "true" : "false";
    canvas.dataset.cameraMoving =
      travel ||
      !camera.position.equals(destination) ||
      !target.equals(aim) ||
      camera.fov !== desiredFov
        ? "true"
        : "false";
    markerGroup.scale.setScalar(
      reduced || inspectionView ? 1 : 1 + Math.sin((time / 1000) * 3.4) * 0.08,
    );
    const moving = canvas.dataset.cameraMoving === "true";
    const animateMatch =
      matchGroup.visible &&
      !reduced &&
      !inspectionView &&
      !(state.stage === "overview" && state.exterior);
    const animateCrowd =
      daylight &&
      currentAtmosphere.crowdDensity > 0 &&
      state.stage === "view" &&
      !reduced &&
      !inspectionView;
    const animate = animateMatch || animateCrowd;
    if (!animate) {
      farCrowdMotion.value = 0;
      canvas.dataset.crowdShaderMotion = "false";
    }
    if (animateMatch) matchTime += delta;
    if (animate) crowdTime += delta;
    if (
      (animate || (markerGroup.visible && !reduced)) &&
      !moving &&
      initialised &&
      time - lastDraw < 1000 / profile.matchFps - 1.5
    ) {
      schedule();
      return;
    }
    if (animateMatch) {
      drawMatch(matchTime);
      canvas.dataset.matchTime = matchTime.toFixed(2);
    }
    if (animate) {
      drawCrowdMotion(crowdTime);
      canvas.dataset.crowdTime = crowdTime.toFixed(2);
    }
    lastDraw = time;
    if (
      !animate &&
      (reduced || inspectionView || !markerGroup.visible) &&
      !moving &&
      initialised
    ) {
      draw();
      previousTime = 0;
      return;
    }
    draw();
    initialised = true;
    if (active && visible && !document.hidden) schedule();
  }

  function schedule(): void {
    if (!active || !visible || document.hidden) return;
    if (raf) return;
    raf = requestAnimationFrame(render);
  }

  function resize(): void {
    width = host.clientWidth;
    height = host.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    slowFrames = 0;
    sampleAfter = performance.now() + 1500;
    const nextProfile = qualityProfile(
      qualityRequest,
      width,
      !!inspectionView,
      adaptiveLow,
    );
    if (profile.name !== nextProfile.name) {
      profile = nextProfile;
      refreshDetail();
    }
    applyPixelRatio();
    renderer.setSize(width, height, false);
    positionCamera(state);
    if (!initialised || reduced) {
      cancelTravel(true);
      camera.fov = desiredFov;
      camera.updateProjectionMatrix();
      camera.position.copy(destination);
      target.copy(aim);
      camera.lookAt(target);
    }
    schedule();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  const intersectionObserver = new IntersectionObserver((entries) => {
    const entry = entries[0];
    visible = !!entry?.isIntersecting;
    if (visible) schedule();
    else {
      cancelAnimationFrame(raf);
      raf = 0;
      previousTime = 0;
      slowFrames = 0;
      sampleAfter = performance.now() + 1500;
      lastPresented = 0;
      monitor?.pause();
    }
  });
  intersectionObserver.observe(host);

  function changeCamera(next: CameraOffsets): void {
    if (inspectionView) return;
    // Keep the active flight when the user looks or zooms mid-transition.
    // The end pose is updated without teleporting the camera.
    offsets = clampCameraOffsets(next, state.stage);
    canvas.dataset.cameraMoving = "true";
    positionCamera(state);
    publishCamera();
    schedule();
  }
  function adjustCamera(action: CameraAction): void {
    const next = { ...offsets };
    if (action === "reset") return changeCamera(DEFAULT_CAMERA);
    if (action === "left") next.yaw += state.stage === "view" ? 0.18 : -0.18;
    if (action === "right") next.yaw += state.stage === "view" ? -0.18 : 0.18;
    if (action === "up") next.pitch -= 0.1;
    if (action === "down") next.pitch += 0.1;
    if (action === "zoom-in") next.zoom *= 1.15;
    if (action === "zoom-out") next.zoom /= 1.15;
    changeCamera(next);
  }
  const pointers = new Map<
    number,
    { x: number; y: number; startX: number; startY: number }
  >();
  let dragging = false;
  let suppressClickUntil = 0;
  function pinchDistance(): number {
    const [a, b] = [...pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }
  function onPointerDown(event: PointerEvent): void {
    if (inspectionView || event.button !== 0) return;
    if (!pointers.size) {
      dragging = false;
      suppressClickUntil = 0;
    }
    pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
    });
    if (pointers.size > 1) dragging = true;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // A pointer may have ended before capture if the browser cancelled it.
    }
  }
  function onPointerMove(event: PointerEvent): void {
    const p = pointers.get(event.pointerId);
    if (!p) return;
    const before = pinchDistance();
    const dx = event.clientX - p.x,
      dy = event.clientY - p.y;
    p.x = event.clientX;
    p.y = event.clientY;
    if (!dragging && Math.hypot(p.x - p.startX, p.y - p.startY) < 5) return;
    dragging = true;
    canvas.style.cursor = "grabbing";
    if (pointers.size >= 2) {
      const after = pinchDistance();
      if (before > 12 && after > 12)
        changeCamera({ ...offsets, zoom: (offsets.zoom * after) / before });
    } else
      changeCamera({
        ...offsets,
        yaw: offsets.yaw + dx * (state.stage === "view" ? 0.006 : -0.006),
        pitch: offsets.pitch + dy * (state.stage === "view" ? -0.006 : 0.006),
      });
  }
  function onPointerEnd(event: PointerEvent): void {
    if (!pointers.delete(event.pointerId)) return;
    if (dragging || event.type === "pointercancel")
      suppressClickUntil = performance.now() + 300;
    if (!pointers.size) {
      dragging = false;
      canvas.style.cursor = inspectionView ? "default" : "grab";
    }
  }
  function onWheel(event: WheelEvent): void {
    if (inspectionView) return;
    event.preventDefault();
    const pixels =
      event.deltaY *
      (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1);
    changeCamera({
      ...offsets,
      zoom: offsets.zoom * Math.exp(-pixels * 0.0015),
    });
  }
  const raycaster = new T.Raycaster();
  const pointer = new T.Vector2();
  function onClick(event: MouseEvent): void {
    if (
      performance.now() < suppressClickUntil ||
      inspectionView ||
      state.stage === "view" ||
      (state.stage === "overview" && state.exterior)
    ) {
      return;
    }
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((event.clientY - rect.top) / rect.height) * 2,
    );
    raycaster.setFromCamera(pointer, camera);
    if (state.stage === "overview") {
      const hits = raycaster.intersectObjects(deckMeshes, false);
      for (const hit of hits) {
        const info = deckInfo.get(hit.object as T.Mesh);
        if (info) {
          pick(info.section, info.ring);
          return;
        }
      }
      return;
    }
    if (state.stage === "section") {
      const hit = raycaster.intersectObjects(pickableSeats, false)[0];
      if (!hit || hit.instanceId === undefined) return;
      const chunk = seatChunkInfo.get(hit.object as T.InstancedMesh);
      if (!chunk) return;
      const decoded = decodeSeatInstance(chunk.offset + hit.instanceId);
      if (!decoded) return;
      pick(decoded.section, decoded.ring, decoded.row, decoded.seat);
    }
  }
  const onContextLost = (event: Event): void => {
    event.preventDefault();
    fail();
  };
  const onMotionChange = (): void => {
    reduced = forceReduced || motionQuery.matches;
    canvas.dataset.reducedMotion = String(reduced);
    if (reduced) {
      canvas.dataset.animatedSupporters = "0";
      farCrowdMotion.value = 0;
      canvas.dataset.crowdShaderMotion = "false";
    }
    schedule();
  };
  const onVisibility = (): void => {
    if (!document.hidden) schedule();
    else {
      cancelAnimationFrame(raf);
      raf = 0;
      previousTime = 0;
      slowFrames = 0;
      sampleAfter = performance.now() + 1500;
      lastPresented = 0;
      monitor?.pause();
    }
  };
  canvas.addEventListener("click", onClick);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerEnd);
  canvas.addEventListener("pointercancel", onPointerEnd);
  canvas.addEventListener("lostpointercapture", onPointerEnd);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("webglcontextlost", onContextLost);
  motionQuery.addEventListener("change", onMotionChange);
  document.addEventListener("visibilitychange", onVisibility);

  resize();
  canvas.dataset.setupMs = (performance.now() - setupStart).toFixed(1);

  return {
    update,
    adjustCamera,
    setArchitectureAssets,
    setPlayerAsset,
    dispose() {
      active = false;
      clearPlayerRig();
      for (const slot of ARCHITECTURE_SLOTS) clearShell(slot);
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      motionQuery.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("click", onClick);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerEnd);
      canvas.removeEventListener("pointercancel", onPointerEnd);
      canvas.removeEventListener("lostpointercapture", onPointerEnd);
      canvas.removeEventListener("wheel", onWheel);
      pointers.clear();
      canvas.removeEventListener("webglcontextlost", onContextLost);
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
      textures.forEach((texture) => texture.dispose());
      instanceMeshes.forEach((instanceMesh) => instanceMesh.dispose());
      key.shadow.map?.dispose();
      monitor?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

export type StadiumAcousticPerspective = {
  pan: number;
  gain: number;
  wet: number;
};
const FLAT_ACOUSTICS: StadiumAcousticPerspective = { pan: 0, gain: 1, wet: 0 };
function stadiumAcousticPerspective(
  position: T.Vector3,
  forward: T.Vector3,
  seated: boolean,
  covered: boolean,
): StadiumAcousticPerspective {
  if (!seated) return { pan: 0, gain: 0.88, wet: 0.09 };
  const supporterEnd = seatPoint(2, 12, 8, 10);
  const towards = supporterEnd.clone().sub(position);
  const distance = towards.length();
  const right = forward
    .clone()
    .cross(new T.Vector3(0, 1, 0))
    .normalize();
  const pan = clamp(towards.normalize().dot(right) * 0.58, -0.58, 0.58);
  return {
    pan,
    gain: 0.76 + 0.24 * Math.exp(-distance / 120),
    wet: covered ? 0.14 + 0.1 * Math.min(1, distance / 180) : 0.07,
  };
}
// Short generated impulse-response filter for an existing recording only.
// No oscillator, music, background audio or media is generated/played.
function createStadiumAcousticGraph(media: HTMLAudioElement) {
  if (typeof window.AudioContext !== "function") return null;
  let context: AudioContext | undefined;
  try {
    context = new window.AudioContext();
    const pan = context.createStereoPanner(),
      dry = context.createGain(),
      wet = context.createGain(),
      output = context.createGain(),
      gate = context.createGain(),
      room = context.createConvolver();
    const length = Math.floor(context.sampleRate * 0.85);
    const impulse = context.createBuffer(2, length, context.sampleRate);
    let seed = 39719;
    for (let channel = 0; channel < 2; channel++) {
      const samples = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
        const noise = ((seed >>> 8) / 16777215) * 2 - 1;
        const t = i / context.sampleRate;
        samples[i] = noise * Math.exp(-t * 7.5) * Math.min(1, t / 0.016) * 0.18;
      }
      const first = Math.floor(
        context.sampleRate * (channel === 0 ? 0.034 : 0.041),
      );
      const second = Math.floor(context.sampleRate * 0.077);
      samples[first] = (samples[first] ?? 0) + 0.27;
      samples[second] = (samples[second] ?? 0) + 0.13;
    }
    room.buffer = impulse;
    dry.gain.value = 1;
    wet.gain.value = 0;
    output.gain.value = 1;
    gate.gain.value = 0;
    pan.connect(dry);
    pan.connect(room);
    dry.connect(output);
    room.connect(wet);
    wet.connect(output);
    output.connect(gate);
    gate.connect(context.destination);
    // Create the media source last so browsers without the required effects
    // keep ordinary HTMLAudio playback instead of a partially connected graph.
    const source = context.createMediaElementSource(media);
    source.connect(pan);
    const audioContext = context;
    let last = FLAT_ACOUSTICS;
    return {
      resume() {
        gate.gain.setValueAtTime(1, audioContext.currentTime);
        void audioContext.resume().catch(() => {});
      },
      mute() {
        gate.gain.setValueAtTime(0, audioContext.currentTime);
      },
      apply(mix: StadiumAcousticPerspective) {
        if (
          Math.abs(last.pan - mix.pan) < 0.004 &&
          Math.abs(last.gain - mix.gain) < 0.004 &&
          Math.abs(last.wet - mix.wet) < 0.004
        )
          return;
        last = mix;
        const at = audioContext.currentTime;
        pan.pan.setTargetAtTime(mix.pan, at, 0.085);
        dry.gain.setTargetAtTime(1 - mix.wet * 0.5, at, 0.12);
        wet.gain.setTargetAtTime(mix.wet, at, 0.12);
        output.gain.setTargetAtTime(mix.gain, at, 0.12);
      },
      dispose() {
        source.disconnect();
        pan.disconnect();
        dry.disconnect();
        room.disconnect();
        wet.disconnect();
        output.disconnect();
        gate.disconnect();
        void audioContext.close().catch(() => {});
      },
    };
  } catch {
    if (context) void context.close().catch(() => {});
    return null;
  }
}

function normalizeAudioVolume(value: number): number {
  return Number.isFinite(value) ? clamp(value, 0, 1) : 0.55;
}
function recordingUrl(source: string, pageUrl: string): string | null {
  try {
    const url = new URL(source, pageUrl),
      page = new URL(pageUrl);
    return (url.protocol === "blob:" && url.origin === page.origin) ||
      (["http:", "https:"].includes(url.protocol) && url.origin === page.origin)
      ? url.href
      : null;
  } catch {
    return null;
  }
}
// User-supplied recorded material only. The player never synthesizes sound,
// fetches an external track, or starts playback without a user gesture.
function createRecordingPlayer(
  source: string,
  notify: (status: RecordingStatus) => void,
  spatialInitial = false,
): RecordingPlayer | null {
  const url = recordingUrl(source, window.location.href);
  if (!url) return null;
  const media = new Audio();
  media.preload = "none";
  media.src = url;
  media.volume = 0;
  let graph: ReturnType<typeof createStadiumAcousticGraph> = null;
  let attemptedGraph = false,
    spatial = spatialInitial,
    perspective = FLAT_ACOUSTICS;
  function applyAcoustics() {
    graph?.apply(spatial ? perspective : FLAT_ACOUSTICS);
  }
  let wanted = false,
    disposed = false,
    generation = 0,
    desired = 0.55,
    fadeTimer: number | null = null;
  function cancelFade() {
    if (fadeTimer !== null) window.clearInterval(fadeTimer);
    fadeTimer = null;
  }
  function fade(target: number, pause = false) {
    cancelFade();
    const start = media.volume,
      began = performance.now();
    const step = () => {
      const t = clamp((performance.now() - began) / 320, 0, 1);
      media.volume = T.MathUtils.lerp(start, target, smooth01(t));
      if (t >= 1) {
        cancelFade();
        if (pause && !wanted) {
          media.pause();
          graph?.mute();
        }
      }
    };
    fadeTimer = window.setInterval(step, 25);
    step();
  }
  const ended = () => {
    wanted = false;
    generation++;
    cancelFade();
    notify("off");
  };
  const error = () => {
    wanted = false;
    generation++;
    cancelFade();
    media.pause();
    graph?.mute();
    notify("error");
  };
  media.addEventListener("ended", ended);
  media.addEventListener("error", error);
  return {
    start(volume) {
      if (disposed) return;
      wanted = true;
      if (!attemptedGraph) {
        attemptedGraph = true;
        graph = createStadiumAcousticGraph(media);
      }
      graph?.resume();
      applyAcoustics();
      desired = normalizeAudioVolume(volume);
      cancelFade();
      const token = ++generation;
      if (media.paused) media.volume = 0;
      notify("loading");
      void media
        .play()
        .then(() => {
          if (disposed || token !== generation || !wanted) {
            if (!wanted || disposed) media.pause();
            return;
          }
          fade(desired);
          notify("on");
        })
        .catch(() => {
          if (!disposed && token === generation && wanted) error();
        });
    },
    stop(immediate = false) {
      wanted = false;
      generation++;
      notify("off");
      if (immediate || media.paused) {
        cancelFade();
        media.pause();
        media.volume = 0;
        graph?.mute();
      } else fade(0, true);
    },
    setVolume(volume) {
      desired = normalizeAudioVolume(volume);
      if (wanted && !media.paused) fade(desired);
    },
    setLoop(loop) {
      media.loop = loop;
    },
    setSpatial(enabled) {
      spatial = enabled;
      applyAcoustics();
    },
    setPerspective(next) {
      perspective = next;
      applyAcoustics();
    },
    dispose() {
      if (disposed) return;
      wanted = false;
      disposed = true;
      generation++;
      cancelFade();
      media.removeEventListener("ended", ended);
      media.removeEventListener("error", error);
      media.pause();
      media.removeAttribute("src");
      media.load();
      graph?.dispose();
      graph = null;
    },
  };
}

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        d="M4 9.5h3.2L12 5.8v12.4L7.2 14.5H4z"
        fill="currentColor"
        stroke="none"
      />
      {on ? (
        <>
          <path d="M15.2 8.6a5 5 0 0 1 0 6.8" />
          <path d="M17.8 6a8.5 8.5 0 0 1 0 12" />
        </>
      ) : (
        <path d="m15.5 9.2 5 5.6m0-5.6-5 5.6" />
      )}
    </svg>
  );
}

export function StadiumSeatExplorer({
  inspectionView,
  appearance = "daylight",
  architectureAssets,
  onArchitectureStatusChange,
  playerAsset,
  onPlayerAssetStatusChange,
  initialEnvironment = "daylight",
  initialCrowdDensity = 0,
  initialMatchActivity = false,
  venue = "Spotify Camp Nou",
  accent = "#edbb00",
  audio = false,
  audioSrc,
  audioLabel = "Stadium anthem",
  allowAudioUpload = false,
  audioVolume = 0.55,
  audioLoop = false,
  audioSpatial = false,
  className = "",
  style,
  maxPixelRatio = 1.5,
  quality = "auto",
  performanceDiagnostics = false,
  reduceMotion = false,
  staticPreview = false,
  initialSeat,
  initialStage = "overview",
  unavailableSeats,
  tierPriceLabels,
  onSelectionChange,
  onConfirm,
}: StadiumSeatExplorerProps) {
  const [selection, setSelection] = useState<Selection>(() =>
    initialSelection(initialSeat, initialStage),
  );
  const [confirmedLocal, setConfirmed] = useState(false);
  const confirmedRef = useRef(false);
  const unavailable = useMemo(
    () => unavailableSeatIds(unavailableSeats),
    [unavailableSeats],
  );
  const isUnavailable = unavailable.has(seatInstanceId(selection));
  const confirmed = confirmedLocal && !isUnavailable;
  const selectionCallback = useRef(onSelectionChange);
  const reportedSeatId = useRef<number | null>(null);
  selectionCallback.current = onSelectionChange;
  const [fallback, setFallback] = useState(false);
  const [architectureStatus, setArchitectureStatus] =
    useState<StadiumArchitectureStatus>({
      canopy: "procedural",
      facade: "procedural",
    });
  const architectureCallback = useRef(onArchitectureStatusChange);
  architectureCallback.current = onArchitectureStatusChange;
  const architectureRef = useRef(architectureAssets);
  architectureRef.current = architectureAssets;
  const requestedCanopy = architectureAssets?.canopy;
  const requestedFacade = architectureAssets?.facade;
  const [playerStatus, setPlayerStatus] =
    useState<StadiumPlayerAssetStatus>("procedural");
  const playerAssetRef = useRef(playerAsset);
  const playerStatusCallback = useRef(onPlayerAssetStatusChange);
  playerStatusCallback.current = onPlayerAssetStatusChange;
  const staticMode = fallback || staticPreview;
  const controlId = useId();
  const [recordingStatus, setRecordingStatus] =
    useState<RecordingStatus>("off");
  const [recording, setRecording] = useState<{
    url: string;
    name: string;
  } | null>(null);
  const [volume, setVolume] = useState(() => normalizeAudioVolume(audioVolume));
  const [loopRecording, setLoopRecording] = useState(audioLoop);
  const [spatialRecording, setSpatialRecording] = useState(audioSpatial);
  const acousticRef = useRef<StadiumAcousticPerspective>(FLAT_ACOUSTICS);
  const recordingSource = recording?.url ?? audioSrc;
  const soundOn = recordingStatus === "on" || recordingStatus === "loading";
  const [atmosphere, setAtmosphere] = useState<Atmosphere>(() => ({
    environment: initialEnvironment,
    crowdDensity: normalizeCrowdDensity(initialCrowdDensity),
    matchActivity: initialMatchActivity,
  }));
  const displayedAtmosphere =
    appearance === "clay" ? EMPTY_ATMOSPHERE : atmosphere;
  const requestedPlayerAsset =
    appearance !== "clay" &&
    (displayedAtmosphere.matchActivity || inspectionView === "player-detail")
      ? playerAsset
      : undefined;
  playerAssetRef.current = requestedPlayerAsset;
  const hostRef = useRef<HTMLDivElement>(null);
  const seatMapRef = useRef<HTMLDivElement>(null);
  const focusSeatMap = useRef(false);
  const panelHeadingRef = useRef<HTMLHeadingElement>(null);
  const focusPanel = useRef(false);
  const cameraToolsRef = useRef<HTMLDetailsElement>(null);
  const atmosphereToolsRef = useRef<HTMLDetailsElement>(null);
  const engineRef = useRef<ArenaHandle | null>(null);
  const audioRef = useRef<RecordingPlayer | null>(null);
  const audioToolsRef = useRef<HTMLDetailsElement>(null);
  const audioUploadRef = useRef<HTMLInputElement>(null);
  const fileUrlRef = useRef<string | null>(null);
  // Keep the latest committed options available when an offscreen instance
  // first becomes visible; no scene rebuild is needed for routine prop changes.
  const arenaOptionsRef = useRef<Parameters<ArenaHandle["update"]>>([
    selection,
    maxPixelRatio,
    accent,
    displayedAtmosphere,
    quality,
    reduceMotion,
  ]);
  arenaOptionsRef.current = [
    selection,
    maxPixelRatio,
    accent,
    displayedAtmosphere,
    quality,
    reduceMotion,
  ];

  const { stage, ring, section, row, seat, exterior } = selection;
  const tier = tierFor(ring);
  const standIndex = standIndexForSection(section);
  const standLabel = STAND_LABELS[standIndex] ?? "Stand";
  const sectionId = sectionIdFor(ring, section);
  function priceLabel(item: Tier): string {
    return tierPriceLabels?.[item.ring as 1 | 2 | 3] ?? `€${item.price}`;
  }
  useEffect(() => {
    const value = { ring, section, row, seat };
    const id = seatInstanceId(value);
    if (reportedSeatId.current === id) return;
    reportedSeatId.current = id;
    selectionCallback.current?.(value);
  }, [ring, section, row, seat]);
  useEffect(() => {
    if (isUnavailable) {
      confirmedRef.current = false;
      setConfirmed(false);
    }
  }, [isUnavailable]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || staticMode) return;
    let arena: ArenaHandle | null = null;
    let cancelled = false;
    host.dataset.renderState = "waiting";
    function initialise() {
      if (cancelled || arena || !host) return;
      try {
        arena = createArena(
          host,
          (pickedSection, pickedRing, pickedRow, pickedSeat) => {
            confirmedRef.current = false;
            setConfirmed(false);
            focusPanel.current = true;
            setSelection((current) => {
              if (
                pickedRow !== undefined &&
                pickedSeat !== undefined &&
                pickedRing !== undefined
              ) {
                return {
                  ...current,
                  ring: pickedRing,
                  section: pickedSection,
                  row: pickedRow,
                  seat: pickedSeat,
                  stage: "view",
                  exterior: false,
                };
              }
              return {
                ...current,
                ring: pickedRing ?? current.ring,
                row: Math.min(
                  current.row,
                  tierFor(pickedRing ?? current.ring).rows,
                ),
                seat: Math.min(
                  current.seat,
                  tierFor(pickedRing ?? current.ring).cols,
                ),
                section: pickedSection,
                stage: "section",
                exterior: false,
              };
            });
          },
          () => setFallback(true),
          arenaOptionsRef.current[2],
          inspectionView,
          appearance,
          (status) => {
            if (cancelled) return;
            setArchitectureStatus(status);
            architectureCallback.current?.(status);
          },
          (status) => {
            if (cancelled) return;
            setPlayerStatus(status);
            playerStatusCallback.current?.(status);
          },
          (perspective) => {
            acousticRef.current = perspective;
            audioRef.current?.setPerspective(perspective);
          },
          performanceDiagnostics,
        );
        arena.update(...arenaOptionsRef.current);
        engineRef.current = arena;
        arena.setArchitectureAssets(architectureRef.current);
        arena.setPlayerAsset(playerAssetRef.current);
        host.dataset.renderState = "ready";
      } catch {
        arena?.dispose();
        arena = null;
        host.replaceChildren();
        host.dataset.renderState = "failed";
        setFallback(true);
      }
    }
    // Do not allocate a WebGL context or build 89k seat matrices for a
    // below-the-fold or hidden explorer until it actually enters view.
    const observer = new IntersectionObserver((entries) => {
      if (
        !entries.some(
          (entry) => entry.isIntersecting && entry.intersectionRatio > 0,
        )
      )
        return;
      observer.disconnect();
      initialise();
    });
    observer.observe(host);
    return () => {
      cancelled = true;
      observer.disconnect();
      engineRef.current = null;
      arena?.dispose();
      delete host.dataset.renderState;
    };
  }, [staticMode, inspectionView, appearance, performanceDiagnostics]);

  useEffect(() => {
    engineRef.current?.setArchitectureAssets({
      canopy: requestedCanopy,
      facade: requestedFacade,
    });
  }, [requestedCanopy, requestedFacade]);
  useEffect(() => {
    engineRef.current?.setPlayerAsset(requestedPlayerAsset);
  }, [requestedPlayerAsset]);

  useEffect(() => {
    try {
      engineRef.current?.update(
        selection,
        maxPixelRatio,
        accent,
        displayedAtmosphere,
        quality,
        reduceMotion,
      );
    } catch {
      setFallback(true);
    }
  }, [
    selection,
    maxPixelRatio,
    accent,
    staticMode,
    quality,
    reduceMotion,
    inspectionView,
    appearance,
    displayedAtmosphere,
  ]);

  useEffect(() => {
    const map = seatMapRef.current;
    const selected = map?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!map || !selected) return;
    if (focusSeatMap.current) {
      focusSeatMap.current = false;
      selected.focus({ preventScroll: true });
    }
    const bounds = map.getBoundingClientRect();
    const cell = selected.getBoundingClientRect();
    if (cell.left < bounds.left + 35 || cell.right > bounds.right - 7)
      map.scrollLeft +=
        cell.left + cell.width / 2 - bounds.left - bounds.width / 2;
  }, [stage, ring, section, row, seat]);

  useEffect(() => {
    if (!focusPanel.current) return;
    focusPanel.current = false;
    panelHeadingRef.current?.focus();
    if (cameraToolsRef.current) cameraToolsRef.current.open = false;
    if (atmosphereToolsRef.current) atmosphereToolsRef.current.open = false;
    if (audioToolsRef.current) audioToolsRef.current.open = false;
  }, [stage, confirmed]);

  useEffect(() => {
    setVolume(normalizeAudioVolume(audioVolume));
  }, [audioVolume]);
  useEffect(() => {
    audioRef.current?.setVolume(volume);
  }, [volume]);
  useEffect(() => {
    setLoopRecording(audioLoop);
  }, [audioLoop]);
  useEffect(() => {
    audioRef.current?.setLoop(loopRecording);
  }, [loopRecording]);
  useEffect(() => setSpatialRecording(audioSpatial), [audioSpatial]);
  useEffect(
    () => audioRef.current?.setSpatial(spatialRecording),
    [spatialRecording],
  );
  useEffect(() => {
    setRecordingStatus("off");
    return () => {
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, [recordingSource, audio]);
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) audioRef.current?.stop(true);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
      fileUrlRef.current = null;
    };
  }, []);

  function updateSelection(next: Partial<Selection>): void {
    confirmedRef.current = false;
    setConfirmed(false);
    setSelection((current) => ({
      ...current,
      ...next,
      exterior: next.exterior ?? false,
    }));
  }

  function toggleSound(): void {
    if (!audio || !recordingSource) return;
    if (soundOn) {
      audioRef.current?.stop();
      return;
    }
    if (!audioRef.current)
      audioRef.current = createRecordingPlayer(
        recordingSource,
        setRecordingStatus,
        spatialRecording,
      );
    if (!audioRef.current) {
      setRecordingStatus("error");
      return;
    }
    audioRef.current.setLoop(loopRecording);
    audioRef.current.setSpatial(spatialRecording);
    audioRef.current.setPerspective(
      engineRef.current
        ? acousticRef.current
        : stadiumAcousticPerspective(
            seatEyePoint(selection),
            new T.Vector3().sub(seatEyePoint(selection)),
            stage === "view",
            true,
          ),
    );
    audioRef.current.start(volume);
  }
  function selectRecording(file: File | undefined): void {
    if (!file) return;
    if (
      !file.type.startsWith("audio/") &&
      !/\.(mp3|wav|m4a|aac|ogg|flac|opus)$/i.test(file.name)
    ) {
      setRecordingStatus("error");
      return;
    }
    audioRef.current?.dispose();
    audioRef.current = null;
    if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
    const url = URL.createObjectURL(file);
    fileUrlRef.current = url;
    setRecording({ url, name: file.name });
    setRecordingStatus("off");
  }
  function clearRecording(): void {
    audioRef.current?.dispose();
    audioRef.current = null;
    if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current);
    fileUrlRef.current = null;
    setRecording(null);
    setRecordingStatus("off");
    if (audioUploadRef.current) audioUploadRef.current.value = "";
  }

  function changeTier(nextRing: number): void {
    const nextTier = tierFor(nextRing);
    updateSelection({
      ring: nextRing,
      row: Math.min(row, nextTier.rows),
      seat: Math.min(seat, nextTier.cols),
    });
  }

  function chooseStand(index: number): void {
    const sections = STAND_SECTIONS[index];
    if (!sections) return;
    const middleSection = sections[Math.floor(sections.length / 2)];
    if (middleSection === undefined) return;
    updateSelection({ section: middleSection });
  }

  function handleStageAction(): void {
    focusPanel.current = true;
    if (stage === "overview") {
      updateSelection({ stage: "section" });
      return;
    }
    if (stage === "section") {
      updateSelection({ stage: "view" });
      return;
    }
    if (confirmedRef.current || isUnavailable) return;
    confirmedRef.current = true;
    setConfirmed(true);
    onConfirm?.({ ring, section, row, seat });
  }

  // Only exposed on fixed review cameras. Captures the actual WebGL frame
  // without UI chrome; no screenshot library or runtime network calls.
  function saveInspection(): void {
    const canvas = hostRef.current?.querySelector("canvas");
    if (!canvas || !inspectionView) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const mode =
        appearance === "clay" ? "clay" : displayedAtmosphere.environment;
      const crowd =
        displayedAtmosphere.crowdDensity > 0
          ? `-crowd${Math.round(displayedAtmosphere.crowdDensity * 100)}`
          : "";
      const match = displayedAtmosphere.matchActivity ? "-match" : "";
      link.download = `stadium-${mode}${crowd}${match}-${inspectionView}.png`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    }, "image/png");
  }

  function handleBack(): void {
    focusPanel.current = true;
    if (stage === "view") {
      updateSelection({ stage: "section" });
      return;
    }
    updateSelection({ stage: "overview" });
  }

  function handleSeatKey(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    r: number,
    c: number,
  ): void {
    const next = nearbySeatKey(r, c, tier, event.key);
    if (!next) return;
    event.preventDefault();
    if (next.row === row && next.seat === seat) return;
    focusSeatMap.current = true;
    updateSelection(next);
  }

  function handleCameraKey(event: ReactKeyboardEvent<HTMLElement>): void {
    if (!cameraToolsRef.current?.open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      const details = cameraToolsRef.current;
      if (details) {
        details.open = false;
        details.querySelector("summary")?.focus();
      }
      return;
    }
    const keys: Record<string, CameraAction> = {
      ArrowLeft: "left",
      ArrowRight: "right",
      ArrowUp: "up",
      ArrowDown: "down",
      "+": "zoom-in",
      "=": "zoom-in",
      "-": "zoom-out",
      Home: "reset",
    };
    const action = keys[event.key];
    if (!action) return;
    event.preventDefault();
    engineRef.current?.adjustCamera(action);
  }

  const sceneName: ArenaScene =
    stage === "overview" ? (exterior ? "exterior" : "overview") : stage;
  const headingText =
    stage === "overview"
      ? "Choose your seat"
      : stage === "section"
        ? "Find your seat"
        : confirmed
          ? "Seat confirmed"
          : staticMode
            ? "Review your seat"
            : "Your sightline";
  const subText =
    stage === "overview"
      ? exterior
        ? "The new roof wraps a three-tier bowl. Pick a stand to step inside."
        : "Explore the completed-stadium concept. Seat IDs and prices are illustrative."
      : stage === "section"
        ? `${standLabel} stand · Section ${sectionId} · ${tier.label} tier`
        : `${standLabel} stand · Section ${sectionId} · Row ${row} · Seat ${seat}`;
  const actionLabel =
    stage === "overview"
      ? "Explore section"
      : stage === "section"
        ? staticMode
          ? "Review seat"
          : "Preview sightline"
        : confirmed
          ? "Confirmed"
          : isUnavailable
            ? "Seat unavailable"
            : "Confirm seat";
  const actionSymbol = confirmed ? "✓" : "→";
  const captionText =
    stage === "overview"
      ? exterior
        ? `${venue} · Exterior roof view`
        : `${venue} · Bowl interior`
      : stage === "section"
        ? `Section ${sectionId} · ${standLabel}`
        : `View from seat ${seat}`;
  const liveText = `${tier.label} tier, ${standLabel} stand, section ${sectionId}, row ${row}, seat ${seat}${confirmed ? ", confirmed" : isUnavailable ? ", unavailable" : ""}`;

  return (
    <section
      className={`dv-stadium ${className}`.trim()}
      aria-label={
        inspectionView
          ? `${venue} architectural inspection: ${inspectionView}`
          : `${venue} seat explorer`
      }
      style={{ "--st-accent": accent, ...style } as CSSProperties}
      data-scene={sceneName}
      data-inspection={inspectionView}
      data-appearance={appearance}
      data-environment={displayedAtmosphere.environment}
      data-crowd={displayedAtmosphere.crowdDensity}
      data-match={displayedAtmosphere.matchActivity}
      data-player-asset={staticMode ? "procedural" : playerStatus}
      data-static={staticMode ? "true" : "false"}
      data-quality={quality}
      data-canopy-asset={
        staticMode || appearance === "clay"
          ? "procedural"
          : architectureStatus.canopy
      }
      data-facade-asset={
        staticMode || appearance === "clay"
          ? "procedural"
          : architectureStatus.facade
      }
      data-audio-enabled={audio}
      data-audio-state={recordingStatus}
      data-audio-spatial={spatialRecording}
      data-seat-available={!isUnavailable}
    >
      <style>{`
        .dv-stadium{
          --st-panel:#f4f0e7;
          --st-ink:#17202b;
          --st-muted:#62686f;
          --st-line:rgba(22,33,44,.15);
          container-type:inline-size;
          position:relative;
          isolation:isolate;
          width:100%;
          height:100%;
          min-height:560px;
          overflow:hidden;
          border-radius:inherit;
          background:#050b17;
          color:#f5f0e6;
          font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;
        }
        .dv-stadium *,.dv-stadium *::before,.dv-stadium *::after{box-sizing:border-box}
        .dv-stadium button,.dv-stadium select{font:inherit}
        .dv-stadium h2,.dv-stadium h3,.dv-stadium p{margin:0}
        .dv-stadium .st-layout{
          display:grid;
          grid-template-columns:minmax(0,1fr) clamp(300px,31%,372px);
          width:100%;
          height:100%;
          min-height:inherit;
          overflow:hidden;
        }
        .dv-stadium[data-inspection] .st-layout{grid-template-columns:1fr;grid-template-rows:1fr}
        .dv-stadium[data-inspection] .st-panel,.dv-stadium[data-inspection] .st-heading,.dv-stadium[data-inspection] .st-tools,.dv-stadium[data-inspection] .st-caption{display:none}
        .dv-stadium .st-inspection-save{position:absolute;right:16px;bottom:16px;z-index:4}
        .dv-stadium .st-stage{
          position:relative;
          min-width:0;
          min-height:0;
          overflow:hidden;
          background:#32363a;
        }
        .dv-stadium .st-asset-status{
          position:absolute;z-index:3;bottom:clamp(54px,8cqw,76px);left:12px;max-width:calc(100% - 24px);
          display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;padding:7px 10px;border-radius:9px;
          background:rgba(8,14,26,.89);color:#edf0f5;font-size:11px;pointer-events:none;
        }
        .dv-stadium .st-asset-retry{pointer-events:auto;background:transparent;color:#f9d45d;border:0;cursor:pointer;font-size:11px;text-decoration:underline;padding:1px 2px}
        .dv-stadium .st-host{
          position:absolute;
          inset:0;
        }
        .dv-stadium .st-host canvas{
          display:block;
          width:100%;
          height:100%;
          touch-action:pan-y;
          outline:none;
        }
        .dv-stadium[data-appearance="daylight"] .st-stage{background:#b8d4e8}
        .dv-stadium[data-appearance="daylight"] .st-heading{color:#182a3b;text-shadow:0 1px 12px rgba(255,255,255,.85)}
        .dv-stadium[data-appearance="daylight"] .st-heading h2{color:#15283d}
        .dv-stadium[data-appearance="daylight"] .st-kicker{color:#6c2032}
        .dv-stadium[data-environment="night"] .st-stage{background:#0b172a}
        .dv-stadium[data-environment="night"] .st-heading{text-shadow:0 2px 12px rgba(0,0,0,.65)}
        .dv-stadium[data-environment="night"] .st-heading h2{color:#f8f3ec}
        .dv-stadium[data-environment="night"] .st-kicker{color:#f0d590}
        .dv-stadium[data-appearance="daylight"][data-environment="night"]:is([data-scene="section"],[data-scene="view"]) .st-heading{
          background:rgba(10,20,38,.86);
          box-shadow:0 4px 18px rgba(0,0,0,.18);
        }
        .dv-stadium[data-appearance="daylight"]:is([data-scene="section"],[data-scene="view"]) .st-heading{
          background:rgba(248,249,246,.94);
          border-radius:12px;
          padding:9px 13px 11px;
          box-shadow:0 4px 18px rgba(15,27,40,.12);
          text-shadow:none;
        }
        .dv-stadium .st-heading{
          position:absolute;
          z-index:2;
          left:clamp(18px,2.8cqw,36px);
          top:clamp(18px,2.6cqw,32px);
          max-width:min(66%,430px);
          pointer-events:none;
          text-shadow:0 2px 18px rgba(2,8,17,.85);
        }
        .dv-stadium .st-kicker{
          display:inline-flex;
          align-items:center;
          gap:8px;
          color:var(--st-accent);
          font-size:10px;
          font-weight:750;
          letter-spacing:.16em;
          line-height:1;
          text-transform:uppercase;
        }
        .dv-stadium .st-kicker::before{
          content:"";
          width:16px;
          height:2px;
          border-radius:2px;
          background:currentColor;
        }
        .dv-stadium .st-heading h2{
          margin-top:9px;
          color:#f8f3e8;
          font-family:ui-serif,Georgia,"Times New Roman",serif;
          font-size:clamp(25px,3.4cqw,44px);
          font-weight:500;
          letter-spacing:-.04em;
          line-height:1.02;
        }
        .dv-stadium .st-tools{
          position:absolute;
          z-index:3;
          top:clamp(12px,1.8cqw,22px);
          right:clamp(12px,1.8cqw,22px);
          display:flex;
          flex-wrap:wrap;
          justify-content:flex-end;
          gap:6px;
          max-width:78%;
        }
        .dv-stadium .st-tool{
          display:inline-flex;
          align-items:center;
          justify-content:center;
          gap:6px;
          height:34px;
          padding:0 12px;
          border:1px solid rgba(255,255,255,.14);
          border-radius:999px;
          background:rgba(7,14,27,.68);
          color:#f3ede1;
          font-size:12px;
          font-weight:650;
          line-height:1;
          letter-spacing:.01em;
          white-space:nowrap;
          cursor:pointer;
          backdrop-filter:blur(10px);
          -webkit-backdrop-filter:blur(10px);
          transition:background .18s ease,border-color .18s ease,color .18s ease,transform .18s ease;
        }
        .dv-stadium .st-atmosphere,.dv-stadium .st-audio{position:relative}
        .dv-stadium .st-audio summary{list-style:none}
        .dv-stadium .st-audio summary::-webkit-details-marker{display:none}
        .dv-stadium .st-audio :is(summary,button,input):focus-visible{outline:2px solid var(--st-accent);outline-offset:2px}
        .dv-stadium .st-audio-panel{width:min(255px,calc(100cqw - 24px))}
        .dv-stadium .st-audio-panel .st-audio-name{font-size:12px;line-height:1.4;color:#f5f0e7;overflow-wrap:anywhere}
        .dv-stadium .st-audio-panel button{height:34px;border:1px solid #41516a;border-radius:7px;background:#1c2a40;color:#f8f5ef;font-size:12px;font-weight:650;cursor:pointer;padding:0 8px}
        .dv-stadium .st-audio-panel button:disabled{opacity:.5;cursor:not-allowed}
        .dv-stadium .st-audio-panel .st-audio-play:not(:disabled){background:var(--st-accent);color:#14191e;border-color:var(--st-accent)}
        .dv-stadium .st-audio-panel input[type="range"]{width:100%;accent-color:var(--st-accent);margin:0}
        .dv-stadium .st-audio-panel .st-audio-volume{display:flex;justify-content:space-between;align-items:center}
        .dv-stadium .st-audio-panel .st-audio-error{color:#f8bdad;font-size:11px;line-height:1.4}
        .dv-stadium .st-audio-panel .st-audio-clear{background:transparent}
        .dv-stadium .st-audio[open] summary{background:#172435;border-color:rgba(255,255,255,.32)}
        .dv-stadium .st-audio summary[data-playing="true"]{color:#181911;background:var(--st-accent);border-color:var(--st-accent)}
        .dv-stadium .st-atmosphere summary{list-style:none}
        .dv-stadium .st-atmosphere summary::-webkit-details-marker{display:none}
        .dv-stadium .st-atmosphere :is(summary,select,input):focus-visible{outline:2px solid var(--st-accent);outline-offset:2px}
        .dv-stadium .st-atmosphere[open] summary{background:#172435;border-color:rgba(255,255,255,.32)}
        .dv-stadium .st-atmosphere-panel{
          position:absolute;
          right:0;
          top:calc(100% + 8px);
          width:min(242px,calc(100cqw - 24px));
          padding:15px;
          border:1px solid rgba(255,255,255,.15);
          border-radius:14px;
          background:rgba(13,23,38,.97);
          box-shadow:0 16px 34px rgba(0,0,0,.24);
          color:#f5f0e7;
          display:grid;
          gap:11px;
        }
        .dv-stadium .st-atmosphere-panel label{display:grid;gap:5px;font-size:11px;font-weight:650;color:#c5ced9}
        .dv-stadium .st-atmosphere-panel select{
          width:100%;height:34px;padding:0 8px;border:1px solid #41516a;border-radius:7px;
          color:#f8f5ef;background:#1c2a40;font-size:12px;color-scheme:dark;
        }
        .dv-stadium .st-atmosphere-panel .st-match-toggle{display:flex;gap:8px;align-items:center;cursor:pointer}
        .dv-stadium .st-match-toggle input{width:15px;height:15px;accent-color:var(--st-accent)}
        .dv-stadium .st-atmosphere-panel .st-atmosphere-note{font-size:10px;color:#9cabbf;line-height:1.4}
        .dv-stadium .st-tool:hover{
          border-color:rgba(255,255,255,.32);
          background:rgba(15,27,47,.9);
        }
        .dv-stadium .st-tool:active{transform:translateY(1px)}
        .dv-stadium .st-tool[aria-pressed="true"]{
          border-color:var(--st-accent);
          background:var(--st-accent);
          color:#171a12;
          box-shadow:0 6px 20px color-mix(in oklab,var(--st-accent) 26%,transparent);
        }
        .dv-stadium .st-tool svg{flex:0 0 auto}
        .dv-stadium .st-camera-tools{
          position:absolute;z-index:4;right:clamp(12px,1.8cqw,22px);bottom:clamp(14px,2cqw,24px);
        }
        .dv-stadium .st-camera-tools summary{list-style:none}
        .dv-stadium .st-camera-tools summary::-webkit-details-marker{display:none}
        .dv-stadium .st-camera-panel{
          position:absolute;right:0;bottom:calc(100% + 8px);width:194px;
          display:flex;flex-direction:column;gap:8px;padding:12px;
          border:1px solid #41516a;border-radius:12px;background:rgba(11,21,38,.96);
          color:#f6f1e9;box-shadow:0 10px 28px rgba(0,0,0,.24);
        }
        .dv-stadium .st-camera-panel p{font-size:11px;color:#bac5d5;line-height:1.4;margin:0}
        .dv-stadium .st-camera-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
        .dv-stadium .st-camera-grid button{
          min-width:0;min-height:34px;border:1px solid #41516a;border-radius:7px;
          background:#1c2a40;color:#f6f1e9;font-size:16px;cursor:pointer;
        }
        .dv-stadium .st-camera-grid button:hover{background:#30415b;border-color:#8997a8}
        .dv-stadium .st-camera-grid .st-camera-reset{font-size:12px;font-weight:650}
        .dv-stadium :is(.st-camera-tools summary,.st-camera-grid button,.st-seat-cell,.st-neighbor button):focus-visible{
          outline:2px solid var(--st-accent);outline-offset:2px
        }
        .dv-stadium .st-camera-tools ~ .st-caption{max-width:calc(100% - 125px)}
        .dv-stadium .st-caption > span:last-child{min-width:0;overflow:hidden;text-overflow:ellipsis}
        .dv-stadium .st-caption{
          position:absolute;
          z-index:2;
          left:clamp(16px,2.5cqw,30px);
          bottom:clamp(14px,2cqw,24px);
          display:inline-flex;
          align-items:center;
          gap:8px;
          max-width:calc(100% - 32px);
          padding:7px 12px;
          overflow:hidden;
          border:1px solid rgba(255,255,255,.13);
          border-radius:999px;
          background:rgba(6,13,25,.72);
          color:#f3ede1;
          font-size:11px;
          font-weight:650;
          line-height:1.2;
          letter-spacing:.02em;
          white-space:nowrap;
          text-overflow:ellipsis;
          pointer-events:none;
          backdrop-filter:blur(10px);
          -webkit-backdrop-filter:blur(10px);
        }
        .dv-stadium .st-caption-dot{
          flex:0 0 auto;
          width:7px;
          height:7px;
          border-radius:50%;
          background:var(--st-accent);
          box-shadow:0 0 12px var(--st-accent);
        }
        .dv-stadium[data-static="true"] .st-heading,.dv-stadium[data-static="true"] .st-caption{display:none}
        .dv-stadium .st-fallback{
          position:absolute;
          inset:0;
          z-index:1;
          display:flex;
          align-items:center;
          justify-content:center;
          padding:88px 24px 64px;
          overflow:hidden;
          background:
            radial-gradient(70% 58% at 50% 56%,rgba(57,112,84,.38),transparent 62%),
            linear-gradient(180deg,#071020 0%,#101c31 52%,#080f1a 100%);
        }
        .dv-stadium .st-fallback::before{
          content:"";
          position:absolute;
          left:50%;
          bottom:12%;
          width:min(78%,680px);
          aspect-ratio:1.9;
          border:2px solid rgba(238,246,231,.5);
          border-radius:50%;
          background:repeating-linear-gradient(90deg,#2d673f 0 7%,#35764a 7% 14%);
          box-shadow:0 0 0 26px rgba(103,26,45,.4),0 0 0 58px rgba(27,55,105,.38),0 0 60px rgba(0,0,0,.5);
          opacity:.88;
          transform:translateX(-50%);
        }
        .dv-stadium .st-fallback::after{
          content:"";
          position:absolute;
          inset:0;
          background:linear-gradient(180deg,rgba(5,11,23,.08),transparent 42%,rgba(5,11,23,.45));
        }
        .dv-stadium .st-fallback-copy{
          position:relative;
          z-index:1;
          max-width:340px;
          padding:18px 20px;
          border:1px solid rgba(255,255,255,.14);
          border-radius:18px;
          background:rgba(6,13,25,.82);
          text-align:center;
          box-shadow:0 18px 50px rgba(0,0,0,.32);
          backdrop-filter:blur(12px);
          -webkit-backdrop-filter:blur(12px);
        }
        .dv-stadium .st-fallback-copy span{
          color:var(--st-accent);
          font-size:10px;
          font-weight:750;
          letter-spacing:.16em;
          text-transform:uppercase;
        }
        .dv-stadium .st-fallback-copy strong{
          display:block;
          margin-top:6px;
          color:#f8f3e8;
          font-size:18px;
          font-weight:650;
        }
        .dv-stadium .st-retry{margin-top:12px}
        .dv-stadium .st-fallback-copy p{
          margin-top:7px;
          color:rgba(244,238,226,.7);
          font-size:12px;
          line-height:1.5;
        }
        .dv-stadium .st-panel{
          position:relative;
          z-index:2;
          display:flex;
          flex-direction:column;
          min-height:0;
          padding:clamp(20px,3.1cqw,36px);
          overflow-y:auto;
          overscroll-behavior:contain;
          scrollbar-width:thin;
          background:
            radial-gradient(120% 76% at 100% 0%,rgba(165,29,54,.11),transparent 58%),
            linear-gradient(160deg,#f8f4eb 0%,#efe8da 100%);
          color:var(--st-ink);
          box-shadow:inset 0 0 0 1px rgba(19,27,37,.07);
        }
        .dv-stadium .st-panel-inner{
          display:flex;
          flex-direction:column;
          gap:clamp(12px,1.8cqw,20px);
          width:100%;
          margin-block:auto;
        }
        .dv-stadium .st-panel::before{
          content:"";
          position:absolute;
          left:0;
          top:0;
          bottom:0;
          width:3px;
          background:linear-gradient(180deg,#a51d36 0%,var(--st-accent) 52%,#1d4387 100%);
          opacity:.86;
        }
        .dv-stadium .st-eyebrow{
          display:inline-flex;
          align-items:center;
          gap:8px;
          color:#842036;
          font-size:10px;
          font-weight:750;
          letter-spacing:.15em;
          line-height:1;
          text-transform:uppercase;
        }
        .dv-stadium .st-eyebrow::before{
          content:"";
          width:16px;
          height:2px;
          border-radius:2px;
          background:currentColor;
        }
        .dv-stadium .st-panel h3{
          margin-top:10px;
          color:#111923;
          font-family:ui-serif,Georgia,"Times New Roman",serif;
          font-size:clamp(26px,3.1cqw,40px);
          font-weight:500;
          letter-spacing:-.04em;
          line-height:1.03;
        }
        .dv-stadium .st-panel-head h3{width:fit-content;max-width:100%}
        .dv-stadium .st-panel-head h3:focus-visible{outline:2px solid #842036;outline-offset:4px;border-radius:2px}
        .dv-stadium .st-panel-head p{
          margin-top:8px;
          max-width:34em;
          color:var(--st-muted);
          font-size:13px;
          line-height:1.5;
        }
        .dv-stadium .st-group{
          display:flex;
          flex-direction:column;
          gap:12px;
        }
        .dv-stadium .st-field-label{
          display:block;
          margin-bottom:7px;
          color:#707067;
          font-size:10px;
          font-weight:750;
          letter-spacing:.13em;
          line-height:1;
          text-transform:uppercase;
        }
        .dv-stadium .st-chips{
          display:grid;
          grid-template-columns:repeat(4,minmax(0,1fr));
          gap:6px;
        }
        .dv-stadium .st-chip-btn{
          min-width:0;
          height:34px;
          padding:0 4px;
          overflow:hidden;
          border:1px solid var(--st-line);
          border-radius:9px;
          background:rgba(255,255,255,.38);
          color:#3a4249;
          font-size:11px;
          font-weight:650;
          line-height:1;
          white-space:nowrap;
          text-overflow:ellipsis;
          cursor:pointer;
          transition:background .18s ease,border-color .18s ease,color .18s ease;
        }
        .dv-stadium .st-chip-btn:hover{
          border-color:rgba(22,33,44,.3);
          background:rgba(255,255,255,.72);
        }
        .dv-stadium .st-chip-btn[aria-pressed="true"]{
          border-color:#17202b;
          background:#17202b;
          color:#faf6ed;
          box-shadow:0 5px 14px rgba(15,24,38,.18);
        }
        .dv-stadium .st-tiers{
          display:grid;
          grid-template-columns:repeat(3,minmax(0,1fr));
          gap:6px;
        }
        .dv-stadium .st-tier{
          display:flex;
          flex-direction:column;
          align-items:flex-start;
          justify-content:center;
          gap:2px;
          min-height:56px;
          padding:8px 10px;
          border:1px solid var(--st-line);
          border-radius:11px;
          background:rgba(255,255,255,.36);
          color:#3a4249;
          text-align:left;
          cursor:pointer;
          transition:background .18s ease,border-color .18s ease,box-shadow .18s ease;
        }
        .dv-stadium .st-tier:hover{
          border-color:rgba(22,33,44,.3);
          background:rgba(255,255,255,.68);
        }
        .dv-stadium .st-tier span{
          font-size:12px;
          font-weight:700;
          line-height:1.15;
        }
        .dv-stadium .st-tier small{
          color:#7a776c;
          font-size:10px;
          font-weight:600;
          line-height:1.2;
        }
        .dv-stadium .st-tier[aria-pressed="true"]{
          border-color:#17202b;
          background:#fffdf8;
          color:#17202b;
          box-shadow:inset 0 0 0 1px #17202b,0 8px 18px rgba(15,24,38,.08);
        }
        .dv-stadium .st-tier[aria-pressed="true"] small{color:#842036}
        .dv-stadium .st-fields{
          display:grid;
          grid-template-columns:repeat(2,minmax(0,1fr));
          gap:10px;
        }
        .dv-stadium .st-field-wide{grid-column:1/-1}
        .dv-stadium .st-select{
          appearance:none;
          -webkit-appearance:none;
          width:100%;
          height:42px;
          padding:0 30px 0 11px;
          border:1px solid rgba(22,33,44,.2);
          border-radius:10px;
          background-color:#fffdf8;
          background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2317202b' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
          background-repeat:no-repeat;
          background-position:right 11px center;
          color:#17202b;
          font-size:13px;
          font-weight:650;
          cursor:pointer;
          transition:border-color .18s ease,box-shadow .18s ease;
        }
        .dv-stadium .st-select:hover{border-color:rgba(22,33,44,.38)}
        .dv-stadium .st-select:focus-visible{
          border-color:#842036;
          outline:none;
          box-shadow:0 0 0 3px rgba(132,32,54,.18);
        }
        .dv-stadium .st-seat-map{display:flex;flex-direction:column;gap:6px;min-width:0}
        .dv-stadium .st-seat-map-heading{display:flex;align-items:center;justify-content:space-between;gap:6px}
        .dv-stadium .st-seat-map-heading .st-field-label{margin:0}
        .dv-stadium .st-seat-map-heading > span:last-child{color:var(--st-muted);font-size:10px}
        .dv-stadium .st-seat-map-scroll{overflow-x:auto;scrollbar-width:thin;max-width:100%;padding:4px 1px 7px;overscroll-behavior-x:contain}
        .dv-stadium .st-seat-map-row{display:flex;align-items:center;gap:4px;width:max-content;margin-bottom:4px}
        .dv-stadium .st-seat-map-row:last-child{margin-bottom:0}
        .dv-stadium .st-seat-map-row > span{position:sticky;left:0;z-index:1;display:grid;place-items:center;width:30px;align-self:stretch;background:#f2eadd;color:var(--st-muted);font-size:10px;font-weight:650}
        .dv-stadium .st-seat-cell{
          display:grid;place-items:center;width:28px;height:28px;border:1px solid #d6cdbd;border-radius:5px;
          background:#fbf8f1;color:#243044;font-size:10px;font-weight:650;cursor:pointer;flex:none
        }
        .dv-stadium .st-seat-cell[data-unavailable="true"]:not([aria-pressed="true"]){background:#ddd9d1;color:#6b6561;text-decoration:line-through;border-style:dashed}
        .dv-stadium .st-seat-cell[data-unavailable="true"][aria-pressed="true"]{outline:2px dashed #842036;outline-offset:-3px}
        .dv-stadium .st-availability{font-size:12px;color:#842036;margin:0;line-height:1.45}
        .dv-stadium .st-seat-cell:hover{border-color:#842036;background:#f1dfd8}
        .dv-stadium .st-seat-cell[aria-pressed="true"]{background:var(--st-accent);border-color:#253044;color:#171a12;box-shadow:inset 0 -2px 0 rgba(0,0,0,.16)}
        .dv-stadium .st-neighbor{display:grid;grid-template-columns:1fr 1fr;gap:8px}
        .dv-stadium .st-neighbor button{min-height:37px;border:1px solid #cfc5b6;border-radius:8px;color:#243044;font-size:12px;font-weight:650;background:#fbf7ef;cursor:pointer}
        .dv-stadium .st-neighbor button:hover:not(:disabled){border-color:#842036;color:#842036}
        .dv-stadium .st-neighbor button:disabled{opacity:.4;cursor:default}
        .dv-stadium .st-summary{
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:12px;
          padding-top:12px;
          border-top:1px solid var(--st-line);
          color:var(--st-muted);
          font-size:12px;
          line-height:1.4;
        }
        .dv-stadium .st-summary strong{
          flex:0 0 auto;
          color:#17202b;
          font-size:16px;
          font-weight:700;
          letter-spacing:-.02em;
        }
        .dv-stadium .st-ticket{
          padding:16px 16px 14px;
          border-radius:16px;
          background:linear-gradient(145deg,#17243a 0%,#0b1321 100%);
          color:#f2ede2;
          box-shadow:0 14px 32px rgba(7,15,28,.18);
        }
        .dv-stadium .st-ticket-top{
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:10px;
          color:rgba(242,237,226,.68);
          font-size:11px;
          font-weight:600;
          line-height:1.3;
        }
        .dv-stadium .st-ticket-tier{
          flex:0 0 auto;
          padding:4px 8px;
          border-radius:999px;
          background:var(--st-accent);
          color:#171a12;
          font-size:9px;
          font-weight:800;
          letter-spacing:.1em;
          line-height:1.1;
          text-transform:uppercase;
        }
        .dv-stadium .st-ticket-grid{
          display:grid;
          grid-template-columns:repeat(3,minmax(0,1fr));
          gap:8px;
          margin-top:14px;
        }
        .dv-stadium .st-ticket-grid span{
          display:block;
          color:rgba(242,237,226,.55);
          font-size:9px;
          font-weight:650;
          letter-spacing:.13em;
          line-height:1.2;
          text-transform:uppercase;
        }
        .dv-stadium .st-ticket-grid strong{
          display:block;
          margin-top:3px;
          color:#fff9ec;
          font-size:22px;
          font-weight:650;
          letter-spacing:-.03em;
          line-height:1.05;
        }
        .dv-stadium .st-ticket-note{
          margin-top:12px;
          padding-top:10px;
          border-top:1px dashed rgba(242,237,226,.22);
          color:rgba(242,237,226,.62);
          font-size:11px;
          line-height:1.4;
        }
        .dv-stadium .st-actions{
          display:flex;
          flex-direction:column;
          gap:8px;
          margin-top:auto;
          padding-top:2px;
        }
        .dv-stadium .st-primary{
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:12px;
          width:100%;
          min-height:48px;
          padding:0 16px;
          border:0;
          border-radius:12px;
          background:var(--st-accent);
          color:#151a12;
          font-size:14px;
          font-weight:750;
          letter-spacing:-.01em;
          cursor:pointer;
          box-shadow:0 10px 22px color-mix(in oklab,var(--st-accent) 24%,transparent);
          transition:transform .18s ease,filter .18s ease,box-shadow .18s ease;
        }
        .dv-stadium .st-primary:hover:not(:disabled){
          filter:brightness(1.04);
          transform:translateY(-1px);
          box-shadow:0 14px 26px color-mix(in oklab,var(--st-accent) 30%,transparent);
        }
        .dv-stadium .st-primary:active:not(:disabled){transform:translateY(0)}
        .dv-stadium .st-primary:disabled{
          opacity:.66;
          cursor:default;
          box-shadow:none;
        }
        .dv-stadium .st-primary span{
          font-size:18px;
          line-height:1;
        }
        .dv-stadium .st-secondary{
          min-height:38px;
          padding:0 12px;
          border:1px solid var(--st-line);
          border-radius:10px;
          background:transparent;
          color:#3d4449;
          font-size:12px;
          font-weight:650;
          cursor:pointer;
          transition:background .18s ease,border-color .18s ease;
        }
        .dv-stadium .st-secondary:hover{
          border-color:rgba(22,33,44,.3);
          background:rgba(255,255,255,.48);
        }
        .dv-stadium :focus-visible{
          outline:2px solid var(--st-accent);
          outline-offset:2px;
        }
        .dv-stadium .st-panel :focus-visible{
          outline-color:#842036;
        }
        .dv-stadium .st-sr{
          position:absolute;
          width:1px;
          height:1px;
          margin:-1px;
          padding:0;
          overflow:hidden;
          clip:rect(0,0,0,0);
          white-space:nowrap;
          border:0;
        }
        @container (max-width:760px){
          .dv-stadium .st-layout{
            grid-template-columns:minmax(0,1fr);
            grid-template-rows:minmax(240px,44%) minmax(0,1fr);
          }
          .dv-stadium[data-scene="view"] .st-layout{grid-template-rows:minmax(300px,56%) minmax(0,1fr)}
          .dv-stadium .st-stage{min-height:240px}
          /* Compact stages are shallow; keep the recording controls above
             the seat panel rather than clipping repeat/status at the edge. */
          .dv-stadium .st-stage:has(.st-audio[open],.st-atmosphere[open]){overflow:visible;z-index:5}
          .dv-stadium .st-stage:has(.st-audio[open],.st-atmosphere[open]) .st-camera-tools{visibility:hidden}
          .dv-stadium .st-panel{
            padding:18px 18px 20px;
            box-shadow:inset 0 1px 0 rgba(22,33,44,.08);
          }
          .dv-stadium .st-panel-inner{gap:14px}
          .dv-stadium .st-panel h3{font-size:26px}
          .dv-stadium .st-panel::before{
            left:0;
            right:0;
            bottom:auto;
            width:auto;
            height:3px;
            background:linear-gradient(90deg,#a51d36 0%,var(--st-accent) 52%,#1d4387 100%);
          }
        }
        @container (max-width:440px){
          .dv-stadium .st-layout{grid-template-rows:minmax(220px,42%) minmax(0,1fr)}
          .dv-stadium[data-scene="view"] .st-layout{grid-template-rows:minmax(275px,50%) minmax(0,1fr)}
          .dv-stadium .st-heading{left:14px;top:52px;max-width:calc(100% - 28px)}
          .dv-stadium .st-heading h2{font-size:23px}
          .dv-stadium[data-appearance="daylight"]:is([data-scene="overview"],[data-scene="exterior"]) .st-heading{
            background:rgba(248,249,246,.91);border-radius:9px;padding:6px 9px 8px;text-shadow:none
          }
          .dv-stadium[data-appearance="daylight"][data-environment="night"]:is([data-scene="overview"],[data-scene="exterior"]) .st-heading{background:rgba(10,20,38,.89)}
          .dv-stadium[data-appearance="daylight"]:is([data-scene="section"],[data-scene="view"]) .st-heading{top:12px;max-width:calc(100% - 134px);padding:8px 10px 10px}
          .dv-stadium[data-appearance="daylight"]:is([data-scene="section"],[data-scene="view"]) .st-kicker{font-size:9px;letter-spacing:.1em;line-height:1.3}
          .dv-stadium[data-audio-enabled="true"][data-appearance="daylight"]:is([data-scene="section"],[data-scene="view"]) .st-heading{top:49px;max-width:calc(100% - 28px)}
          .dv-stadium .st-tools{right:10px;top:10px;gap:5px;max-width:calc(100% - 20px)}
          .dv-stadium .st-tool{height:31px;padding:0 9px;font-size:11px}
          .dv-stadium .st-caption{left:12px;bottom:12px;padding:6px 9px;font-size:10px}
          .dv-stadium .st-camera-tools{right:10px;bottom:10px}
          .dv-stadium .st-camera-panel{width:178px;padding:8px;gap:5px}
          .dv-stadium .st-camera-grid button{min-height:30px}
          .dv-stadium .st-panel{padding:16px 14px 18px}
          .dv-stadium .st-panel-inner{gap:12px}
          .dv-stadium .st-panel h3{font-size:24px}
          .dv-stadium .st-tier{min-height:52px;padding:7px 8px}
          .dv-stadium .st-ticket{padding:14px 14px 12px}
          .dv-stadium .st-ticket-grid strong{font-size:19px}
        }
        @media (prefers-reduced-motion: reduce){
          .dv-stadium .st-tool,.dv-stadium .st-chip-btn,.dv-stadium .st-tier,.dv-stadium .st-select,.dv-stadium .st-primary,.dv-stadium .st-secondary{transition:none}
        }
      `}</style>
      <div className="st-layout">
        <div className="st-stage">
          <div className="st-host" ref={hostRef} aria-hidden="true" />
          {staticMode && (
            <div
              className="st-fallback"
              role="region"
              aria-label={`${venue} static stadium preview`}
            >
              <div className="st-fallback-copy">
                <span>Static preview</span>
                <strong>{venue}</strong>
                <p>
                  {staticPreview
                    ? "3D rendering is disabled. You can still explore and select seats."
                    : "3D rendering is unavailable. Seat controls remain active."}
                </p>
                {!staticPreview && (
                  <button
                    type="button"
                    className="st-tool st-retry"
                    onClick={() => setFallback(false)}
                  >
                    Retry 3D
                  </button>
                )}
              </div>
            </div>
          )}
          <header className="st-heading">
            <span className="st-kicker">
              {appearance === "daylight"
                ? `${ENVIRONMENT_LABELS[displayedAtmosphere.environment]} · ${displayedAtmosphere.crowdDensity > 0 || displayedAtmosphere.matchActivity ? "Matchday preview" : "Three-tier bowl"}`
                : "Architectural study · Three-tier bowl"}
            </span>
            <h2>{venue}</h2>
          </header>
          {!staticMode &&
            appearance !== "clay" &&
            (requestedCanopy || requestedFacade || requestedPlayerAsset) &&
            ((requestedPlayerAsset &&
              (playerStatus === "fallback" || playerStatus === "loading")) ||
              inspectionView ||
              ARCHITECTURE_SLOTS.some(
                (slot) =>
                  architectureAssets?.[slot] &&
                  architectureStatus[slot] !== "ready",
              )) && (
              <div className="st-asset-status" role="status" aria-live="polite">
                {ARCHITECTURE_SLOTS.filter(
                  (slot) => architectureAssets?.[slot],
                ).map((slot) => (
                  <span key={slot}>
                    {slot === "canopy" ? "Canopy" : "Façade"}:{" "}
                    {architectureStatus[slot] === "ready"
                      ? "GLB"
                      : architectureStatus[slot] === "loading"
                        ? "Loading…"
                        : architectureStatus[slot] === "fallback"
                          ? "Procedural fallback"
                          : "Procedural"}
                  </span>
                ))}
                {requestedPlayerAsset &&
                  (inspectionView || playerStatus !== "ready") && (
                    <span>
                      Players:{" "}
                      {playerStatus === "ready"
                        ? "Rigged GLB"
                        : playerStatus === "loading"
                          ? "Loading…"
                          : playerStatus === "fallback"
                            ? "Procedural fallback"
                            : "Procedural"}
                    </span>
                  )}
                {requestedPlayerAsset && playerStatus === "fallback" && (
                  <button
                    type="button"
                    className="st-asset-retry"
                    onClick={() =>
                      engineRef.current?.setPlayerAsset(
                        requestedPlayerAsset,
                        true,
                      )
                    }
                  >
                    Retry players
                  </button>
                )}
                {ARCHITECTURE_SLOTS.some(
                  (slot) => architectureStatus[slot] === "fallback",
                ) && (
                  <button
                    type="button"
                    className="st-asset-retry"
                    onClick={() =>
                      engineRef.current?.setArchitectureAssets(
                        architectureRef.current,
                        true,
                      )
                    }
                  >
                    Retry models
                  </button>
                )}
              </div>
            )}
          <div className="st-tools">
            {stage === "overview" && !staticMode && (
              <button
                type="button"
                className="st-tool"
                aria-pressed={exterior}
                onClick={() => updateSelection({ exterior: !exterior })}
              >
                {exterior ? "Bowl view" : "Exterior view"}
              </button>
            )}
            {appearance !== "clay" && !inspectionView && !staticMode && (
              <details
                className="st-atmosphere"
                ref={atmosphereToolsRef}
                onToggle={(event) => {
                  if (event.currentTarget.open && audioToolsRef.current)
                    audioToolsRef.current.open = false;
                }}
              >
                <summary className="st-tool">
                  <span>Atmosphere</span>
                  <span aria-hidden="true">⌄</span>
                </summary>
                <div className="st-atmosphere-panel">
                  <label>
                    Lighting
                    <select
                      value={atmosphere.environment}
                      onChange={(e) =>
                        setAtmosphere((current) => ({
                          ...current,
                          environment: e.target.value as StadiumEnvironment,
                        }))
                      }
                    >
                      {Object.entries(ENVIRONMENT_LABELS).map(
                        ([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    Crowd occupancy
                    <select
                      value={atmosphere.crowdDensity}
                      onChange={(e) =>
                        setAtmosphere((current) => ({
                          ...current,
                          crowdDensity: Number(e.target.value),
                        }))
                      }
                    >
                      {[
                        ...new Set<number>([
                          ...CROWD_LEVELS,
                          atmosphere.crowdDensity,
                        ]),
                      ]
                        .sort((a, b) => a - b)
                        .map((level) => (
                          <option key={level} value={level}>
                            {level === 0
                              ? "Empty stadium"
                              : `${Math.round(level * 100)}% occupied`}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="st-match-toggle">
                    <input
                      type="checkbox"
                      checked={atmosphere.matchActivity}
                      onChange={(e) =>
                        setAtmosphere((current) => ({
                          ...current,
                          matchActivity: e.target.checked,
                        }))
                      }
                    />
                    On-pitch activity
                  </label>
                  <p className="st-atmosphere-note">
                    Illustrative spectators and teams, not live attendance.
                  </p>
                </div>
              </details>
            )}
            {audio && !inspectionView && (
              <details
                className="st-audio"
                ref={audioToolsRef}
                onToggle={(event) => {
                  if (event.currentTarget.open && atmosphereToolsRef.current)
                    atmosphereToolsRef.current.open = false;
                }}
              >
                <summary
                  className="st-tool"
                  data-playing={soundOn}
                  aria-label={
                    soundOn
                      ? "Sound on — audio settings"
                      : "Sound off — audio settings"
                  }
                >
                  <SpeakerIcon on={soundOn} />
                  <span>Sound</span>
                </summary>
                <div className="st-atmosphere-panel st-audio-panel">
                  <p className="st-audio-name">
                    {recording?.name ?? audioLabel}
                  </p>
                  {!recordingSource && (
                    <p className="st-atmosphere-note">
                      No recording loaded.{" "}
                      {allowAudioUpload
                        ? "Choose an audio file you have permission to play."
                        : "Supply a local audio source to enable playback."}
                    </p>
                  )}
                  {allowAudioUpload && (
                    <>
                      <input
                        ref={audioUploadRef}
                        className="st-sr"
                        tabIndex={-1}
                        type="file"
                        aria-label="Choose local audio recording"
                        accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac"
                        onChange={(event) => {
                          selectRecording(event.currentTarget.files?.[0]);
                          event.currentTarget.value = "";
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => audioUploadRef.current?.click()}
                      >
                        {recording ? "Replace recording" : "Choose recording"}
                      </button>
                      {recording && (
                        <button
                          type="button"
                          className="st-audio-clear"
                          onClick={clearRecording}
                        >
                          Remove recording
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    className="st-audio-play"
                    disabled={!recordingSource}
                    aria-pressed={soundOn}
                    onClick={toggleSound}
                  >
                    {recordingStatus === "loading"
                      ? "Cancel playback"
                      : soundOn
                        ? "Pause sound"
                        : "Play sound"}
                  </button>
                  <label>
                    <span className="st-audio-volume">
                      Volume <span>{Math.round(volume * 100)}%</span>
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step=".01"
                      value={volume}
                      onChange={(event) =>
                        setVolume(Number(event.target.value))
                      }
                    />
                  </label>
                  <label className="st-match-toggle">
                    <input
                      type="checkbox"
                      checked={loopRecording}
                      onChange={(event) =>
                        setLoopRecording(event.target.checked)
                      }
                    />
                    Repeat background audio
                  </label>
                  <label className="st-match-toggle">
                    <input
                      type="checkbox"
                      checked={spatialRecording}
                      onChange={(event) =>
                        setSpatialRecording(event.target.checked)
                      }
                    />
                    Stadium acoustics
                  </label>
                  {spatialRecording && (
                    <p className="st-atmosphere-note">
                      Seat direction and roof reflections shape the recording on
                      supported browsers.
                    </p>
                  )}
                  <p
                    role="status"
                    className={
                      recordingStatus === "error"
                        ? "st-audio-error"
                        : "st-atmosphere-note"
                    }
                  >
                    {recordingStatus === "error"
                      ? "Unable to play this recording. Try a compatible local audio file."
                      : recordingStatus === "on"
                        ? "Playing recording"
                        : recordingStatus === "loading"
                          ? "Starting playback…"
                          : "Playback is optional. No audio starts automatically."}
                  </p>
                </div>
              </details>
            )}
          </div>
          {inspectionView && !staticMode && (
            <button
              type="button"
              className="st-tool st-inspection-save"
              onClick={saveInspection}
            >
              Save view
            </button>
          )}
          {!staticMode && !inspectionView && (
            <details
              className="st-camera-tools"
              ref={cameraToolsRef}
              onKeyDown={handleCameraKey}
            >
              <summary className="st-tool">
                <span>Camera</span>
                <span aria-hidden="true">⌃</span>
              </summary>
              <div
                className="st-camera-panel"
                role="group"
                aria-label="Camera controls"
              >
                <p>
                  {stage === "view" ? "Drag to look around" : "Drag to orbit"} ·
                  Scroll or pinch to zoom
                </p>
                <div className="st-camera-grid">
                  {(
                    [
                      ["zoom-out", "−", "Zoom out"],
                      ["up", "↑", "Look up"],
                      ["zoom-in", "+", "Zoom in"],
                      ["left", "←", "Look left"],
                      ["reset", "Reset", "Reset camera"],
                      ["right", "→", "Look right"],
                      ["down", "↓", "Look down"],
                    ] as const
                  ).map(([action, symbol, label]) => (
                    <button
                      key={action}
                      type="button"
                      aria-label={label}
                      title={label}
                      className={
                        action === "reset" ? "st-camera-reset" : undefined
                      }
                      style={action === "down" ? { gridColumn: 2 } : undefined}
                      onClick={() => engineRef.current?.adjustCamera(action)}
                    >
                      {symbol}
                    </button>
                  ))}
                </div>
              </div>
            </details>
          )}
          <div className="st-caption">
            <span className="st-caption-dot" aria-hidden="true" />
            <span>{staticMode ? "Static stadium preview" : captionText}</span>
          </div>
        </div>
        <aside className="st-panel" aria-label="Seat selection">
          <div className="st-panel-inner">
            <div className="st-panel-head">
              <span className="st-eyebrow">Seat explorer</span>
              <h3 ref={panelHeadingRef} tabIndex={-1}>
                {headingText}
              </h3>
              <p>{subText}</p>
            </div>
            {(stage === "overview" || stage === "section") && (
              <div className="st-group">
                <div>
                  <span className="st-field-label" id={`${controlId}-tier`}>
                    Tier
                  </span>
                  <div
                    className="st-tiers"
                    role="group"
                    aria-labelledby={`${controlId}-tier`}
                  >
                    {TIER_LIST.map((item) => (
                      <button
                        key={item.ring}
                        type="button"
                        className="st-tier"
                        aria-pressed={ring === item.ring}
                        onClick={() => changeTier(item.ring)}
                      >
                        <span>{item.label}</span>
                        <small>
                          {priceLabel(item)} · {item.capacity}
                        </small>
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="st-field-label" id={`${controlId}-stand`}>
                    Stand
                  </span>
                  <div
                    className="st-chips"
                    role="group"
                    aria-labelledby={`${controlId}-stand`}
                  >
                    {STAND_LABELS.map((label, index) => (
                      <button
                        key={label}
                        type="button"
                        className="st-chip-btn"
                        aria-pressed={standIndex === index}
                        onClick={() => chooseStand(index)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
            {stage === "section" && (
              <div className="st-fields">
                <label className="st-field-wide">
                  <span className="st-field-label">Section</span>
                  <select
                    className="st-select"
                    value={section}
                    onChange={(event) =>
                      updateSelection({ section: Number(event.target.value) })
                    }
                  >
                    {(STAND_SECTIONS[standIndex] ?? []).map((sectionNumber) => (
                      <option key={sectionNumber} value={sectionNumber}>
                        Section {sectionIdFor(ring, sectionNumber)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="st-field-label">Row</span>
                  <select
                    className="st-select"
                    value={row}
                    onChange={(event) =>
                      updateSelection({ row: Number(event.target.value) })
                    }
                  >
                    {Array.from({ length: tier.rows }, (_, index) => (
                      <option key={index + 1} value={index + 1}>
                        {index + 1}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="st-field-label">Seat</span>
                  <select
                    className="st-select"
                    value={seat}
                    onChange={(event) =>
                      updateSelection({ seat: Number(event.target.value) })
                    }
                  >
                    {Array.from({ length: tier.cols }, (_, index) => (
                      <option key={index + 1} value={index + 1}>
                        {index + 1}
                        {unavailable.has(
                          seatInstanceId({
                            ring,
                            section,
                            row,
                            seat: index + 1,
                          }),
                        )
                          ? " · Unavailable"
                          : ""}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            {stage === "section" && (
              <div className="st-seat-map">
                <div className="st-seat-map-heading">
                  <span className="st-field-label">Nearby seats</span>
                  <span>↑ Pitch</span>
                </div>
                <span id={`${controlId}-seat-help`} className="st-sr">
                  Use the arrow keys to select nearby seats. Home and End jump
                  to the first and last seat in a row.
                </span>
                <div
                  ref={seatMapRef}
                  className="st-seat-map-scroll"
                  role="group"
                  aria-label="Nearby seats"
                  aria-describedby={`${controlId}-seat-help`}
                >
                  {nearbyRows(row, tier.rows).map((r) => (
                    <div className="st-seat-map-row" key={r}>
                      <span aria-hidden="true">R{r}</span>
                      {Array.from({ length: tier.cols }, (_, i) => i + 1).map(
                        (c) => (
                          <button
                            key={c}
                            type="button"
                            className="st-seat-cell"
                            data-unavailable={unavailable.has(
                              seatInstanceId({
                                ring,
                                section,
                                row: r,
                                seat: c,
                              }),
                            )}
                            aria-label={`Row ${r}, seat ${c}${unavailable.has(seatInstanceId({ ring, section, row: r, seat: c })) ? ", unavailable" : ""}`}
                            aria-pressed={r === row && c === seat}
                            tabIndex={r === row && c === seat ? 0 : -1}
                            onKeyDown={(event) => handleSeatKey(event, r, c)}
                            onClick={() => updateSelection({ row: r, seat: c })}
                          >
                            {c}
                          </button>
                        ),
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {stage === "section" && (
              <div className="st-summary">
                <span>
                  {tier.label} tier · {standLabel} stand
                </span>
                <strong>{priceLabel(tier)}</strong>
              </div>
            )}
            {stage === "view" && (
              <div className="st-ticket">
                <div className="st-ticket-top">
                  <span className="st-ticket-tier">{tier.label} tier</span>
                  <span>
                    {standLabel} · Section {sectionId}
                  </span>
                </div>
                <div className="st-ticket-grid">
                  <div>
                    <span>Row</span>
                    <strong>{row}</strong>
                  </div>
                  <div>
                    <span>Seat</span>
                    <strong>{seat}</strong>
                  </div>
                  <div>
                    <span>From</span>
                    <strong>{priceLabel(tier)}</strong>
                  </div>
                </div>
                <p className="st-ticket-note">
                  {confirmed
                    ? "Demo seat confirmed. No ticket has been purchased."
                    : isUnavailable
                      ? "This seat is unavailable. You can still explore its view or choose another seat."
                      : "Illustrative seat and price. This is not a ticket booking."}
                </p>
              </div>
            )}
            {stage === "view" && (
              <div
                className="st-neighbor"
                role="group"
                aria-label="Neighboring seats"
              >
                <button
                  type="button"
                  disabled={seat <= 1}
                  onClick={() => updateSelection({ seat: seat - 1 })}
                >
                  ← Previous seat
                </button>
                <button
                  type="button"
                  disabled={seat >= tier.cols}
                  onClick={() => updateSelection({ seat: seat + 1 })}
                >
                  Next seat →
                </button>
              </div>
            )}
            {stage === "section" && isUnavailable && (
              <p className="st-availability" role="status">
                Unavailable · you can preview the view, but not confirm this
                seat.
              </p>
            )}
            <div className="st-actions">
              <button
                type="button"
                className="st-primary"
                disabled={confirmed || (stage === "view" && isUnavailable)}
                onClick={handleStageAction}
              >
                <span>{actionLabel}</span>
                <span aria-hidden="true">{actionSymbol}</span>
              </button>
              {stage !== "overview" && (
                <button
                  type="button"
                  className="st-secondary"
                  onClick={handleBack}
                >
                  {stage === "view" ? "Change seat" : "Back to overview"}
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>
      <p className="st-sr" aria-live="polite">
        {inspectionView ? `Fixed camera: ${inspectionView}` : liveText}
      </p>
    </section>
  );
}
