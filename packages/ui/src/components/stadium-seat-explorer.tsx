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
  | "roof-underside"
  | "roof-structure"
  | "player-detail"
  | "crowd-detail"
  | "crowd-portrait"
  | "player-portrait";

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
function shouldRenderDetailedFootballer(
  distance: number,
  quality: QualityProfile["name"],
  wasDetailed: boolean,
) {
  const radius = quality === "high" ? 44 : 30;
  return distance <= radius + (wasDetailed ? 5 : 0);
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

/** Authorized same-origin recordings; each optional layer uses the supplied
 * file only. Nothing starts before Play sound. */
export type StadiumSoundscape = {
  crowd: string;
  drums?: string;
  goal?: string;
  anthem?: string;
};
export type StadiumSeatExplorerProps = {
  /** Daylight materials by default; clay uses the identical calibrated geometry. */
  appearance?: StadiumAppearance;
  /** Optional same-origin, aligned static GLB canopy and façade shells. */
  architectureAssets?: StadiumArchitectureAssets;
  /** Reports each optional shell's state; errors retain the procedural shell. */
  onArchitectureStatusChange?: (status: StadiumArchitectureStatus) => void;
  /** Optional same-origin skinned GLB using the published Davinci player rig. */
  playerAsset?: string;
  /** Optional same-origin licensed standing coach GLB; pitchside only. */
  coachAsset?: string;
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
  /** Optional layered soundscape; individual audioSrc/upload takes precedence. */
  audioSoundscape?: StadiumSoundscape;
  /** A change to this ID signals an actual host-provided goal event. */
  goalEventId?: string | number;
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
  /** Optional first-person walk along the modeled touchlines, independent of seat selection. */
  pitchside?: boolean;
  /** Optional host-provided link between the seat and pitchside experiences. */
  experienceLink?: { href: string; label: string };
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
type PitchsideDirection = "forward" | "back" | "left" | "right";
// An original illustrative technical-area model within the existing safe
// navigation envelope; these are design dimensions, not surveyed Camp Nou plans.
const DUGOUT_LAYOUT = {
  centers: [-12, 12],
  halfWidth: 6.5,
  front: 35.15,
  back: 37.15,
  seatZ: 36.12,
  seats: 12,
  spacing: 0.99,
  floor: 0.15,
  walkLimit: 34.85,
  clearance: 0.4,
  bays: 8,
  aisleZ: 35.48,
  aisleLimit: 35.55,
  endClearance: 0.38,
  standingEye: 1.68,
  seatedEye: 1.38,
  seatedZ: 36.21,
} as const;
const PITCHSIDE_STOPS = {
  halfway: { x: 0, z: 34.75, yaw: Math.PI / 3 },
  home: { x: -22, z: 34.75, yaw: 1.8 },
  away: { x: 22, z: 34.75, yaw: -1.8 },
  "photographer-detail": { x: -36.75, z: 35.03, yaw: -2.2 },
  "photographer-opposite": { x: 36.75, z: -35.03, yaw: 0.94 },
  "broadcast-detail": { x: -21.9, z: 35.05, yaw: -2.2 },
  "broadcast-opposite": { x: 21.9, z: -35.05, yaw: 0.94 },
  "coach-detail": { x: -1.6, z: 34.55, yaw: -1.82 },
  "coach-portrait": { x: -4.4, z: 34.45, yaw: Math.atan2(-0.58, -0.97) },
  "away-coach-portrait": { x: 4.4, z: 34.45, yaw: Math.atan2(0.58, -0.97) },
  "home-assistant": { x: -16, z: 34.45, yaw: Math.atan2(-0.455, -1.78) },
  "away-assistant": { x: 8, z: 34.45, yaw: Math.atan2(-0.455, -1.78) },
  "home-detail": { x: -15, z: 34.45, yaw: 2.45 },
  "away-detail": { x: 15, z: 34.45, yaw: -2.45 },
  "home-inside": { x: -17.6, z: DUGOUT_LAYOUT.aisleZ, yaw: 1.97 },
  "away-inside": { x: 17.6, z: DUGOUT_LAYOUT.aisleZ, yaw: -1.97 },
  "led-detail": { x: 29, z: 35.15, yaw: 2.35 },
  opposite: { x: 0, z: -36, yaw: (-2 * Math.PI) / 3 },
  end: { x: 46, z: 35, yaw: -0.8 },
} as const;
type PitchsideStop = keyof typeof PITCHSIDE_STOPS;
type PitchsidePose = { x: number; z: number; yaw: number };
// Original illustrative coaching staff; no real player or manager likeness,
// roster, club uniform or match score is implied. Five seats per shelter remain
// open during match activity and all twelve when activity is off.
const STAFF_OCCUPIED_SEATS = [1, 2, 4, 5, 7, 8, 10] as const;
const STAFF_MANAGERS = [
  { x: -4.98, z: 35.42, team: 0 },
  { x: 4.98, z: 35.42, team: 1 },
] as const;
// Four original pitch-level production stations, inside the LED perimeter.
const BROADCAST_STATIONS = [
  { x: -24.5, z: 36.75, yaw: Math.PI },
  { x: 24.5, z: 36.75, yaw: Math.PI },
  { x: -24.5, z: -36.75, yaw: 0 },
  { x: 24.5, z: -36.75, yaw: 0 },
] as const;
const BROADCAST_PIVOT = 1.46;
const BROADCAST_OPERATOR_OFFSET = 0.5;
const BROADCAST_GRIP = { x: 0.17, y: -0.17, z: -0.39 } as const;
type BroadcastStation = (typeof BROADCAST_STATIONS)[number];
function broadcastTracking(
  station: BroadcastStation,
  ball: { x: number; y: number; z: number },
) {
  const dx = ball.x - station.x,
    dz = ball.z - station.z;
  const relative = Math.atan2(
    Math.sin(Math.atan2(dx, dz) - station.yaw),
    Math.cos(Math.atan2(dx, dz) - station.yaw),
  );
  return {
    pan: clamp(relative, -1.08, 1.08),
    tilt: clamp(
      Math.atan2(BROADCAST_PIVOT - ball.y, Math.max(0.5, Math.hypot(dx, dz))),
      -0.12,
      0.26,
    ),
  };
}
function broadcastTally(ball: { x: number; z: number }) {
  // Illustrative director selects the station with a useful angle on the ball.
  return (ball.z >= 0 ? 0 : 2) + (ball.x >= 0 ? 1 : 0);
}
function broadcastOperatorPosition(station: BroadcastStation) {
  return {
    x: station.x,
    z: station.z - Math.cos(station.yaw) * BROADCAST_OPERATOR_OFFSET,
  };
}
function broadcastOperatorFacing(
  station: BroadcastStation,
  tracking: ReturnType<typeof broadcastTracking>,
) {
  return new T.Quaternion().setFromAxisAngle(
    new T.Vector3(0, 1, 0),
    station.yaw + tracking.pan * 0.6,
  );
}
function broadcastOperatorGrip(
  station: BroadcastStation,
  tracking: ReturnType<typeof broadcastTracking>,
  side: number,
) {
  const headRotation = new T.Quaternion().setFromEuler(
    new T.Euler(tracking.tilt, station.yaw + tracking.pan, 0, "YXZ"),
  );
  const position = broadcastOperatorPosition(station);
  return new T.Vector3(
    side * BROADCAST_GRIP.x,
    BROADCAST_GRIP.y,
    BROADCAST_GRIP.z,
  )
    .applyQuaternion(headRotation)
    .add(
      new T.Vector3(
        station.x - position.x,
        BROADCAST_PIVOT,
        station.z - position.z,
      ),
    )
    .applyQuaternion(broadcastOperatorFacing(station, tracking).invert());
}
function broadcastClearance(x: number, z: number) {
  let clearance = Infinity;
  for (const station of BROADCAST_STATIONS) {
    const op = broadcastOperatorPosition(station);
    const caseX = station.x + Math.cos(station.yaw) * 0.79;
    clearance = Math.min(
      clearance,
      Math.hypot(x - station.x, z - station.z) - 0.77,
      Math.hypot(x - op.x, z - op.z) - 0.43,
      Math.hypot(x - caseX, z - station.z + Math.cos(station.yaw) * 0.12) -
        0.47,
    );
  }
  return clearance;
}
// Original media positions, clear of the field, bench aisles and TV stations.
const PHOTOGRAPHER_STATIONS = [
  { x: -39, z: 36.82, yaw: Math.PI, seated: true },
  { x: -42, z: 36.82, yaw: Math.PI, seated: false },
  { x: 41, z: 36.82, yaw: Math.PI, seated: false },
  { x: 39, z: -36.82, yaw: 0, seated: true },
  { x: 42, z: -36.82, yaw: 0, seated: false },
  { x: -41, z: -36.82, yaw: 0, seated: true },
] as const;
type PhotographerStation = (typeof PHOTOGRAPHER_STATIONS)[number];
const PHOTO_GRIPS = [
  { x: -0.045, y: -0.077, z: 0.176 },
  { x: 0.083, y: -0.02, z: 0.009 },
] as const;
function photographerClearance(x: number, z: number) {
  let clearance = Infinity;
  for (const station of PHOTOGRAPHER_STATIONS) {
    const direction = Math.cos(station.yaw);
    clearance = Math.min(
      clearance,
      Math.hypot(x - station.x, z - station.z) - 0.85,
      Math.hypot(
        x - station.x - direction * 0.68,
        z - station.z + direction * 0.14,
      ) - 0.44,
    );
  }
  return clearance;
}
function pitchsidePersonnelClearance(x: number, z: number) {
  return Math.min(
    staffManagerClearance(x, z) - 0.48,
    broadcastClearance(x, z),
    photographerClearance(x, z),
  );
}
type StaffRole =
  | "manager"
  | "assistant"
  | "substitute"
  | "camera-operator"
  | "photographer";
type TechnicalStaffActor = {
  team: number;
  seat: number | null;
  role: StaffRole;
  x: number;
  z: number;
  skin: string;
  hair: string;
  style: number;
  top: string;
  sleeve: string;
  trousers: string;
  scale: number;
};
function technicalStaffActors(): TechnicalStaffActor[] {
  const skins = [
    "#b98766",
    "#76503d",
    "#d3aa89",
    "#9d674e",
    "#5b3c30",
    "#e1b79a",
  ];
  const hair = [
    "#292522",
    "#30251d",
    "#5d5147",
    "#181c20",
    "#59402c",
    "#aaa49b",
  ];
  return DUGOUT_LAYOUT.centers.flatMap((center, team) => {
    const manager = STAFF_MANAGERS[team]!;
    const staff: TechnicalStaffActor[] = [
      {
        ...manager,
        seat: null,
        role: "manager",
        skin: skins[team + 2]!,
        hair: hair[team + 4]!,
        style: team + 2,
        top: team === 0 ? "#253747" : "#383b43",
        sleeve: team === 0 ? "#253747" : "#383b43",
        trousers: "#222830",
        scale: 1.02 - team * 0.035,
      },
    ];
    for (const [i, seat] of STAFF_OCCUPIED_SEATS.entries()) {
      const assistant = i === 0;
      const n = (team * 3 + i) % skins.length;
      staff.push({
        team,
        seat,
        role: assistant ? "assistant" : "substitute",
        x:
          center +
          (seat - (DUGOUT_LAYOUT.seats - 1) / 2) * DUGOUT_LAYOUT.spacing,
        z: 36.23,
        skin: skins[n]!,
        hair: hair[(n + 2) % hair.length]!,
        style: (i + team) % 6,
        top: assistant ? "#344554" : team === 0 ? "#c4a44a" : "#63a4b8",
        sleeve: assistant ? "#344554" : team === 0 ? "#314463" : "#46515e",
        trousers: assistant ? "#2b3441" : team === 0 ? "#24344f" : "#27323d",
        scale: 0.96 + ((i * 7 + team * 3) % 9) * 0.008,
      });
    }
    return staff;
  });
}
function broadcastActors(): TechnicalStaffActor[] {
  return BROADCAST_STATIONS.map((station, i) => ({
    ...broadcastOperatorPosition(station),
    team: i,
    seat: null,
    role: "camera-operator",
    skin: ["#bd9173", "#82523c", "#d4ad8c", "#9b6c50"][i]!,
    hair: ["#292522", "#201b19", "#6a5443", "#302c28"][i]!,
    style: [2, 0, 4, 1][i]!,
    top: "#466a70",
    sleeve: "#202c32",
    trousers: "#293238",
    scale: 1,
  }));
}
function photographerActors(): TechnicalStaffActor[] {
  return PHOTOGRAPHER_STATIONS.map((station, i) => ({
    x: station.x,
    z: station.z,
    team: i,
    seat: null,
    role: "photographer",
    skin: ["#c79774", "#81563c", "#d8aa85", "#9c684c", "#634338", "#e0b79c"][
      i
    ]!,
    hair: ["#302820", "#201c19", "#77604d", "#322722", "#1e2020", "#5d5146"][
      i
    ]!,
    style: [1, 4, 2, 3, 0, 5][i]!,
    top: "#466a70",
    sleeve: ["#383e43", "#242b30", "#3f4850"][i % 3]!,
    trousers: ["#30353e", "#414745", "#2a303a"][i % 3]!,
    scale: 1,
  }));
}
function staffSeatTaken(seat: number, matchActive: boolean): boolean {
  return matchActive && STAFF_OCCUPIED_SEATS.some((i) => i === seat);
}
function staffManagerClearance(x: number, z: number): number {
  return Math.min(...STAFF_MANAGERS.map((m) => Math.hypot(x - m.x, z - m.z)));
}
type DugoutAccess = { team: number | null; seat: number | null; busy: boolean };
const EMPTY_DUGOUT_ACCESS: DugoutAccess = {
  team: null,
  seat: null,
  busy: false,
};
function dugoutTeamAt(x: number, z: number): number | null {
  if (z < DUGOUT_LAYOUT.front || z > DUGOUT_LAYOUT.aisleLimit) return null;
  const team = DUGOUT_LAYOUT.centers.findIndex(
    (center) =>
      Math.abs(x - center) <=
      DUGOUT_LAYOUT.halfWidth - DUGOUT_LAYOUT.endClearance,
  );
  return team < 0 ? null : team;
}
function pitchsideStandingEye(x: number, z: number): number {
  const onPlatform = DUGOUT_LAYOUT.centers.some(
    (center) =>
      Math.abs(x - center) <=
      DUGOUT_LAYOUT.halfWidth - DUGOUT_LAYOUT.endClearance,
  );
  // Small elevation change is blended at the front lip, not a climb through
  // a side pane. Camera movement stays in the same constrained corridor.
  return (
    DUGOUT_LAYOUT.standingEye +
    (onPlatform
      ? DUGOUT_LAYOUT.floor *
        T.MathUtils.smoothstep(
          z,
          DUGOUT_LAYOUT.front - 0.04,
          DUGOUT_LAYOUT.front + 0.1,
        )
      : 0)
  );
}
function pitchsideWalkable(x: number, z: number, allowDugout = true): boolean {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(z) ||
    Math.abs(x) > 47 ||
    Math.abs(z) < 34.45 ||
    Math.abs(z) > 37.65
  )
    return false;
  if (z < 0 || z <= DUGOUT_LAYOUT.walkLimit) return true;
  for (const center of DUGOUT_LAYOUT.centers) {
    const dx = Math.abs(x - center);
    if (dx >= DUGOUT_LAYOUT.halfWidth + DUGOUT_LAYOUT.clearance) continue;
    return (
      allowDugout &&
      dx <= DUGOUT_LAYOUT.halfWidth - DUGOUT_LAYOUT.endClearance &&
      z <= DUGOUT_LAYOUT.aisleLimit
    );
  }
  return true;
}
// Sweep in short substeps so a fast input cannot tunnel through the glazed
// ends or the seat row. Axis-separated updates permit sliding along walls.
function pitchsideWalk(
  pose: PitchsidePose,
  forward: number,
  strafe: number,
  distance: number,
  allowDugout = true,
  staffActive = false,
): PitchsidePose {
  distance = clamp(distance, 0, 100);
  const length = Math.max(1, Math.hypot(forward, strafe));
  const dx =
    ((Math.sin(pose.yaw) * forward + Math.cos(pose.yaw) * strafe) * distance) /
    length;
  const dz =
    ((-Math.cos(pose.yaw) * forward + Math.sin(pose.yaw) * strafe) * distance) /
    length;
  if (!Number.isFinite(dx) || !Number.isFinite(dz)) return pose;
  const side = Math.sign(pose.z) || 1;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.045));
  let { x, z } = pose;
  for (let i = 0; i < steps; i++) {
    const nextX = clamp(x + dx / steps, -47, 47);
    if (
      pitchsideWalkable(nextX, z, allowDugout) &&
      (!staffActive ||
        pitchsidePersonnelClearance(nextX, z) >= 0 ||
        pitchsidePersonnelClearance(nextX, z) >
          pitchsidePersonnelClearance(x, z))
    )
      x = nextX;
    const nextZ = side * clamp(side * (z + dz / steps), 34.45, 37.65);
    if (
      pitchsideWalkable(x, nextZ, allowDugout) &&
      (!staffActive ||
        pitchsidePersonnelClearance(x, nextZ) >= 0 ||
        pitchsidePersonnelClearance(x, nextZ) >
          pitchsidePersonnelClearance(x, z))
    )
      z = nextZ;
  }
  return { ...pose, x, z };
}
function dugoutSeatPose(team: number, seat: number) {
  if (
    !Number.isInteger(team) ||
    team < 0 ||
    team >= DUGOUT_LAYOUT.centers.length ||
    !Number.isInteger(seat) ||
    seat < 0 ||
    seat >= DUGOUT_LAYOUT.seats
  )
    return null;
  const x =
    DUGOUT_LAYOUT.centers[team]! +
    (seat - (DUGOUT_LAYOUT.seats - 1) / 2) * DUGOUT_LAYOUT.spacing;
  return {
    aisle: { x, z: DUGOUT_LAYOUT.aisleZ, yaw: 0 },
    seated: { x, z: DUGOUT_LAYOUT.seatedZ, yaw: 0 },
    eye: DUGOUT_LAYOUT.seatedEye,
  };
}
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
  walk: (direction: PitchsideDirection, pressed?: boolean) => void;
  stopWalking: () => void;
  goPitchside: (stop: PitchsideStop) => void;
  sitDugout: (seat: number) => void;
  standDugout: () => void;
  exitDugout: () => void;
  previewStaffGoal: (team?: number) => void;
  setArchitectureAssets: (
    assets?: StadiumArchitectureAssets,
    retry?: boolean,
  ) => void;
  setPlayerAsset: (source?: string, retry?: boolean) => void;
  dispose: () => void;
};
type RecordingStatus = "off" | "loading" | "on" | "error";
type SoundscapeCue = "anthem" | "goal";
type RecordingPlayer = {
  start: (volume: number) => void;
  stop: (immediate?: boolean) => void;
  setVolume: (volume: number) => void;
  setLoop: (loop: boolean) => void;
  setSpatial: (enabled: boolean) => void;
  setPerspective: (perspective: StadiumAcousticPerspective) => void;
  setDensity?: (density: number) => void;
  setDrums?: (enabled: boolean) => void;
  playCue?: (cue: SoundscapeCue) => void;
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
  { bottomDepth: 54.5, topDepth: 54.5, bottom: -1.7, top: 6.8 },
  { bottomDepth: 58.1, topDepth: 58.1, bottom: 10.2, top: 20.4 },
  { bottomDepth: 59.7, topDepth: 59.7, bottom: 24.0, top: 37.4 },
  // The upper envelope follows the rear rake. Recess its base behind the
  // third concourse without pushing the top beyond the original envelope.
  { bottomDepth: 58.3, topDepth: 63.45, bottom: 41.0, top: 52.1 },
] as const;
type ExteriorGlazingBand = (typeof EXTERIOR_GLASS_BANDS)[number];
function glassDepthAt(band: ExteriorGlazingBand, y: number): number {
  return T.MathUtils.lerp(
    band.bottomDepth,
    band.topDepth,
    clamp((y - band.bottom) / (band.top - band.bottom), 0, 1),
  );
}

// IDOM describes three open public terraces, a double hospitality level and
// a reconstructed third stand. These cross-sections are model estimates,
// deliberately independent of the calibrated logical seat coordinates.
const EXTERIOR_TERRACES = [
  { y: 8.5, inner: 21, outer: 62.5, open: true },
  { y: 22.1, inner: 40, outer: 63.5, open: true },
  { y: 39.2, inner: 50.5, outer: 64, open: true },
  { y: 54.0, inner: 63.2, outer: 64, open: false },
] as const;
const HOSPITALITY_LEVELS = [
  { floor: 23.0, ceiling: 26.9, front: 34.6 },
  { floor: 27.2, ceiling: 31.0, front: 34.0 },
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
  Exclude<
    StadiumInspectionView,
    "plan" | "exterior" | "player-detail" | "player-portrait" | "roof-structure"
  >,
  StadiumSeat
> = {
  "middle-tribuna": { ring: 2, section: 24, row: 13, seat: 10 },
  "lower-goal": { ring: 1, section: 12, row: 12, seat: 7 },
  "upper-corner": { ring: 3, section: 18, row: 19, seat: 13 },
  "upper-goal": { ring: 3, section: 12, row: 12, seat: 13 },
  "crowd-detail": { ring: 2, section: 24, row: 13, seat: 10 },
  "crowd-portrait": { ring: 2, section: 24, row: 11, seat: 10 },
  "roof-underside": { ring: 3, section: 12, row: 29, seat: 13 },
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

// Continuous crowd engagement from actual simulated ball position rather
// than a fabricated score event. This only drives subtle visual movement.
function stadiumMatchEnergy(
  frame: ReturnType<typeof sampleMatchFrame>,
): number {
  const approach = smooth01((Math.abs(frame.ball.x) - 17) / 28);
  const central = 1 - 0.55 * smooth01(Math.abs(frame.ball.z) / 32);
  const flight = smooth01((frame.ball.y - 0.13) / 0.65);
  return clamp(0.12 + approach * central * 0.68 + flight * 0.2, 0, 1);
}

// Goal reaction is an explicit preview/cue, not a fictitious score in the
// existing passing choreography. Each actor has a staggered eased envelope.
const STAFF_GOAL_DURATION = 5.4;
function staffGoalWeight(age: number, actorIndex: number): number {
  const t = age - (actorIndex % 4) * 0.14;
  return smooth01(t / 0.48) * (1 - smooth01((t - 2.45) / 2.1));
}
function staffArmSolve(shoulder: T.Vector3, target: T.Vector3, side: number) {
  const upper = 0.25,
    lower = 0.235;
  const delta = target.clone().sub(shoulder);
  const distance = clamp(delta.length(), 0.04, upper + lower - 0.002);
  const axis =
    delta.lengthSq() > 1e-8 ? delta.normalize() : new T.Vector3(0, -1, 0);
  const wrist = shoulder.clone().addScaledVector(axis, distance);
  const along =
    (upper * upper - lower * lower + distance * distance) / (2 * distance);
  const bend = Math.sqrt(Math.max(0, upper * upper - along * along));
  const pole = new T.Vector3(side * 0.85, -0.25, -0.42);
  pole.addScaledVector(axis, -pole.dot(axis));
  if (pole.lengthSq() < 1e-8)
    pole.set(side, 0, 0).addScaledVector(axis, -side * axis.x);
  const elbow = shoulder
    .clone()
    .addScaledVector(axis, along)
    .addScaledVector(pole.normalize(), bend);
  return { shoulder, elbow, wrist };
}
function technicalStaffPose(
  actor: TechnicalStaffActor,
  index: number,
  time: number,
  ball: { x: number; z: number },
  energy: number,
  goalAge: number,
  goalTeam: number,
  motion: boolean,
) {
  const seated = actor.seat !== null;
  const t = motion ? time : 0;
  const phase = t * 0.74 + index * 1.91;
  const goal = staffGoalWeight(goalAge, index);
  const cheer = actor.team === goalTeam ? goal : 0;
  const disappointment = actor.team !== goalTeam ? goal : 0;
  const tactical =
    motion && actor.role === "manager"
      ? smooth01((Math.sin(phase) - 0.18) / 0.55) * (0.35 + 0.65 * energy)
      : 0;
  const clap =
    actor.role === "substitute"
      ? Math.max(
          cheer,
          motion
            ? smooth01((Math.sin(phase * 0.57) - 0.48) / 0.42) * energy * 0.7
            : 0,
        )
      : 0;
  const breathing = motion ? 0.012 * Math.sin(t * 1.7 + index * 1.3) : 0;
  const lean =
    (seated ? 0.075 : 0.025) +
    breathing +
    (seated ? energy * 0.05 : 0) +
    disappointment * 0.09 -
    cheer * 0.025;
  const hip = new T.Vector3(0, seated ? 0.714 : 0.938, 0);
  const tilt = new T.Quaternion().setFromAxisAngle(
    new T.Vector3(1, 0, 0),
    lean,
  );
  const upper = (v: T.Vector3) => v.applyQuaternion(tilt).add(hip);
  const head = upper(new T.Vector3(0, 0.565, 0));
  const headYaw =
    clamp(
      -Math.atan2(ball.x - actor.x, Math.max(1, actor.z - ball.z)),
      -0.58,
      0.58,
    ) * 0.8;
  const limbs = [-1, 1].map((side) => {
    const shoulder = upper(new T.Vector3(side * 0.179, 0.445, 0));
    const resting = seated
      ? new T.Vector3(side * 0.102, 0.738, 0.295)
      : new T.Vector3(side * 0.21, 0.977, 0.035);
    const clapping = new T.Vector3(
      side *
        (0.064 +
          (motion ? 0.054 * (0.5 + 0.5 * Math.sin(t * 8.5 + index)) : 0)),
      hip.y + 0.33,
      0.34,
    );
    const celebrating = new T.Vector3(side * 0.24, hip.y + 0.75, 0.18);
    const pointing = new T.Vector3(side * 0.22, hip.y + 0.34, 0.4);
    const wish = resting.clone();
    if (actor.role === "manager" && side === 1) wish.lerp(pointing, tactical);
    if (actor.role === "assistant")
      wish.lerp(new T.Vector3(side * 0.14, hip.y + 0.06, 0.29), 0.65);
    wish.lerp(clapping, clap);
    if (actor.role !== "substitute") wish.lerp(celebrating, cheer);
    wish.lerp(
      new T.Vector3(side * 0.13, hip.y + 0.39, 0.18),
      disappointment * 0.65,
    );
    const arm = staffArmSolve(shoulder, wish, side);
    const legHip = hip.clone().add(new T.Vector3(side * 0.082, -0.025, 0));
    const knee = new T.Vector3(
      side * 0.092,
      seated ? 0.652 : 0.515,
      seated ? 0.385 : 0.032,
    );
    const ankle = new T.Vector3(
      side * 0.098,
      seated ? 0.238 : 0.098,
      seated ? 0.395 : 0.01,
    );
    return { ...arm, legHip, knee, ankle };
  });
  return {
    hip,
    tilt,
    head,
    headYaw,
    limbs,
    goal,
    cheer,
    tactical,
    clap,
    disappointment,
  };
}

// Retarget the licensed standing rig to technical-area gestures and seated
// inverse kinematics. The original animation remains the source of idle motion.
// Morph in the original bind space so clothing follows the same build as skin.
// Per-character uniforms keep skinned geometry, textures and programs shared.
function stadiumIdentity(index: number) {
  const wave = (n: number) => Math.sin((index + 1) * n);
  return {
    face: new T.Vector4(wave(2.13), wave(4.37), wave(1.71), wave(3.53)),
    build: new T.Vector3(wave(1.84), wave(3.76), wave(2.72)),
    cut: index % 5,
    beard: [0.8, 0.35, 0, 0.92, 0.18, 0, 0.68][index % 7]!,
  };
}
function shapeStadiumHuman(
  material: T.MeshStandardMaterial,
  index: number,
  field: boolean,
) {
  const id = stadiumIdentity(index);
  const hair = material.name.endsWith(".short01");
  const skin = material.name.endsWith(".body") || material.name === "Skin";
  const prior = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () =>
    key +
    "-identity-3-" +
    Number(field) +
    "-" +
    Number(hair) +
    "-" +
    Number(skin);
  material.onBeforeCompile = (shader, renderer) => {
    prior.call(material, shader, renderer);
    shader.uniforms.faceShape = { value: id.face };
    shader.uniforms.bodyShape = { value: id.build };
    shader.uniforms.cutType = { value: id.cut };
    shader.uniforms.beardAmount = { value: id.beard };
    if (field && skin) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        "outgoingLight += diffuseColor.rgb * vec3(0.13,0.11,0.095);\n#include <opaque_fragment>",
      );
    }
    shader.vertexShader =
      "uniform vec4 faceShape; uniform vec3 bodyShape; uniform float cutType; varying vec3 humanBind;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      humanBind=position;
      float ax=abs(position.x), h=position.y;
      float chest=smoothstep(.8,1.32,h)*(1.-smoothstep(1.38,1.51,h));
      float waist=smoothstep(.76,1.0,h)*(1.-smoothstep(1.02,1.32,h));
      float torsoMask=1.-smoothstep(.17,.32,ax);
      transformed.x+=position.x*torsoMask*(chest*bodyShape.x*.102+waist*bodyShape.y*.092);
      transformed.z+=position.z*torsoMask*(chest*bodyShape.z*.125+waist*bodyShape.y*.105);
      float cheek=exp(-pow(abs(h-1.621)*40.,2.));
      float jaw=smoothstep(1.505,1.55,h)*(1.-smoothstep(1.57,1.626,h));
      float nose=exp(-pow(ax*61.,2.)-pow(abs(h-1.614)*47.,2.))*smoothstep(${field ? ".064,.098" : ".123,.154"},position.z);
      transformed.x+=position.x*(.155*faceShape.x*jaw+.088*faceShape.y*cheek);
      transformed.z+=.010*faceShape.z*nose+.008*faceShape.w*jaw*smoothstep(.03,.10,position.z);
      transformed.y+=.006*faceShape.w*jaw;
      ${
        hair
          ? `
        float crown=smoothstep(1.68,1.782,h);
        float ripple=sin(position.x*247.+position.z*77.)*sin(position.z*253.+h*107.);
        float lift=cutType<.5?.016:cutType<1.5?-.008:cutType<2.5?.024:cutType<3.5?.009:.013;
        transformed.y+=crown*(lift+(cutType==2.?.007:.002)*ripple);
        transformed.x+=crown*(cutType==0.?.021:cutType==4.?-.018:0.);
        transformed.x+=position.x*crown*(cutType==2.?.26:.04);
        transformed.z+=crown*(cutType==4.?-.006:.003);
      `
          : ""
      }
    `,
      );
    if (skin || hair)
      shader.fragmentShader =
        "varying vec3 humanBind; uniform float beardAmount;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      vec3 bp=humanBind;
      float grain=fract(sin(dot(floor(bp*820.),vec3(12.9898,78.233,41.7)))*43758.5453);
      ${
        hair
          ? `
        float strand=.5+.5*sin(bp.x*1240.+bp.y*134.+sin(bp.z*54.)*6.);
        diffuseColor.rgb*=.72+.24*grain+.23*strand;
      `
          : `
        float side=abs(bp.x);
        float jawLine=1.568+smoothstep(.018,.086,side)*.059;
        float beard=(1.-smoothstep(jawLine-.016,jawLine+.008,bp.y))*smoothstep(1.503,1.537,bp.y);
        float lip=1.-smoothstep(.002,.008,abs(bp.y-1.586+.15*side));
        beard=max(beard,lip*(1.-smoothstep(.019,.032,side)));
        beard*=smoothstep(.033,.085,bp.z)*(1.-smoothstep(.07,.086,side));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.024,.016,.012),beard*beardAmount*(.66+.34*grain));
      `
      }
    `,
        );
  };
}

// All panel and cuff placement uses metres in the field rig's rest pose.
function finishMatchKit(material: T.MeshStandardMaterial, trim: string) {
  const part = material.name;
  const detail =
    part === "Jersey"
      ? `
    // Suppress the repeating torso UV print on curved sleeve caps.
    float yoke=smoothstep(1.405,1.43,hKit)+smoothstep(.142,.17,xKit);
    vec3 panelColor=threadColor.g>threadColor.r ? vec3(.61,.66,.64) :
      (threadColor.r>.55 ? vec3(.017,.029,.105) : vec3(.47,.285,.036));
    diffuseColor.rgb=mix(diffuseColor.rgb,panelColor,clamp(yoke,0.,1.));
    float collar=smoothstep(1.454,1.461,hKit)*(1.-smoothstep(.081,.109,xKit));
    float shoulder=(1.-smoothstep(.0015,.0015+edgeAA,abs(hKit+.22*xKit-1.468)))*smoothstep(.105,.145,xKit)*(1.-smoothstep(.158,.182,xKit));
    float seam=1.-smoothstep(.002,.002+edgeAA,abs(xKit-.151-.036*smoothstep(1.16,1.4,hKit)));
    float underarm=smoothstep(.14,.185,xKit)*(1.-smoothstep(1.30,1.38,hKit));
    diffuseColor.rgb*=1.-.23*underarm-.16*seam;
    diffuseColor.rgb=mix(diffuseColor.rgb,threadColor,max(collar,shoulder*.8));
    float fold=sin(hKit*143.+sin(34.*xKit+fKit.z*12.)*1.6);
    diffuseColor.rgb*=1.+.045*fold*(1.-smoothstep(1.02,1.25,hKit));
  `
      : part === "Shorts"
        ? `
    float hem=1.-smoothstep(.003,.003+edgeAA,abs(hKit-.681));
    float band=1.-smoothstep(.004,.004+edgeAA,abs(fKit.z-.014));
    diffuseColor.rgb=mix(diffuseColor.rgb,threadColor,max(.7*hem,band*smoothstep(.132,.155,xKit)));
  `
        : `
    float cuff=1.-smoothstep(.003,.003+edgeAA,abs(abs(hKit-.402)-.009));
    diffuseColor.rgb=mix(diffuseColor.rgb,threadColor,cuff);
    diffuseColor.rgb*=1.+.045*cos(atan(fKit.z, xKit-.10)*56.)*(1.-smoothstep(.002,.006,edgeAA));
  `;
  material.customProgramCacheKey = () => "football-trim-v1-" + part;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.threadColor = { value: new T.Color(trim) };
    shader.vertexShader =
      "varying vec3 fKit;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nfKit=position;",
      );
    shader.fragmentShader =
      "varying vec3 fKit; uniform vec3 threadColor;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      float xKit=abs(fKit.x),hKit=fKit.y;
      float edgeAA=clamp(fwidth(hKit)+fwidth(xKit),.0006,.004);
      ${detail}
    `,
      );
  };
}

function dressStadiumBoot(
  material: T.MeshStandardMaterial,
  field: boolean,
  index: number,
) {
  material.roughness = 0.48;
  material.customProgramCacheKey = () => "stadium-boot-v2-" + Number(field);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.soleTint = {
      value: new T.Color(
        ["#f4efe2", "#9ddcb6", "#ff7247", "#d2d7e1"][index % 4]!,
      ),
    };
    shader.vertexShader =
      "varying vec3 bootBind;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nbootBind=position;",
      );
    shader.fragmentShader =
      "varying vec3 bootBind; uniform vec3 soleTint;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      float zBoot=bootBind.z;
      float xBoot=abs(bootBind.x)-${field ? "0.10" : "(0.19+0.105*zBoot)"};
      float yBoot=bootBind.y;
      float aaBoot=max(.00035,fwidth(zBoot)+fwidth(yBoot));
      float plate=1.-smoothstep(${field ? ".029,.033" : ".015,.019"},yBoot);
      float heel=1.-smoothstep(-.018,.012,zBoot);
      float tip=smoothstep(.12,.18,zBoot);
      float tongue=(1.-smoothstep(.019,.025,abs(xBoot)))*smoothstep(.025,.04,zBoot)*(1.-smoothstep(.105,.125,zBoot))*smoothstep(.036,.052,yBoot);
      float crossLace=abs(fract((zBoot+.46*abs(xBoot))/.014)-.5)*.014;
      float lace=1.-smoothstep(.001,.001+aaBoot,crossLace);
      vec3 upperBoot=mix(diffuseColor.rgb,soleTint,.65*heel+.24*tip);
      float welt=1.-smoothstep(.001,.001+aaBoot,abs(yBoot-.035-.12*zBoot));
      upperBoot=mix(upperBoot,soleTint,welt*smoothstep(.029,.043,abs(xBoot)));
      upperBoot=mix(upperBoot,vec3(.022),tongue*.62);
      upperBoot=mix(upperBoot,vec3(.84),tongue*lace);
      diffuseColor.rgb=mix(upperBoot,soleTint,plate);
    `,
      );
  };
}
// Garment coordinates come from the unposed mesh so seams follow the skin.
function dressTechnicalStaff(
  material: T.MeshStandardMaterial,
  away: boolean,
  bib: boolean,
  number: number,
  atlas: T.Texture,
) {
  material.roughness = 0.83;
  material.customProgramCacheKey = () => "technical-kit-v3";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.bibAtlas = { value: atlas };
    shader.uniforms.bibIndex = { value: number };
    shader.uniforms.kitTrim = {
      value: new T.Color(away ? "#80d6d0" : "#d44062"),
    };
    shader.uniforms.kitBib = {
      value: new T.Color(away ? "#38babc" : "#efac36"),
    };
    shader.uniforms.wearsBib = { value: bib ? 1 : 0 };
    shader.vertexShader =
      "varying vec3 kitPoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nkitPoint = position;",
      );
    shader.fragmentShader =
      "varying vec3 kitPoint; uniform vec3 kitTrim, kitBib; uniform float wearsBib; uniform float bibIndex; uniform sampler2D bibAtlas;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      float xKit = abs(kitPoint.x), yKit = kitPoint.y;
      float aaKit = clamp(fwidth(xKit) + fwidth(yKit),0.0006,0.005);
      float frontKit = smoothstep(0.035,0.075,kitPoint.z);
      float widthKit = 0.179 - 0.052*smoothstep(1.28,1.48,yKit);
      float panelKit = 1.0-smoothstep(widthKit-aaKit,widthKit+aaKit,xKit);
      float neckKit = length(vec2(xKit,(yKit-1.515)*1.1));
      float vestKit = panelKit*smoothstep(0.121,0.128,neckKit)*smoothstep(0.967,0.978,yKit);
      vec3 clothKit = diffuseColor.rgb;
      float shoulderKit=abs(yKit+.59*xKit-1.523);
      float piping=1.-smoothstep(.002,.002+aaKit,shoulderKit);
      float inset=1.-smoothstep(.002,.002+aaKit,abs(shoulderKit-.009));
      clothKit=mix(clothKit,kitTrim,(piping+.38*inset)*smoothstep(.09,.13,xKit));
      float zipKit=(1.-smoothstep(.0018,.0018+aaKit,xKit))*frontKit;
      clothKit=mix(clothKit,vec3(.17),zipKit);
      float collarKit=1.-smoothstep(.004,.006+aaKit,abs(neckKit-.083));
      clothKit=mix(clothKit,kitTrim,collarKit*frontKit);
      float hem=1.-smoothstep(.002,.004+aaKit,abs(yKit-.99));
      float edging=1.-smoothstep(.002,.005+aaKit,abs(xKit-widthKit+.006));
      vec3 bibColor=kitBib*(1.-.24*max(hem,edging));
      float meshFreq=1.-smoothstep(.001,.004,aaKit);
      bibColor*=1.-.13*meshFreq*step(.58,sin(kitPoint.x*1430.)*cos(yKit*1430.));
      clothKit=mix(clothKit,bibColor,wearsBib*vestKit);
      vec2 printUV=vec2(kitPoint.x/.134,(yKit-1.233)/.155)+.5;
      float ink=texture2D(bibAtlas,vec2((bibIndex+clamp(printUV.x,.01,.99))/6.,clamp(printUV.y,.01,.99))).a;
      clothKit=mix(clothKit,vec3(.018,.028,.055),ink*wearsBib*frontKit);
      float badgeOffset=abs(kitPoint.x-.09);
      float badge=1.-smoothstep(.013,.013+aaKit,max(badgeOffset,abs(yKit-1.362)+badgeOffset*.34));
      clothKit=mix(clothKit,mix(kitTrim,vec3(.88),step(.09,kitPoint.x)),badge*frontKit*(1.-wearsBib));
      float foldKit = sin(115.0*yKit+sin(26.0*xKit)*1.5+kitPoint.z*12.0);
      diffuseColor.rgb = clothKit*(1.0+0.065*foldKit*(1.0-smoothstep(1.02,1.28,yKit)));
      `,
      );
  };
}

function addCoachGlasses(rig: CoachRig) {
  const head = rig.bones.get("head")!;
  rig.model.updateMatrixWorld(true);
  const frame = new T.Group();
  const metal = new T.MeshStandardMaterial({
    color: "#242329",
    roughness: 0.34,
    metalness: 0.45,
  });
  const rim = new T.TorusGeometry(0.026, 0.00165, 6, 24);
  for (const side of [-1, 1]) {
    const lens = new T.Mesh(rim, metal);
    lens.position.set(side * 0.033, 0, 0);
    lens.scale.y = 0.72;
    frame.add(lens);
    const temple = new T.Mesh(new T.BoxGeometry(0.003, 0.004, 0.123), metal);
    temple.position.set(side * 0.069, 0, -0.06);
    temple.rotation.y = -side * 0.16;
    frame.add(temple);
  }
  frame.add(new T.Mesh(new T.BoxGeometry(0.017, 0.003, 0.003), metal));
  const eye = coachBonePoint(head);
  frame.position.set(eye.x, eye.y + 0.05, eye.z + 0.105);
  head.attach(frame);
}

type CoachRig = {
  holder: T.Group;
  model: T.Object3D;
  mixer: T.AnimationMixer;
  duration: number;
  bones: Map<string, T.Bone>;
  baseline: { bone: T.Bone; p: T.Vector3; q: T.Quaternion; s: T.Vector3 }[];
  headScale: T.Vector3;
};
function createCoachRig(
  model: T.Object3D,
  holder: T.Group,
  clip: T.AnimationClip,
  headScale: T.Vector3,
): CoachRig {
  const bones = new Map<string, T.Bone>();
  model.traverse((node) => {
    if ((node as T.Bone).isBone) bones.set(node.name, node as T.Bone);
  });
  const required = [
    "pelvis",
    "head",
    ...["r", "l"].flatMap((side) =>
      ["upperarm", "lowerarm", "hand", "thigh", "calf", "foot"].map(
        (part) => part + "_" + side,
      ),
    ),
  ];
  if (required.some((name) => !bones.has(name)))
    throw new Error("Incomplete coach skeleton.");
  const mixer = new T.AnimationMixer(model);
  mixer.clipAction(clip).play();
  mixer.setTime(0);
  const baseline = [...bones.values()].map((bone) => ({
    bone,
    p: bone.position.clone(),
    q: bone.quaternion.clone(),
    s: bone.scale.clone(),
  }));
  return {
    holder,
    model,
    mixer,
    duration: clip.duration,
    bones,
    baseline,
    headScale,
  };
}
function coachBonePoint(bone: T.Bone) {
  return bone.getWorldPosition(new T.Vector3());
}
function coachAim(bone: T.Bone, direction: T.Vector3, target: T.Vector3) {
  if (!bone.parent || direction.lengthSq() < 1e-10 || target.lengthSq() < 1e-10)
    return;
  const inverse = bone.parent.getWorldQuaternion(new T.Quaternion()).invert();
  const from = direction.clone().normalize().applyQuaternion(inverse);
  const to = target.clone().normalize().applyQuaternion(inverse);
  bone.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(from, to));
  bone.updateWorldMatrix(true, true);
}
function coachPlace(bone: T.Bone, target: T.Vector3) {
  if (bone.parent) bone.position.copy(bone.parent.worldToLocal(target.clone()));
  bone.updateWorldMatrix(true, true);
}
function coachTwoBone(
  upper: T.Bone,
  lower: T.Bone,
  end: T.Bone,
  target: T.Vector3,
  pole: T.Vector3,
  detachedEnd = false,
) {
  const start = coachBonePoint(upper),
    joint = coachBonePoint(lower),
    tip = coachBonePoint(end);
  const a = start.distanceTo(joint),
    b = joint.distanceTo(tip);
  if (a < 0.01 || b < 0.01) return;
  const raw = target.clone().sub(start);
  if (raw.lengthSq() < 1e-10) return;
  const axis = raw.clone().normalize();
  const distance = clamp(raw.length(), Math.abs(a - b) + 0.001, a + b - 0.001);
  const along = (a * a - b * b + distance * distance) / (2 * distance);
  const bend = pole.clone().addScaledVector(axis, -pole.dot(axis)).normalize();
  const knee = start
    .clone()
    .addScaledVector(axis, along)
    .addScaledVector(bend, Math.sqrt(Math.max(0, a * a - along * along)));
  const finish = start.clone().addScaledVector(axis, distance);
  // Sam's feet are independent rig siblings, unlike the linked hand bones.
  const lowerLocal = tip
    .clone()
    .sub(joint)
    .applyQuaternion(lower.getWorldQuaternion(new T.Quaternion()).invert());
  coachAim(upper, joint.clone().sub(start), knee.clone().sub(start));
  const lowerStart = coachBonePoint(lower);
  coachAim(
    lower,
    detachedEnd
      ? lowerLocal.applyQuaternion(lower.getWorldQuaternion(new T.Quaternion()))
      : coachBonePoint(end).sub(lowerStart),
    finish.clone().sub(lowerStart),
  );
  if (detachedEnd) coachPlace(end, finish);
}
function poseCoachRig(
  rig: CoachRig,
  pose: ReturnType<typeof technicalStaffPose>,
  seated: boolean,
  time: number,
  motion: boolean,
  player = false,
) {
  // Restore the previous authored sample before sampling again. AnimationMixer
  // may skip unchanged tracks; without this, static/reduced-motion poses drift.
  for (const { bone, p, q, s } of rig.baseline) {
    bone.position.copy(p);
    bone.quaternion.copy(q);
    bone.scale.copy(s);
  }
  rig.mixer.setTime(motion ? time % rig.duration : 0);
  for (const snapshot of rig.baseline) {
    snapshot.p.copy(snapshot.bone.position);
    snapshot.q.copy(snapshot.bone.quaternion);
    snapshot.s.copy(snapshot.bone.scale);
  }
  rig.holder.updateWorldMatrix(true, true);
  const bone = (name: string) => rig.bones.get(name)!;
  const world = (v: T.Vector3) =>
    rig.holder.localToWorld(v.clone().divideScalar(rig.holder.scale.x));
  const facing = rig.holder.getWorldQuaternion(new T.Quaternion());
  const variation = player ? Math.sin(rig.holder.position.x * 2.73) : 0;
  if (seated) {
    const pelvis = bone("pelvis");
    const hipTarget = world(pose.hip);
    const shift = hipTarget.clone().sub(coachBonePoint(pelvis));
    const feet = ["r", "l"].map((side) => bone("foot_" + side));
    const footTargets = feet.map((foot) => coachBonePoint(foot).add(shift));
    coachPlace(pelvis, hipTarget);
    // Independent foot controls must follow the hip before measuring shin length.
    for (const [i, foot] of feet.entries()) coachPlace(foot, footTargets[i]!);
    // Apply a small forward lean in world space while keeping the hip fixed.
    const spine = bone("spine_01");
    if (spine?.parent) {
      const axis = new T.Vector3(1, 0, 0)
        .applyQuaternion(facing)
        .applyQuaternion(
          spine.parent.getWorldQuaternion(new T.Quaternion()).invert(),
        );
      spine.quaternion.premultiply(
        new T.Quaternion().setFromAxisAngle(
          axis,
          0.1 + variation * 0.08 + pose.disappointment * 0.08,
        ),
      );
      spine.updateWorldMatrix(true, true);
    }
    for (const [i, side] of ["r", "l"].entries()) {
      coachTwoBone(
        bone("thigh_" + side),
        bone("calf_" + side),
        bone("foot_" + side),
        world(pose.limbs[i]!.ankle),
        new T.Vector3(i === 0 ? -0.12 : 0.12, 0, 1).applyQuaternion(facing),
        true,
      );
    }
  }
  for (const [i, side] of ["r", "l"].entries()) {
    const hand = bone("hand_" + side);
    const weight = seated
      ? 1
      : Math.max(pose.goal, i === 1 ? pose.tactical : 0);
    if (weight < 0.001) continue;
    const wish = pose.limbs[i]!.wrist.clone();
    if (seated) {
      // Wrists sit just outside the tablet; fingers rest across its edge.
      wish.lerp(
        new T.Vector3(i === 0 ? -0.155 : 0.155, 0.79, 0.24),
        1 - Math.max(pose.goal, pose.clap),
      );
    }
    if (player) {
      wish.lerp(
        new T.Vector3(
          (i === 0 ? -1 : 1) * (0.145 + variation * 0.032),
          0.79 + variation * 0.017,
          0.31 + variation * 0.045,
        ),
        1 - Math.max(pose.goal, pose.clap),
      );
    }
    const target = coachBonePoint(hand).lerp(world(wish), weight);
    coachTwoBone(
      bone("upperarm_" + side),
      bone("lowerarm_" + side),
      hand,
      target,
      new T.Vector3(i === 0 ? -1 : 1, -0.25, -0.35).applyQuaternion(facing),
    );
    const middle = bone("middle_03_" + side);
    if (seated && middle) {
      const direction = coachBonePoint(middle).sub(coachBonePoint(hand));
      const rest = new T.Vector3(
        i === 0 ? 0.38 : -0.38,
        -0.12,
        0.9,
      ).applyQuaternion(facing);
      coachAim(
        hand,
        direction,
        direction
          .clone()
          .normalize()
          .lerp(rest, 1 - pose.goal),
      );
    }
  }
  const head = bone("head");
  if (head.parent) {
    const axis = new T.Vector3(0, 1, 0).applyQuaternion(
      head.parent.getWorldQuaternion(new T.Quaternion()).invert(),
    );
    head.quaternion.premultiply(
      new T.Quaternion().setFromAxisAngle(
        axis,
        pose.headYaw * 0.72 + variation * 0.18,
      ),
    );
  }
  head.scale.multiply(rig.headScale);
  rig.holder.updateWorldMatrix(true, true);
}

// The same sampled pose drives the photographer, handheld camera and monopod.
// No actual recording or image capture occurs; the shutter response is visual only.
function photographerPose(
  station: PhotographerStation,
  index: number,
  time: number,
  ball: { x: number; y: number; z: number },
  energy: number,
  goalAge: number,
  motion: boolean,
) {
  const t = motion ? time : 0;
  const goal = staffGoalWeight(goalAge, index);
  const cycle = motion
    ? smooth01((Math.sin(t * 0.71 + index * 1.63) + 0.36) / 0.74)
    : 1;
  const raised = Math.max(goal, cycle, energy * 0.88);
  const pan = clamp(
    Math.atan2(
      Math.sin(
        Math.atan2(ball.x - station.x, ball.z - station.z) - station.yaw,
      ),
      Math.cos(
        Math.atan2(ball.x - station.x, ball.z - station.z) - station.yaw,
      ),
    ),
    -1.2,
    1.2,
  );
  const facing = new T.Quaternion().setFromAxisAngle(
    new T.Vector3(0, 1, 0),
    station.yaw + pan * 0.72,
  );
  const hip = new T.Vector3(0, station.seated ? 0.56 : 0.5, 0);
  const lean =
    0.085 + 0.035 * raised + (motion ? 0.008 * Math.sin(t * 1.7 + index) : 0);
  const tilt = new T.Quaternion().setFromAxisAngle(
    new T.Vector3(1, 0, 0),
    lean,
  );
  const upper = (v: T.Vector3) => v.applyQuaternion(tilt).add(hip);
  const head = upper(new T.Vector3(0, 0.565, 0));
  const headYaw = pan * 0.28;
  const headDirection = new T.Quaternion().setFromAxisAngle(
    new T.Vector3(0, 1, 0),
    headYaw,
  );
  const cameraLocal = head
    .clone()
    .add(
      new T.Vector3(
        0.025,
        0.118 - 0.22 * (1 - raised),
        0.15 + 0.025 * (1 - raised),
      ).applyQuaternion(headDirection),
    );
  const cameraTilt =
    clamp(
      Math.atan2(
        cameraLocal.y - ball.y,
        Math.max(0.5, Math.hypot(ball.x - station.x, ball.z - station.z)),
      ),
      -0.13,
      0.26,
    ) +
    (1 - raised) * 0.16;
  const cameraLocalRotation = new T.Quaternion().setFromEuler(
    new T.Euler(cameraTilt, headYaw, 0, "YXZ"),
  );
  const limbs = [-1, 1].map((side, j) => {
    const shoulder = upper(new T.Vector3(side * 0.179, 0.445, 0));
    const grip = PHOTO_GRIPS[j]!;
    const target = new T.Vector3(grip.x, grip.y, grip.z)
      .applyQuaternion(cameraLocalRotation)
      .add(cameraLocal);
    const arm = staffArmSolve(shoulder, target, side);
    const legHip = hip.clone().add(new T.Vector3(side * 0.082, -0.025, 0));
    const down = !station.seated && side === -1;
    const knee = new T.Vector3(
      side * 0.105,
      down ? 0.082 : station.seated ? 0.454 : 0.45,
      down ? 0.13 : 0.38,
    );
    const ankle = new T.Vector3(side * 0.112, 0.098, down ? -0.255 : 0.44);
    return { ...arm, legHip, knee, ankle, target };
  });
  // Subtle electronic shutter/data-write pulse, never a pitch-facing flash.
  const shot =
    motion &&
    raised > 0.87 &&
    (((t * 4.4 + index * 0.68) % 1) + 1) % 1 < 0.2 &&
    (energy > 0.34 || goal > 0.12 || Math.sin(t * 0.81 + index) > 0.2);
  return {
    hip,
    tilt,
    head,
    headYaw,
    limbs,
    goal,
    cheer: 0,
    tactical: 0,
    clap: 0,
    disappointment: 0,
    facing,
    cameraLocal,
    cameraLocalRotation,
    raised,
    shot,
    pan,
  };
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
        const patches =
          Math.sin(x * 0.038 + Math.sin(y * 0.031) * 2) *
          Math.cos(y * 0.048 + x * 0.006) *
          2.8;
        const value = grain * 15 + broad + blade + patches;
        const i = (y * canvas.width + x) * 4;
        pixels[i] = (cut ? 57 : 49) + value * 0.65;
        pixels[i + 1] = (cut ? 111 : 101) + value;
        pixels[i + 2] = (cut ? 37 : 32) + value * 0.52;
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

// Original, seamless PBR tiles in linear-data/sRGB-color pairs. The same
// pixels feed the procedural renderer and embedded detailed GLBs.
type StadiumSurface =
  | "concrete"
  | "membrane"
  | "steel"
  | "cladding"
  | "soffit"
  | "glass"
  | "solar"
  | "turf"
  | "skin"
  | "kit"
  | "hair"
  | "leather"
  | "knit";
function surfaceNoise(
  u: number,
  v: number,
  nx: number,
  ny: number,
  seed: number,
): number {
  const x = u * nx,
    y = v * ny,
    ix = Math.floor(x),
    iy = Math.floor(y);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const hash = (a: number, b: number) => {
    let h =
      Math.imul((((a % nx) + nx) % nx) + seed, 374761393) ^
      Math.imul((((b % ny) + ny) % ny) + 19, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295 - 0.5;
  };
  const sx = smooth(x - ix),
    sy = smooth(y - iy);
  return T.MathUtils.lerp(
    T.MathUtils.lerp(hash(ix, iy), hash(ix + 1, iy), sx),
    T.MathUtils.lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), sx),
    sy,
  );
}
function createStadiumSurfacePixels(kind: StadiumSurface, size = 128) {
  const baseColor = new Uint8ClampedArray(size * size * 4);
  const normal = new Uint8ClampedArray(baseColor.length);
  const metallicRoughness = new Uint8ClampedArray(baseColor.length);
  const emissive =
    kind === "glass" ? new Uint8ClampedArray(baseColor.length) : undefined;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size,
        v = (y + 0.5) / size;
      const broad = surfaceNoise(u, v, 5, 5, 23);
      const grain = surfaceNoise(u, v, 64, 64, 71);
      const medium = surfaceNoise(u, v, 17, 23, 37);
      const weave = Math.sin(u * TAU * 24) * Math.sin(v * TAU * 24);
      const brushed = surfaceNoise(u, v, 64, 5, 17);
      const edge = Math.min(u, 1 - u, v, 1 - v);
      const seam = edge < 0.018 ? 1 - edge / 0.018 : 0;
      let r = 0,
        g = 0,
        b = 0,
        rough = 0.8,
        metal = 0,
        h = 0,
        e = 0;
      switch (kind) {
        case "concrete": {
          const pore = Math.max(0, -grain - 0.23);
          const n = broad * 19 + medium * 14 + grain * 21 - pore * 34;
          r = 200 + n;
          g = 197 + n;
          b = 190 + n;
          rough = 0.82 + medium * 0.13 + grain * 0.12;
          h = broad * 0.13 + medium * 0.16 + grain * 0.13 - pore * 0.45;
          break;
        }
        case "membrane": {
          const n = broad * 5 + weave * 3.4 + grain * 4 - seam * 11;
          r = 239 + n;
          g = 234 + n;
          b = 224 + n;
          rough = 0.79 + weave * 0.045 + grain * 0.04;
          h = weave * 0.024 + grain * 0.025 + seam * 0.065;
          break;
        }
        case "steel":
        case "cladding":
        case "soffit": {
          const rib = kind === "steel" ? 0 : Math.cos(u * TAU * 8);
          const n =
            brushed * 13 +
            broad * 7 +
            rib * 4 -
            (kind === "steel" ? 0 : seam * 16);
          const base = kind === "steel" ? 169 : kind === "cladding" ? 171 : 187;
          r = base + n;
          g = base + 6 + n;
          b = base + 10 + n;
          rough =
            (kind === "steel" ? 0.35 : kind === "cladding" ? 0.43 : 0.59) +
            brushed * 0.14;
          metal = kind === "steel" ? 0.83 : kind === "cladding" ? 0.66 : 0.38;
          h =
            brushed * 0.045 + rib * 0.04 + (kind === "steel" ? 0 : seam * 0.08);
          break;
        }
        case "glass": {
          const frame =
            Math.min(u, 1 - u, v, 1 - v) < 0.029 || Math.abs(v - 0.54) < 0.009;
          const n = broad * 5 + grain * 3 + 9 * Math.cos(v * TAU);
          r = frame ? 108 + n : 66 + n;
          g = frame ? 114 + n : 91 + n;
          b = frame ? 121 + n : 113 + n;
          rough = frame ? 0.46 : 0.15 + broad * 0.035;
          metal = frame ? 0.65 : 0;
          h = frame ? 0.09 : broad * 0.012;
          // Lit interiors are approximate radiance, not a transparent room.
          e = frame
            ? 0
            : (0.16 + 0.72 * Math.exp(-((v - 0.7) ** 2) / 0.065)) *
              (u > 0.12 && u < 0.88 ? 1 : 0.35);
          break;
        }
        case "solar": {
          const grid = (u * 8) % 1 < 0.06 || (v * 8) % 1 < 0.06;
          r = grid ? 109 : 30 + grain * 6;
          g = grid ? 125 : 45 + grain * 8;
          b = grid ? 139 : 66 + grain * 12;
          rough = 0.32;
          metal = 0.36;
          h = grid ? 0.015 : 0;
          break;
        }
        case "skin": {
          const pore = Math.max(0, -grain - 0.19);
          const n = broad * 4 + medium * 6 + grain * 7 - pore * 9;
          r = 246 + n;
          g = 244 + n;
          b = 241 + n;
          rough = 0.56 + medium * 0.12 + grain * 0.045;
          h = grain * 0.055 - pore * 0.08;
          break;
        }
        case "kit":
        case "knit": {
          const stitch =
            kind === "knit"
              ? Math.cos(u * TAU * 20) * Math.sin(v * TAU * 14)
              : weave;
          const n =
            medium * 8 + grain * 8 + stitch * (kind === "knit" ? 13 : 5);
          r = 244 + n;
          g = 242 + n;
          b = 239 + n;
          rough = 0.84 + stitch * 0.05 + grain * 0.07;
          h = stitch * (kind === "knit" ? 0.1 : 0.035) + grain * 0.035;
          break;
        }
        case "hair": {
          const strand = Math.sin(u * TAU * 43 + Math.sin(v * TAU * 3) * 1.8);
          const n = brushed * 20 + strand * 17 + grain * 7;
          r = 220 + n;
          g = 214 + n;
          b = 207 + n;
          rough = 0.66 + brushed * 0.12;
          h = strand * 0.085 + brushed * 0.11;
          break;
        }
        case "leather": {
          const n = medium * 6 + grain * 12;
          r = 239 + n;
          g = 238 + n;
          b = 236 + n;
          rough = 0.44 + grain * 0.12;
          h = grain * 0.05;
          break;
        }
        case "turf": {
          const blade =
            Math.sin((u * 43 + v * 4) * TAU) * 0.5 +
            surfaceNoise(u, v, 64, 16, 19);
          const n = broad * 10 + medium * 9 + blade * 8;
          r = 62 + n * 0.8;
          g = 112 + n;
          b = 39 + n * 0.56;
          rough = 0.79 + blade * 0.095 + medium * 0.04;
          h = blade * 0.19 + grain * 0.11;
          break;
        }
      }
      const i = (y * size + x) * 4;
      baseColor.set([r, g, b, 255], i);
      metallicRoughness.set([255, rough * 255, metal * 255, 255], i);
      emissive?.set([184 * e, 142 * e, 92 * e, 255], i);
      height[y * size + x] = h;
    }
  const at = (x: number, y: number) =>
    height[((y + size) % size) * size + ((x + size) % size)]!;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = at(x - 1, y) - at(x + 1, y),
        dy = at(x, y + 1) - at(x, y - 1);
      const len = Math.hypot(dx, dy, 1);
      normal.set(
        [
          ((dx / len) * 0.5 + 0.5) * 255,
          ((dy / len) * 0.5 + 0.5) * 255,
          ((1 / len) * 0.5 + 0.5) * 255,
          255,
        ],
        (y * size + x) * 4,
      );
    }
  return { baseColor, normal, metallicRoughness, emissive };
}

// Original modeled LED cabinet dimensions, not surveyed venue hardware.
const LED_BOARD_LAYOUT = {
  cabinetWidth: 2,
  cabinetGap: 0.018,
  screenHeight: 0.9,
  centerY: 0.57,
  touchlineZ: 38.25,
  goalLineX: 56.8,
  longCount: 56,
  shortCount: 38,
  repeatMetres: 8,
  pixelPitch: 0.01,
  spillRange: 3.2,
} as const;
const LED_CAMPAIGNS = [
  {
    title: "CAMP NOU",
    bg: "#183b84",
    accent: "#a32950",
    fg: "#f2f5ff",
    spill: "#779dff",
  },
  {
    title: "BEYOND THE STANDS",
    bg: "#811f3f",
    accent: "#bd8b39",
    fg: "#fff0d0",
    spill: "#ef7397",
  },
  {
    title: "THE BEAUTIFUL GAME",
    bg: "#d8e0db",
    accent: "#23495a",
    fg: "#152d40",
    spill: "#dae9f0",
  },
  {
    title: "FOOTBALL IS CULTURE",
    bg: "#15516a",
    accent: "#49b9ad",
    fg: "#e8fff7",
    spill: "#78cddc",
  },
] as const;
const LED_CYCLE = { hold: 7, transition: 1.25 } as const;
const LED_LIGHTING = {
  daylight: { brightness: 0.75, spill: 0.04 },
  sunset: { brightness: 0.92, spill: 0.24 },
  night: { brightness: 1.25, spill: 0.65 },
} as const;
function ledPlayback(seconds: number, animate: boolean) {
  const span = LED_CYCLE.hold + LED_CYCLE.transition;
  const elapsed =
    animate && Number.isFinite(seconds) ? Math.max(seconds, 0) : 0;
  const index = Math.floor(elapsed / span) % LED_CAMPAIGNS.length;
  const progress = Math.max(
    0,
    Math.min(1, ((elapsed % span) - LED_CYCLE.hold) / LED_CYCLE.transition),
  );
  return {
    index,
    next: (index + 1) % LED_CAMPAIGNS.length,
    blend: progress * progress * (3 - 2 * progress),
  };
}
function ledCabinetPlacements() {
  const parts: { x: number; z: number; yaw: number; offset: number }[] = [];
  const l = LED_BOARD_LAYOUT;
  for (const short of [false, true]) {
    const count = short ? l.shortCount : l.longCount;
    for (const direction of [-1, 1]) {
      const yaw = short
        ? (-direction * Math.PI) / 2
        : direction > 0
          ? Math.PI
          : 0;
      for (let i = 0; i < count; i++) {
        const along = (i - (count - 1) / 2) * l.cabinetWidth;
        parts.push({
          x: short ? direction * l.goalLineX : direction > 0 ? -along : along,
          z: short ? direction * along : direction * l.touchlineZ,
          yaw,
          offset: i * l.cabinetWidth + l.cabinetGap / 2 + 0.012,
        });
      }
    }
  }
  return parts;
}
const LED_SPILL_GLSL = `
float stLedGroundSpill(vec2 p) {
  vec2 a=abs(p);
  float dZ=${LED_BOARD_LAYOUT.touchlineZ.toFixed(2)}-a.y;
  float dX=${LED_BOARD_LAYOUT.goalLineX.toFixed(2)}-a.x;
  float zSpill=step(0.0,dZ)*(1.0-smoothstep(0.0,${LED_BOARD_LAYOUT.spillRange.toFixed(2)},dZ))*(1.0-smoothstep(${((LED_BOARD_LAYOUT.longCount * LED_BOARD_LAYOUT.cabinetWidth) / 2 - 0.2).toFixed(2)},${((LED_BOARD_LAYOUT.longCount * LED_BOARD_LAYOUT.cabinetWidth) / 2).toFixed(2)},a.x));
  float xSpill=step(0.0,dX)*(1.0-smoothstep(0.0,${LED_BOARD_LAYOUT.spillRange.toFixed(2)},dX))*(1.0-smoothstep(${((LED_BOARD_LAYOUT.shortCount * LED_BOARD_LAYOUT.cabinetWidth) / 2 - 0.2).toFixed(2)},${((LED_BOARD_LAYOUT.shortCount * LED_BOARD_LAYOUT.cabinetWidth) / 2).toFixed(2)},a.y));
  return max(zSpill,xSpill);
}`;

// The field is modeled in metres. The paint is a continuous world-space
// mask, rather than an image stretched over the pitch and clipped at its edges.
const TURF_FIELD = {
  halfLength: 52.5,
  halfWidth: 34,
  paint: 0.12,
  spotRadius: 0.11,
} as const;
// IFAB Law 1.9 defines the technical area relative to the designated seating
// and touchline. Dash cadence, stroke width and rear boundary are illustrative
// scene choices. Positive Z is the dugout touchline; do not mirror to other side.
const TECHNICAL_AREA = {
  center: DUGOUT_LAYOUT.centers[1],
  halfWidth: DUGOUT_LAYOUT.halfWidth + 1 - 0.05,
  front: TURF_FIELD.halfWidth + 1 + 0.05,
  back: DUGOUT_LAYOUT.back + 0.5,
  paint: 0.1,
  dash: 0.55,
  horizontalIntervals: 15,
  verticalIntervals: 3,
} as const;
// The line center is inset half a stroke so its outer edge is exactly one
// metre from the touchline and the shelter's outer ends. End dashes meet at
// the corners and are clipped to the edge length, with a rounded paint cap.
const TECHNICAL_AREA_PAINT_GLSL = `
float stTechnicalDash(float along,float across,float span,float intervals) {
  float spacing=span/intervals;
  float center=floor(clamp(along,0.0,span)/spacing+.5)*spacing;
  float halfCore=${((TECHNICAL_AREA.dash - TECHNICAL_AREA.paint) / 2).toFixed(3)};
  float lo=max(center-halfCore,0.0);
  float hi=min(center+halfCore,span);
  return length(vec2(max(max(lo-along,along-hi),0.0),across))-${(TECHNICAL_AREA.paint / 2).toFixed(3)};
}
float stTechnicalPaint(vec2 point) {
  float edge=clamp(max(length(dFdx(point)),length(dFdy(point)))*.54,.004,.18);
  float x=abs(point.x)-${TECHNICAL_AREA.center.toFixed(2)};
  float front=${TECHNICAL_AREA.front.toFixed(2)}, back=${TECHNICAL_AREA.back.toFixed(2)};
  float halfWidth=${TECHNICAL_AREA.halfWidth.toFixed(2)};
  if(point.y<front-.3 || point.y>back+.3 || abs(x)>halfWidth+.3) return 0.0;
  float horizontal=stTechnicalDash(x+halfWidth,min(abs(point.y-front),abs(point.y-back)),2.0*halfWidth,${TECHNICAL_AREA.horizontalIntervals}.0);
  float vertical=stTechnicalDash(point.y-front,abs(abs(x)-halfWidth),back-front,${TECHNICAL_AREA.verticalIntervals}.0);
  return 1.0-smoothstep(-edge,edge,min(horizontal,vertical));
}`;
const TURF_PAINT_GLSL = `
float stPitchPaint(vec2 point) {
  vec2 p=abs(point);
  float edge=clamp(max(length(dFdx(point)),length(dFdy(point)))*.54,.007,.3);
  if (p.x>${TURF_FIELD.halfLength.toFixed(2)} || p.y>${TURF_FIELD.halfWidth.toFixed(2)}) return 0.0;
  float d=min(min(abs(p.x-${(TURF_FIELD.halfLength - TURF_FIELD.paint / 2).toFixed(2)}),abs(p.y-${(TURF_FIELD.halfWidth - TURF_FIELD.paint / 2).toFixed(2)})),p.x);
  d=min(d,abs(length(p)-9.15));
  d=min(d,length(vec2(abs(p.x-36.0),max(p.y-20.16,0.0))));
  d=min(d,length(vec2(max(36.0-p.x,0.0),abs(p.y-20.16))));
  d=min(d,length(vec2(abs(p.x-47.0),max(p.y-9.16,0.0))));
  d=min(d,length(vec2(max(47.0-p.x,0.0),abs(p.y-9.16))));
  vec2 penalty=vec2(p.x-41.5,p.y);
  if(p.x<=36.0) d=min(d,abs(length(penalty)-9.15));
  d=min(d,abs(length(vec2(52.5,34.0)-p)-1.0));
  float signedDistance=min(d-${(TURF_FIELD.paint / 2).toFixed(2)},min(length(p),length(penalty))-${TURF_FIELD.spotRadius.toFixed(2)});
  return 1.0-smoothstep(-edge,edge,signedDistance);
}`;
// Mipmapped data texture: root/tip grain plus two signed normal slopes. No
// downloaded photography; the grain is seamless and reproducible.
function createTurfDetailPixels(size = 256): Uint8Array {
  const data = new Uint8Array(size * size * 4),
    height = new Float32Array(size * size);
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = z / size;
      const fine = surfaceNoise(u, v, 97, 67, 285);
      const leaf = surfaceNoise(u, v, 54, 111, 372);
      const roots = surfaceNoise(u, v, 24, 29, 428);
      height[z * size + x] = fine * 0.3 + leaf * 0.55 + roots * 0.15;
    }
  const at = (x: number, z: number) =>
    height[((z + size) % size) * size + ((x + size) % size)]!;
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const i = (z * size + x) * 4;
      data.set(
        [
          Math.round(clamp(0.5 + at(x, z) * 1.6, 0, 1) * 255),
          Math.round(
            clamp(0.5 + (at(x - 1, z) - at(x + 1, z)) * 0.8, 0, 1) * 255,
          ),
          Math.round(
            clamp(0.5 + (at(x, z - 1) - at(x, z + 1)) * 0.8, 0, 1) * 255,
          ),
          Math.round(
            clamp(
              0.5 +
                surfaceNoise(x / size, z / size, 5, 5, 981) * 0.8 +
                surfaceNoise(x / size, z / size, 12, 12, 243) * 0.2,
              0,
              1,
            ) * 255,
          ),
        ],
        i,
      );
    }
  return data;
}
const GRASS_TILE_GRID = { high: 18, performance: 13 } as const;
const GRASS_BLADES_PER_CLUMP = 3;
function grassTileTriangles(quality: QualityProfile["name"]) {
  return GRASS_TILE_GRID[quality] ** 2 * GRASS_BLADES_PER_CLUMP * 3;
}
const GRASS_TILE_LIMIT = 169;
function grassRadius(quality: QualityProfile["name"]) {
  return quality === "high" ? 6.0 : 3.3;
}
function grassTiles(x: number, z: number, quality: QualityProfile["name"]) {
  const radius = grassRadius(quality),
    span = Math.ceil(radius + Math.SQRT1_2);
  const tiles: { x: number; z: number; rotation: number }[] = [];
  for (let dz = -span; dz <= span; dz++)
    for (let dx = -span; dx <= span; dx++) {
      const ix = Math.floor(x) + dx,
        iz = Math.floor(z) + dz;
      const cx = ix + 0.5,
        cz = iz + 0.5;
      if (
        Math.hypot(cx - x, cz - z) > radius + 1.45 ||
        Math.abs(cx) > 57 ||
        Math.abs(cz) > 38.5
      )
        continue;
      const hash = (Math.imul(ix, 73856093) ^ Math.imul(iz, 19349663)) >>> 0;
      tiles.push({ x: cx, z: cz, rotation: ((hash % 4) * Math.PI) / 2 });
    }
  return tiles
    .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))
    .slice(0, GRASS_TILE_LIMIT);
}
function createGrassTileGeometry(quality: QualityProfile["name"]) {
  const grid = GRASS_TILE_GRID[quality];
  const p: number[] = [],
    roots: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  let seed = 45191;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
  for (let z = 0; z < grid; z++)
    for (let x = 0; x < grid; x++) {
      const cx = (x + 0.15 + rand() * 0.7) / grid - 0.5,
        cz = (z + 0.15 + rand() * 0.7) / grid - 0.5;
      for (let b = 0; b < GRASS_BLADES_PER_CLUMP; b++) {
        const rx = cx + (rand() - 0.5) * 0.039,
          rz = cz + (rand() - 0.5) * 0.039;
        const a = rand() * TAU,
          w = 0.0027 + rand() * 0.0025,
          h = 0.016 + rand() * 0.022,
          bend = 0.004 + rand() * 0.01;
        const sx = Math.cos(a) * w,
          sz = Math.sin(a) * w,
          bx = -Math.sin(a) * bend,
          bz = Math.cos(a) * bend;
        const start = p.length / 3;
        p.push(
          rx - sx,
          0,
          rz - sz,
          rx + sx,
          0,
          rz + sz,
          rx + bx * 0.45 - sx * 0.63,
          h * 0.58,
          rz + bz * 0.45 - sz * 0.63,
          rx + bx * 0.45 + sx * 0.63,
          h * 0.58,
          rz + bz * 0.45 + sz * 0.63,
          rx + bx,
          h,
          rz + bz,
        );
        for (const y of [0, 0, 0.58, 0.58, 1]) {
          roots.push(rx, rz);
          const value = (0.63 + y * 0.56) * (0.91 + rand() * 0.18);
          colors.push(value * 0.98, value, value * 0.87);
        }
        indices.push(
          start,
          start + 1,
          start + 2,
          start + 1,
          start + 3,
          start + 2,
          start + 2,
          start + 3,
          start + 4,
        );
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("stGrassRoot", new T.Float32BufferAttribute(roots, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
const FABRIC_TRANSMISSION = 0.14;
// Fast visual estimate of sunlight reaching the deck through the membrane.
// The projection uses the modeled canopy envelope, not an optical survey.
const MEMBRANE_LIGHT_ENVELOPE = {
  height: 55.6,
  inner: [61, 45],
  outer: [94.281, 78.741],
} as const;
function stadiumMembraneMask(point: T.Vector3, sun: T.Vector3): number {
  const { height, inner, outer } = MEMBRANE_LIGHT_ENVELOPE;
  if (sun.y <= 0.015 || point.y >= height) return 0;
  const travel = (height - point.y) / sun.y;
  const x = point.x + sun.x * travel,
    z = point.z + sun.z * travel;
  const radius = (axes: readonly number[], p: number) =>
    (Math.abs(x / axes[0]!) ** p + Math.abs(z / axes[1]!) ** p) ** (1 / p);
  return (
    T.MathUtils.smoothstep(radius(inner, 4.2), 0.98, 1.04) *
    (1 - T.MathUtils.smoothstep(radius(outer, 4), 0.97, 1.03))
  );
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
    environment: 0.48,
    sky: 1.15,
    hemi: 0.92,
    sun: 2.8,
    sunPosition: [-110, 185, 95],
    sunColor: "#fff1da",
    skyColor: "#c9dfff",
    groundColor: "#77766a",
    fill: 0.23,
    flood: 0,
    roofBounce: 0,
    fabricSky: 0.75,
    turfEmission: 0,
  },
  sunset: {
    exposure: 0.96,
    environment: 0.47,
    sky: 0.92,
    hemi: 0.73,
    sun: 2.35,
    sunPosition: [-175, 51, 95],
    sunColor: "#ffc28b",
    skyColor: "#bfcde9",
    groundColor: "#8a735e",
    fill: 0.24,
    flood: 10500,
    roofBounce: 0.16,
    fabricSky: 0.38,
    turfEmission: 0,
  },
  night: {
    exposure: 1.04,
    environment: 0.3,
    sky: 0.75,
    hemi: 0.6,
    sun: 0,
    sunPosition: [-110, 185, 95],
    sunColor: "#dce7fc",
    skyColor: "#c9d7ef",
    groundColor: "#747b69",
    fill: 0.22,
    flood: 12500,
    roofBounce: 0.32,
    fabricSky: 0,
    turfEmission: 0,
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
    night ? "#0b1527" : sunset ? "#5b79aa" : "#568fca",
  );
  const horizon = new T.Color(
    night ? "#273647" : sunset ? "#aeb4c9" : "#b8d0e5",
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

// Four original editorial graphics in one mipmapped atlas. No sponsor logos,
// remote images or per-frame canvas uploads. All cabinets share this texture.
function createLedCampaignAtlas(): T.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 128 * LED_CAMPAIGNS.length;
  const ctx = require2d(canvas);
  for (let i = 0; i < LED_CAMPAIGNS.length; i++) {
    const { title, bg, accent, fg } = LED_CAMPAIGNS[i]!;
    const y = i * 128;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, 1024, 128);
    ctx.clip();
    ctx.fillStyle = bg;
    ctx.fillRect(0, y, 1024, 128);
    ctx.fillStyle = accent;
    for (const x of [0, 900]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 124, y);
      ctx.lineTo(x + 62, y + 128);
      ctx.lineTo(x - 62, y + 128);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 0.38;
    ctx.fillRect(126, y + 17, 772, 2);
    ctx.fillRect(126, y + 109, 772, 2);
    ctx.globalAlpha = 1;
    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 68px Arial, sans-serif";
    ctx.fillText(title, 512, y + 65, 730);
    ctx.restore();
  }
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = T.RepeatWrapping;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.generateMipmaps = true;
  return t;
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

// Sectional roof/back shell: the entrance stays open and a smooth canopy
// transitions into a vertical glazed rear wall. All coordinates in metres.
function dugoutShelterCurve() {
  const p = (y: number, z: number) => new T.Vector3(0, y, z);
  const path = new T.CurvePath<T.Vector3>();
  path.add(
    new T.CubicBezierCurve3(
      p(2.19, 35.24),
      p(2.42, 35.44),
      p(2.53, 35.78),
      p(2.49, 36.06),
    ),
  );
  path.add(
    new T.CubicBezierCurve3(
      p(2.49, 36.06),
      p(2.49, 36.43),
      p(2.31, 36.87),
      p(2.02, 36.99),
    ),
  );
  path.add(
    new T.CubicBezierCurve3(
      p(2.02, 36.99),
      p(1.78, 37.04),
      p(1.24, 37.04),
      p(0.17, 37.04),
    ),
  );
  return path;
}
function dugoutSeatOrigins() {
  return DUGOUT_LAYOUT.centers.flatMap((center, team) =>
    Array.from({ length: DUGOUT_LAYOUT.seats }, (_, index) => ({
      x:
        center +
        (index - (DUGOUT_LAYOUT.seats - 1) / 2) * DUGOUT_LAYOUT.spacing,
      z: DUGOUT_LAYOUT.seatZ,
      team,
      index,
    })),
  );
}
function createDugoutGlazingGeometry() {
  const curve = dugoutShelterCurve(),
    p: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  const steps = 36,
    half = 6.42,
    bay = (half * 2) / DUGOUT_LAYOUT.bays;
  for (let i = 0; i < DUGOUT_LAYOUT.bays; i++) {
    const left = -half + i * bay + 0.014,
      right = left + bay - 0.028,
      base = p.length / 3;
    for (let j = 0; j <= steps; j++) {
      const v = j / steps,
        q = curve.getPoint(v);
      for (const x of [left, right]) {
        p.push(x, q.y, q.z);
        uv.push(x / (half * 2) + 0.5, v);
      }
    }
    for (let j = 0; j < steps; j++) {
      const a = base + j * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
function createDugoutEndGlazing() {
  const curve = dugoutShelterCurve(),
    shape = new T.Shape();
  const start = curve.getPoint(0);
  shape.moveTo(-start.z, start.y);
  for (let i = 1; i <= 36; i++) {
    const q = curve.getPoint(i / 36);
    shape.lineTo(-q.z, q.y);
  }
  shape.lineTo(-35.24, DUGOUT_LAYOUT.floor + 0.02);
  shape.closePath();
  const g = new T.ShapeGeometry(shape);
  g.rotateY(Math.PI / 2);
  return g;
}
type DugoutCushionRing = readonly [
  y: number,
  halfWidth: number,
  halfDepth: number,
  depthCenter: number,
];
// Soft sculpted upholstery lofts with sealed ends, smooth surface normals and
// UVs. The seat pad, back shell, center cushion and bolsters remain separate.
const DUGOUT_BACK_SHELL: readonly DugoutCushionRing[] = [
  [0.61, 0.18, 0.034, 0.265],
  [0.65, 0.31, 0.063, 0.285],
  [0.77, 0.345, 0.082, 0.3],
  [1.0, 0.318, 0.073, 0.348],
  [1.23, 0.327, 0.075, 0.405],
  [1.38, 0.35, 0.07, 0.445],
  [1.49, 0.295, 0.057, 0.47],
  [1.55, 0.19, 0.034, 0.49],
  [1.57, 0.035, 0.012, 0.495],
];
const DUGOUT_BACK_CUSHION: readonly DugoutCushionRing[] = [
  [0.69, 0.18, 0.02, 0.225],
  [0.75, 0.245, 0.055, 0.24],
  [0.91, 0.24, 0.059, 0.27],
  [1.1, 0.232, 0.06, 0.32],
  [1.3, 0.255, 0.064, 0.365],
  [1.43, 0.24, 0.055, 0.4],
  [1.48, 0.17, 0.024, 0.42],
  [1.5, 0.025, 0.008, 0.43],
];
const DUGOUT_BOLSTER: readonly DugoutCushionRing[] = [
  [0.73, 0.024, 0.021, 0.225],
  [0.8, 0.074, 0.062, 0.23],
  [1.0, 0.072, 0.06, 0.285],
  [1.23, 0.062, 0.055, 0.34],
  [1.38, 0.074, 0.047, 0.38],
  [1.46, 0.029, 0.021, 0.415],
];
const DUGOUT_PAN: readonly DugoutCushionRing[] = [
  [0.5, 0.23, 0.22, -0.025],
  [0.53, 0.326, 0.275, -0.025],
  [0.57, 0.337, 0.295, -0.04],
  [0.62, 0.326, 0.286, -0.04],
  [0.66, 0.28, 0.245, -0.038],
  [0.675, 0.15, 0.17, -0.03],
];
function createDugoutCushionGeometry(
  profile: readonly DugoutCushionRing[],
  segments = 24,
) {
  const p: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  const stride = segments + 1;
  for (let j = 0; j < profile.length; j++) {
    const [y, w, d, center] = profile[j]!;
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * TAU,
        c = Math.cos(a),
        t = Math.sin(a);
      p.push(
        Math.sign(c) * Math.pow(Math.abs(c), 0.62) * w,
        y,
        center + Math.sign(t) * Math.pow(Math.abs(t), 0.62) * d,
      );
      uv.push(
        i / segments,
        (y - profile[0]![0]) /
          (profile[profile.length - 1]![0] - profile[0]![0]),
      );
    }
  }
  for (let j = 0; j < profile.length - 1; j++)
    for (let i = 0; i < segments; i++) {
      const a = j * stride + i,
        b = a + 1,
        c = a + stride,
        d = c + 1;
      index.push(a, c, b, b, c, d);
    }
  for (const side of [0, 1]) {
    const row = side ? profile.length - 1 : 0,
      [y, , , z] = profile[row]!,
      center = p.length / 3;
    p.push(0, y, z);
    uv.push(0.5, side);
    for (let i = 0; i < segments; i++) {
      const a = row * stride + i;
      index.push(center, side ? a + 1 : a, side ? a : a + 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  // The texture seam duplicates a ring vertex; average its normals so the
  // upholstery has no hard seam in the lighting response.
  const normals = g.getAttribute("normal");
  const v = new T.Vector3(),
    w = new T.Vector3();
  for (let j = 0; j < profile.length; j++) {
    const i = j * stride,
      k = i + segments;
    v.fromBufferAttribute(normals, i);
    w.fromBufferAttribute(normals, k);
    v.add(w).normalize();
    normals.setXYZ(i, v.x, v.y, v.z);
    normals.setXYZ(k, v.x, v.y, v.z);
  }
  return g;
}
function createDugoutBeveledBox(
  width: number,
  height: number,
  depth: number,
  radius: number,
) {
  const r = Math.min(radius, width * 0.24, height * 0.24, depth * 0.24),
    x = width / 2 - r,
    y = height / 2 - r;
  const shape = new T.Shape();
  shape.moveTo(-x, -y);
  shape.lineTo(x, -y);
  shape.lineTo(x, y);
  shape.lineTo(-x, y);
  shape.closePath();
  const g = new T.ExtrudeGeometry(shape, {
    depth: depth - 2 * r,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: r,
    bevelThickness: r,
    curveSegments: 1,
    steps: 1,
  });
  g.translate(0, 0, -(depth - 2 * r) / 2);
  g.computeVertexNormals();
  return g;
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
  energy = 0,
) {
  const excitement = clamp(energy, 0, 1);
  const interval = 0.5 + 0.5 * Math.sin(time * 0.53 + (id % 31) * 0.44);
  const gesture = gestures ? supporterGesture(id) : "rest";
  const phase =
    time * 3.8 + ((Math.imul(id + 9, 1597334677) >>> 0) % 1000) / 160;
  const shoulder = new T.Vector3(side * 0.144, 0.81, -0.066);
  const pulse = (0.5 + 0.5 * Math.sin(phase * 0.22)) * (0.65 + 0.35 * interval);
  const lift =
    gesture === "cheer"
      ? 1.5 + 0.73 * pulse + 0.13 * excitement
      : gesture === "wave" && side > 0
        ? 1.75 + 0.28 * Math.sin(phase * 0.62) + 0.09 * excitement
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
function joinSpectatorParts(
  parts: T.BufferGeometry[],
  vertexColors = false,
): T.BufferGeometry {
  const positions: number[] = [],
    normals: number[] = [],
    uvs: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  for (const part of parts) {
    const pos = part.getAttribute("position"),
      normal = part.getAttribute("normal"),
      uv = part.getAttribute("uv"),
      color = part.getAttribute("color"),
      index = part.index;
    const offset = positions.length / 3;
    positions.push(...Array.from(pos.array));
    normals.push(...Array.from(normal.array));
    for (let i = 0; i < pos.count; i++) {
      uvs.push(uv?.getX(i) ?? 0, uv?.getY(i) ?? 0);
      if (vertexColors)
        colors.push(
          color?.getX(i) ?? 1,
          color?.getY(i) ?? 1,
          color?.getZ(i) ?? 1,
        );
    }
    for (let i = 0; i < (index?.count ?? pos.count); i++)
      indices.push(offset + (index ? index.getX(i) : i));
    part.dispose();
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  if (vertexColors)
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  return g;
}

function createBandGeometry(
  depth: number | readonly [bottomDepth: number, topDepth: number],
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
    const low = bowlPoint(
      theta,
      typeof depth === "number" ? depth : depth[0],
      y0,
    );
    const high = bowlPoint(
      theta,
      typeof depth === "number" ? depth : depth[1],
      y1,
    );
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

// One shared surface contract for the live procedural glass, QA fixture and
// authored detailed GLB so the reference-driven facade stays aligned.
function createGlazingBandGeometry(
  band: ExteriorGlazingBand,
  y0: number = band.bottom,
  y1: number = band.top,
  offset = 0,
  segments = 192,
  uRepeat = 1,
): T.BufferGeometry {
  return createBandGeometry(
    [glassDepthAt(band, y0) + offset, glassDepthAt(band, y1) + offset],
    y0,
    y1,
    segments,
    uRepeat,
  );
}

// Curve a closed real cross-section around the bowl. Duplicate each profile
// edge's vertices so the fascia bevels and return surfaces have crisp normals,
// but share the material and a single draw call. Coordinates are metres.
type ArchitecturalProfile = readonly (readonly [
  depth: number,
  height: number,
])[];
function createProfileSweepGeometry(
  profile: ArchitecturalProfile,
  segments = SECTORS * 8,
): T.BufferGeometry {
  const positions: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  const signedArea = profile.reduce((area, point, i) => {
    const next = profile[(i + 1) % profile.length]!;
    return area + point[0] * next[1] - next[0] * point[1];
  }, 0);
  for (let edge = 0; edge < profile.length; edge++) {
    const a = profile[edge]!,
      b = profile[(edge + 1) % profile.length]!;
    const offset = positions.length / 3;
    for (let i = 0; i <= segments; i++) {
      const theta = (i / segments) * TAU;
      const low = bowlPoint(theta, a[0], a[1]);
      const high = bowlPoint(theta, b[0], b[1]);
      positions.push(...low.toArray(), ...high.toArray());
      uvs.push((i / segments) * 48, 0, (i / segments) * 48, 1);
      if (i < segments) {
        const j = offset + i * 2;
        if (signedArea > 0) indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
        else indices.push(j, j + 2, j + 1, j + 1, j + 2, j + 3);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
function tierLipProfile(tier: Tier): ArchitecturalProfile {
  const d = tier.depth - tier.depthStep / 2,
    y = tier.height;
  // A slim pitch-facing nosing and chamfered soffit; nothing extends above
  // the front tread or into the row behind it.
  return [
    [d + 0.32, y - 0.025],
    [d - 0.22, y - 0.025],
    [d - 0.42, y - 0.18],
    [d - 0.42, y - 0.82],
    [d - 0.1, y - 1.15],
    [d + 0.32, y - 1.15],
  ];
}
function terraceEdgeProfile(
  level: (typeof EXTERIOR_TERRACES)[number],
): ArchitecturalProfile {
  const d = level.outer,
    y = level.y,
    start = Math.max(level.inner, d - 1.15);
  return [
    [start, y],
    [d - 0.12, y],
    [d, y - 0.12],
    [d, y - 0.38],
    [d - 0.56, y - 0.85],
    [start, y - 0.85],
  ];
}
// A bank of separately framed glazing panes, not a texture pretending to
// have window recesses. Leave angular gaps for masonry piers/mullions.
function createInsetBayGeometry(
  depth: number,
  y0: number,
  y1: number,
  bays = SECTORS * 3,
  gap = 0.055,
): T.BufferGeometry {
  const positions: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  for (let bay = 0; bay < bays; bay++) {
    for (let part = 0; part < 3; part++) {
      const a = ((bay + T.MathUtils.lerp(gap, 1 - gap, part / 3)) / bays) * TAU;
      const b =
        ((bay + T.MathUtils.lerp(gap, 1 - gap, (part + 1) / 3)) / bays) * TAU;
      const base = positions.length / 3;
      for (const [theta, y, u, v] of [
        [a, y0, part / 3, 0],
        [b, y0, (part + 1) / 3, 0],
        [a, y1, part / 3, 1],
        [b, y1, (part + 1) / 3, 1],
      ] as const) {
        positions.push(...bowlPoint(theta, depth, y).toArray());
        uvs.push(u, v);
      }
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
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

// M11.2 visual cable-net model. Dimensions and connection details are
// illustrative — not design loads, fabrication drawings, or structural FEA.
const ROOF_BAYS = ARCHITECTURE.roof.supportCount * 2;
const ROOF_DETAIL = {
  angularSteps: 4,
  membraneAngularSteps: 8,
  membraneSteps: 8,
  claddingSteps: 6,
  membraneSag: 0.72,
  innerRingT: 0.012,
  rearChordT: 0.048,
  upperChordY: -0.22,
  lowerChordY: -1.55,
  outerUpperY: -0.23,
  outerLowerY: -0.94,
  compressionSegments: 123,
  cableSteps: 16,
} as const;

function roofBayPoint(theta: number, t: number, offset = 0): T.Vector3 {
  const p = roofPoint(theta, t, offset);
  const end = ARCHITECTURE.roof.membraneEnd;
  if (t > 0 && t < end) {
    // Both welded radial seams and the front/rear boundaries stay on the
    // original envelope. Fabric falls gently between supports, creating
    // continuous, actually curved membrane bays rather than painted grooves.
    const bay = (theta / TAU) * ROOF_BAYS - 0.5;
    const local = bay - Math.floor(bay);
    p.y -=
      ROOF_DETAIL.membraneSag *
      Math.sin(Math.PI * (t / end)) *
      Math.sin(Math.PI * local) ** 2;
  }
  return p;
}

type RoofPanelZone = "membrane" | "cladding";
function createRoofPanelGeometry(
  zone: RoofPanelZone,
  offset = 0,
  underside = false,
): T.BufferGeometry {
  const membrane = zone === "membrane";
  const start = membrane ? 0 : ARCHITECTURE.roof.membraneEnd;
  const end = membrane ? ARCHITECTURE.roof.membraneEnd : 1;
  const n = membrane
    ? ROOF_DETAIL.membraneAngularSteps
    : ROOF_DETAIL.angularSteps;
  const m = membrane ? ROOF_DETAIL.membraneSteps : ROOF_DETAIL.claddingSteps;
  const positions: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  for (let bay = 0; bay < ROOF_BAYS; bay++) {
    const base = positions.length / 3;
    // Separate panel vertex grids share exact seam positions; their UVs
    // remain continuous over the whole zone for either GLB or canvas maps.
    for (let v = 0; v <= m; v++) {
      for (let u = 0; u <= n; u++) {
        const theta = ((bay + 0.5 + u / n) / ROOF_BAYS) * TAU;
        const p = roofBayPoint(
          theta,
          T.MathUtils.lerp(start, end, v / m),
          offset,
        );
        positions.push(...p.toArray());
        uvs.push((bay + u / n) / ROOF_BAYS, v / m);
      }
    }
    for (let v = 0; v < m; v++) {
      for (let u = 0; u < n; u++) {
        const a = base + v * (n + 1) + u,
          b = a + 1,
          c = a + n + 1;
        if (underside) indices.push(a, c, b, b, c, c + 1);
        else indices.push(a, b, c, b, c + 1, c);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Closed, hard-edged radial/vertical sweep along the calibrated roof outline.
// Use separate vertices per section face to preserve chamfers and metal edges.
function createRoofSectionGeometry(
  profile: readonly (readonly [number, number])[],
  segments = ROOF_BAYS * 4,
): T.BufferGeometry {
  const positions: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  const winding = profile.reduce((sum, p, i) => {
    const q = profile[(i + 1) % profile.length]!;
    return sum + p[0] * q[1] - q[0] * p[1];
  }, 0);
  for (let edge = 0; edge < profile.length; edge++) {
    const a = profile[edge]!,
      b = profile[(edge + 1) % profile.length]!;
    const base = positions.length / 3;
    for (let i = 0; i <= segments; i++) {
      const theta = (i / segments) * TAU;
      positions.push(
        ...roofPoint(theta, a[0], a[1]).toArray(),
        ...roofPoint(theta, b[0], b[1]).toArray(),
      );
      uvs.push(i / segments, 0, i / segments, 1);
      if (i < segments) {
        const j = base + i * 2;
        if (winding > 0) indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
        else indices.push(j, j + 2, j + 1, j + 1, j + 2, j + 3);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function roofChordProfile(t: number, y: number, w: number, h: number) {
  return [
    [t - w, y - h * 0.55],
    [t - w * 0.55, y - h],
    [t + w * 0.55, y - h],
    [t + w, y - h * 0.55],
    [t + w, y + h * 0.55],
    [t + w * 0.55, y + h],
    [t - w * 0.55, y + h],
    [t - w, y + h * 0.55],
  ] as const;
}

function roofCompressionProfile() {
  const c = ARCHITECTURE.roof.compressionT;
  return [
    [c - 0.0105, -1.12],
    [c - 0.0125, -0.9],
    [c - 0.0125, 0.9],
    [c - 0.0105, 1.12],
    [c + 0.0105, 1.12],
    [c + 0.0125, 0.9],
    [c + 0.0125, -0.9],
    [c + 0.0105, -1.12],
  ] as const;
}
function roofCablePoint(theta: number, s: number, lower: boolean): T.Vector3 {
  const d = ROOF_DETAIL;
  const t = T.MathUtils.lerp(d.innerRingT, ARCHITECTURE.roof.compressionT, s);
  const y = lower
    ? T.MathUtils.lerp(d.lowerChordY, d.outerLowerY, s) -
      (ARCHITECTURE.roof.cableSag - 0.8) * Math.sin(Math.PI * s)
    : T.MathUtils.lerp(d.upperChordY, d.outerUpperY, s) -
      0.11 * Math.sin(Math.PI * s);
  return roofPoint(theta, t, y);
}

type RoofMember = {
  from: T.Vector3;
  to: T.Vector3;
  width: number;
  depth?: number;
};
function createRoofMembers() {
  const d = ROOF_DETAIL,
    r = ARCHITECTURE.roof;
  const groups = {
    columns: [],
    bearings: [],
    columnFeet: [],
    innerWebs: [],
    upperCables: [],
    lowerCables: [],
    hangers: [],
    sockets: [],
    pins: [],
    seams: [],
    purlins: [],
    eave: [],
    ringSplices: [],
    serviceRails: [],
    serviceDeck: [],
  } satisfies Record<string, RoofMember[]>;
  // Explicit annotation keeps these arrays mutable under strict TypeScript.
  const result = groups as { [K in keyof typeof groups]: RoofMember[] };
  const add = (
    key: keyof typeof result,
    from: T.Vector3,
    to: T.Vector3,
    width: number,
    depth?: number,
  ) => result[key].push({ from, to, width, depth });
  const path = (
    key: keyof typeof result,
    n: number,
    point: (s: number) => T.Vector3,
    width: number,
    depth?: number,
  ) => {
    let from = point(0);
    for (let j = 1; j <= n; j++) {
      const to = point(j / n);
      add(key, from, to, width, depth);
      from = to;
    }
  };
  const socket = (
    from: T.Vector3,
    toward: T.Vector3,
    theta: number,
    pin = true,
  ) => {
    const direction = toward.clone().sub(from).normalize();
    add("sockets", from, from.clone().addScaledVector(direction, 0.82), 0.43);
    if (!pin) return;
    const tangent = roofPoint(theta + 0.001, d.innerRingT)
      .sub(roofPoint(theta - 0.001, d.innerRingT))
      .normalize();
    const center = from.clone().addScaledVector(direction, 0.23);
    add(
      "pins",
      center.clone().addScaledVector(tangent, -0.31),
      center.clone().addScaledVector(tangent, 0.31),
      0.23,
    );
  };
  for (let i = 0; i < r.supportCount; i++) {
    const theta = (i / r.supportCount) * TAU;
    const top = roofPoint(theta, r.compressionT, -1.11);
    // Seat rakes end below the service rim. Start the roof columns on
    // that rim, behind the last spectator row rather than in its tread.
    const base = bowlRayPoint(theta, 63.65, 54.28);
    add("columns", base, top, 1.18, 1.55);
    add("columnFeet", bowlRayPoint(theta, 63.65, 54.0), base, 1.58, 1.82);
    add(
      "bearings",
      top.clone().add(new T.Vector3(0, -0.27, 0)),
      top.clone().add(new T.Vector3(0, 0.13, 0)),
      2.0,
      2.3,
    );
    add(
      "eave",
      roofPoint(theta, r.compressionT, -0.65),
      roofPoint(theta, 1, -0.27),
      0.36,
      0.62,
    );
  }
  for (let bay = 0; bay < ROOF_BAYS; bay++) {
    const theta = ((bay + 0.5) / ROOF_BAYS) * TAU;
    const next = theta + TAU / ROOF_BAYS;
    const top = roofCablePoint(theta, 0, false);
    const bottom = roofCablePoint(theta, 0, true);
    const rear = roofPoint(theta, d.rearChordT, d.lowerChordY);
    const rearNext = roofPoint(next, d.rearChordT, d.lowerChordY);
    // Open inner-rim lattice/maintenance frame, attached at cable nodes.
    add("innerWebs", top, bottom, 0.24);
    add("innerWebs", top, roofCablePoint(next, 0, true), 0.19);
    add("innerWebs", bottom, rear, 0.23);
    add("innerWebs", top, rear, 0.18);
    add("innerWebs", bottom, rearNext, 0.14);
    path(
      "upperCables",
      d.cableSteps,
      (s) => roofCablePoint(theta, s, false),
      0.17,
    );
    path(
      "lowerCables",
      d.cableSteps,
      (s) => roofCablePoint(theta, s, true),
      0.22,
    );
    for (const lower of [false, true]) {
      socket(
        roofCablePoint(theta, 0, lower),
        roofCablePoint(theta, 0.025, lower),
        theta,
      );
      socket(
        roofCablePoint(theta, 1, lower),
        roofCablePoint(theta, 0.975, lower),
        theta,
      );
    }
    for (const station of [0.2, 0.4, 0.6, 0.8]) {
      const a = roofCablePoint(theta, station, false),
        b = roofCablePoint(theta, station, true);
      add("hangers", a, b, 0.1);
      for (const lower of [false, true]) {
        add(
          "sockets",
          roofCablePoint(theta, station - 0.003, lower),
          roofCablePoint(theta, station + 0.003, lower),
          0.32,
        );
      }
    }
    path("seams", 12, (s) => roofBayPoint(theta, s, 0.075), 0.14);
    // Purlins follow the actual fabric's scallop, while the rear bars
    // are stiff cladding supports and align at the zone transition.
    for (const t of [0.15, 0.31, r.membraneEnd, 0.63, 0.81, 0.96]) {
      path(
        "purlins",
        t < r.membraneEnd ? d.membraneAngularSteps : d.angularSteps,
        (s) => roofBayPoint(T.MathUtils.lerp(theta, next, s), t, -0.19),
        t < r.membraneEnd ? 0.115 : 0.18,
        0.18,
      );
    }
    // Open grating over two narrow stringers instead of an opaque band.
    for (let j = 0; j < 4; j++) {
      const a = T.MathUtils.lerp(theta, next, j / 4);
      add(
        "serviceDeck",
        roofPoint(a, 0.033, -1.77),
        roofPoint(a, d.rearChordT + 0.014, -1.77),
        0.16,
        0.12,
      );
    }
    const rail = roofPoint(theta, d.rearChordT + 0.012, -0.83);
    add(
      "serviceRails",
      rail,
      roofPoint(next, d.rearChordT + 0.012, -0.83),
      0.075,
    );
    add(
      "serviceRails",
      rail,
      roofPoint(theta, d.rearChordT + 0.012, -1.73),
      0.075,
    );
  }
  // Visual transverse splice plates indicate the independently reported
  // segmented compression ring. They do not imply actual bolt/shop drawings.
  for (let i = 0; i < d.compressionSegments; i++) {
    const theta = (i / d.compressionSegments) * TAU;
    add(
      "ringSplices",
      roofPoint(theta, r.compressionT - 0.0105, 1.13),
      roofPoint(theta, r.compressionT + 0.0105, 1.13),
      0.11,
      0.11,
    );
    add(
      "ringSplices",
      roofPoint(theta, r.compressionT + 0.0128, -0.9),
      roofPoint(theta, r.compressionT + 0.0128, 0.9),
      0.11,
      0.11,
    );
  }
  return result;
}

function createSolarGeometry(): T.BufferGeometry {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const bays = ROOF_BAYS;
  for (let bay = 0; bay < bays; bay++) {
    if (bay % 9 === 0) continue; // maintenance access strip
    for (let row = 0; row < 5; row++) {
      const start = 0.53 + row * 0.071;
      const end = start + 0.058;
      const a = ((bay + 0.575) / bays) * TAU;
      const b = ((bay + 1.425) / bays) * TAU;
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
function portalRows(tier: Tier): readonly [number, number] {
  const start = Math.round(tier.rows * 0.54);
  return [start, start + 2];
}
function isPortalBoundary(boundary: number): boolean {
  return boundary % 3 === 0;
}

// Model only the already empty aisle cut-out. At the rear of the aperture
// there is a dark return and a lintel; the adjacent seating wedge is intact.
function portalOpening(tier: Tier, boundary: number) {
  const [start, end] = portalRows(tier);
  return {
    theta: (boundary / SECTORS) * TAU,
    halfAngle: (aisleFraction(tier.cols) / SECTORS) * TAU,
    startDepth: tier.depth + (start - 1.5) * tier.depthStep,
    endDepth: tier.depth + (end - 0.5) * tier.depthStep,
    floor: tier.height + (start - 1) * tier.rowRise - 0.18,
    height: 2.25,
  };
}
function createPortalRevealGeometry(tier: Tier, boundary: number) {
  const p = portalOpening(tier, boundary);
  const vertices: number[] = [],
    uv: number[] = [];
  const point = (side: number, t: number, y: number) =>
    bowlPoint(
      p.theta + side * p.halfAngle * 0.96,
      T.MathUtils.lerp(p.startDepth, p.endDepth, t),
      p.floor + y,
    );
  const quad = (a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3) => {
    for (const [v, u, w] of [
      [a, 0, 0],
      [b, 1, 0],
      [c, 0, 1],
      [b, 1, 0],
      [d, 1, 1],
      [c, 0, 1],
    ] as const) {
      vertices.push(...v.toArray());
      uv.push(u, w);
    }
  };
  // A full threshold/floor across the omitted aisle treads, then flared
  // side reveals rising towards the lintel; never bridge into seat rows.
  quad(point(-1, 0, 0), point(1, 0, 0), point(-1, 1, 0.06), point(1, 1, 0.06));
  for (const side of [-1, 1]) {
    quad(
      point(side, 0, 0),
      point(side, 0, 0.12),
      point(side, 0.55, 0.03),
      point(side, 0.55, 0.88),
    );
    quad(
      point(side, 0.55, 0.03),
      point(side, 0.55, 0.88),
      point(side, 1, 0.06),
      point(side, 1, p.height),
    );
  }
  // Short overhead soffit directly behind the lintel, leaving front open.
  quad(
    point(-1, 0.82, p.height),
    point(1, 0.82, p.height),
    point(-1, 1, p.height),
    point(1, 1, p.height),
  );
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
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
// Canonical generic human head (+Z forward; metres). Anatomical landmarks
// are sculpted into one continuous surface rather than floating primitives.
// All characters are fictional; no athlete imagery or scans are required.
const HUMAN_HEAD_RINGS: readonly BodyRing[] = [
  [1.522, 0.008, 0.012, 0.038],
  [1.531, 0.029, 0.033, 0.029],
  [1.541, 0.043, 0.05, 0.022],
  [1.558, 0.056, 0.061, 0.017],
  [1.58, 0.066, 0.064, 0.016],
  [1.598, 0.075, 0.071, 0.007],
  [1.617, 0.082, 0.076, 0],
  [1.638, 0.083, 0.079, -0.004],
  [1.658, 0.084, 0.078, -0.005],
  [1.677, 0.086, 0.079, -0.006],
  [1.697, 0.087, 0.08, -0.009],
  [1.72, 0.083, 0.077, -0.011],
  [1.742, 0.069, 0.066, -0.012],
  [1.764, 0.052, 0.05, -0.011],
  [1.775, 0.036, 0.034, -0.01],
  [1.781, 0.019, 0.019, -0.009],
  [1.783, 0.001, 0.001, -0.008],
];
function humanHeadSection(y: number) {
  const last = HUMAN_HEAD_RINGS.length - 1;
  let i = 0;
  while (i < last - 1 && HUMAN_HEAD_RINGS[i + 1]![0] < y) i++;
  const a = HUMAN_HEAD_RINGS[i]!,
    b = HUMAN_HEAD_RINGS[i + 1]!;
  const t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  return [
    T.MathUtils.lerp(a[1], b[1], t),
    T.MathUtils.lerp(a[2], b[2], t),
    T.MathUtils.lerp(a[3] ?? 0, b[3] ?? 0, t),
  ] as const;
}
function humanFaceRelief(x: number, y: number) {
  const g = (cx: number, cy: number, wx: number, wy: number) =>
    Math.exp(-(((x - cx) / wx) ** 2 + ((y - cy) / wy) ** 2));
  const pair = (cx: number, cy: number, wx: number, wy: number) =>
    g(cx, cy, wx, wy) + g(-cx, cy, wx, wy);
  // Nasal ridge and alae, recessed sockets, orbital rim, cheek pad, lips,
  // philtrum and mandibular chin. All are one continuous facial surface.
  return (
    0.013 * g(0, 1.656, 0.0105, 0.026) +
    0.022 * g(0, 1.625, 0.013, 0.015) +
    0.009 * pair(0.014, 1.616, 0.007, 0.007) -
    0.004 * pair(0.013, 1.606, 0.0045, 0.0045) -
    0.008 * pair(0.033, 1.654, 0.021, 0.012) +
    0.006 * pair(0.034, 1.668, 0.025, 0.008) +
    0.004 * pair(0.031, 1.643, 0.018, 0.005) +
    0.009 * pair(0.046, 1.631, 0.024, 0.016) -
    0.006 * pair(0.056, 1.595, 0.019, 0.02) +
    0.006 * g(0, 1.5915, 0.023, 0.006) +
    0.006 * g(0, 1.582, 0.022, 0.006) -
    0.0026 * g(0, 1.587, 0.022, 0.0019) -
    0.0028 * g(0, 1.601, 0.007, 0.006) +
    0.007 * g(0, 1.552, 0.029, 0.014)
  );
}
function humanHeadRow(t: number) {
  // Concentrate unchanged vertex budget around eye, nose and mouth regions.
  if (t < 0.18) return T.MathUtils.lerp(1.522, 1.57, t / 0.18);
  if (t < 0.76) return T.MathUtils.lerp(1.57, 1.681, (t - 0.18) / 0.58);
  return T.MathUtils.lerp(1.681, 1.783, (t - 0.76) / 0.24);
}
function humanHeadAngle(t: number) {
  // Extra samples across the face; rear scalp needs fewer vertices.
  return (t - 0.085 * Math.sin(t * TAU)) * TAU;
}
function humanSkinColor(x: number, y: number, front: number) {
  const g = (cx: number, cy: number, wx: number, wy: number) =>
    Math.exp(-(((x - cx) / wx) ** 2 + ((y - cy) / wy) ** 2)) * front;
  const cheek = g(0.047, 1.622, 0.025, 0.023) + g(-0.047, 1.622, 0.025, 0.023);
  const nose = g(0, 1.624, 0.017, 0.019);
  const orbit = g(0.033, 1.654, 0.023, 0.012) + g(-0.033, 1.654, 0.023, 0.012);
  const beard =
    g(0, 1.562, 0.061, 0.023) * 0.09 + g(0, 1.597, 0.028, 0.006) * 0.055;
  const mottling =
    0.008 * Math.sin(x * 179 + y * 211) * Math.sin(y * 291 - x * 133);
  return [
    1 - 0.07 * orbit - beard + mottling,
    1 - 0.11 * orbit - beard - 0.11 * cheek - 0.07 * nose + mottling,
    1 - 0.12 * orbit - beard * 0.65 - 0.085 * cheek - 0.055 * nose + mottling,
  ] as const;
}
function humanFaceDepth(x: number, y: number) {
  const [w, d, z] = humanHeadSection(y);
  const cos = Math.sqrt(Math.max(0, 1 - (x / w) ** 2));
  return z + d * cos + humanFaceRelief(x, y) * cos ** 2;
}
function createHumanHeadGeometry(segments = 36, rows = 34): T.BufferGeometry {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const y = humanHeadRow(j / rows);
    const [w, d, z] = humanHeadSection(y);
    for (let i = 0; i <= segments; i++) {
      const az = humanHeadAngle(i / segments),
        x = Math.sin(az) * w,
        c = Math.cos(az);
      const front = Math.max(0, c) ** 2;
      positions.push(x, y, z + d * c + humanFaceRelief(x, y) * front);
      uv.push(az / TAU, (y - 1.522) / (1.783 - 1.522));
      colors.push(...humanSkinColor(x, y, front));
      if (j < rows && i < segments) {
        const a = j * (segments + 1) + i,
          b = a + segments + 1;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const n = geometry.getAttribute("normal");
  for (let j = 0; j <= rows; j++) {
    const a = j * (segments + 1),
      b = a + segments;
    const p = new T.Vector3()
      .fromBufferAttribute(n, a)
      .add(new T.Vector3().fromBufferAttribute(n, b))
      .normalize();
    n.setXYZ(a, p.x, p.y, p.z);
    n.setXYZ(b, p.x, p.y, p.z);
  }
  return geometry;
}
// Anatomical pinna, shallow concha and curled outer rim. +X/-X face
// outward; the lobe narrows naturally instead of intersecting a sphere.
function createHumanEarGeometry(side: number, segments = 18, rows = 5) {
  const positions: number[] = [],
    uv: number[] = [],
    color: number[] = [],
    idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const r = 0.018 + (0.982 * j) / rows;
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * TAU;
      const y = 1.633 + Math.sin(a) * 0.028 * r;
      const z = -0.006 + Math.cos(a) * 0.017 * r + Math.sin(a) * 0.004 * r;
      const bump =
        0.009 * Math.exp(-(((r - 0.79) / 0.17) ** 2)) +
        0.004 * Math.exp(-(((r - 0.38) / 0.15) ** 2));
      const x =
        side *
        (0.081 + 0.006 * (1 - r) + bump + Math.max(0, -Math.sin(a)) * 0.001);
      positions.push(x, y, z);
      uv.push(i / segments, j / rows);
      const tint = 0.77 + 0.23 * Math.sin((Math.PI * r) / 2);
      color.push(tint, tint * (0.84 + 0.13 * r), tint * (0.85 + 0.1 * r));
      if (j < rows && i < segments) {
        const a0 = j * (segments + 1) + i,
          b = a0 + segments + 1;
        if (side > 0) idx.push(a0, a0 + 1, b, a0 + 1, b + 1, b);
        else idx.push(a0, b, a0 + 1, a0 + 1, b, b + 1);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  return geometry;
}
// Small colored surface patches hug the sculpted face: almond lids,
// irises, nostrils, lips and brows. Depth follows the same head profile.
function createHumanFaceGeometry(segments = 14) {
  const parts: T.BufferGeometry[] = [];
  function patch(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    color: string,
    lift = 0.0014,
    tilt = 0,
    almond = false,
    dome = 0,
  ) {
    const ps: number[] = [],
      uv: number[] = [],
      idx: number[] = [],
      cs: number[] = [];
    const tint = new T.Color(color);
    const add = (x: number, y: number, r: number) => {
      ps.push(x, y, humanFaceDepth(x, y) + lift + dome * (1 - r * r));
      cs.push(tint.r, tint.g, tint.b);
      uv.push(((x - cx) / rx) * 0.5 + 0.5, ((y - cy) / ry) * 0.5 + 0.5);
    };
    add(cx, cy, 0);
    const rings = segments > 9 ? 2 : 1;
    for (let j = 1; j <= rings; j++) {
      const r = j / rings;
      for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * TAU,
          xx = Math.cos(a) * rx * r;
        const yy =
          Math.sin(a) *
          ry *
          r *
          (almond ? 0.65 + 0.35 * Math.abs(Math.sin(a)) : 1);
        add(cx + xx, cy + yy + xx * tilt, r);
        if (i < segments) {
          const at = 1 + (j - 1) * (segments + 1) + i;
          if (j === 1) idx.push(0, at, at + 1);
          else {
            const inner = at - segments - 1;
            idx.push(inner, at, inner + 1, inner + 1, at, at + 1);
          }
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(ps, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new T.Float32BufferAttribute(cs, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    parts.push(g);
  }
  for (const side of [-1, 1]) {
    // Lower and upper lids blend into the socket rather than an oversized
    // painted surround; a rounded cornea sits inside the almond aperture.
    patch(
      side * 0.033,
      1.653,
      0.0136,
      0.005,
      "#68483d",
      0.0015,
      side * 0.055,
      true,
    );
    patch(
      side * 0.033,
      1.653,
      0.0125,
      0.004,
      "#aaa296",
      0.0023,
      side * 0.055,
      true,
      0.0014,
    );
    patch(
      side * 0.0325,
      1.653,
      0.0051,
      0.004,
      "#3b3028",
      0.0038,
      0,
      false,
      0.00065,
    );
    patch(
      side * 0.0325,
      1.653,
      0.0021,
      0.0026,
      "#1a1716",
      0.0047,
      0,
      false,
      0.00035,
    );
    patch(side * 0.0315, 1.6543, 0.00065, 0.0006, "#c6c3ba", 0.0051);
    // Tapered brow and nostril opening, neutral expression.
    patch(
      side * 0.034,
      1.6686,
      0.017,
      0.002,
      "#4c3a31",
      0.0016,
      -side * 0.13,
      true,
    );
    patch(
      side * 0.014,
      1.61,
      0.0035,
      0.0021,
      "#53372e",
      0.0018,
      side * 0.25,
      true,
    );
  }
  patch(0, 1.5895, 0.019, 0.0028, "#8b6157", 0.0017, 0, true, 0.0004);
  patch(0, 1.5845, 0.018, 0.0027, "#a17669", 0.0017, 0, true, 0.0005);
  patch(0, 1.587, 0.0183, 0.00095, "#563d37", 0.0025, 0, true);
  return joinSpectatorParts(parts, true);
}
// Six scalp-conforming silhouettes: taper, cropped curls, side-swept,
// long hair, tied-back bun, and close buzz. The geometry is not a helmet.
function createHumanHairGeometry(
  style: number,
  segments = 28,
  rows = 14,
): T.BufferGeometry {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * TAU,
        front = Math.max(0, Math.cos(a)),
        back = Math.max(0, -Math.cos(a));
      const side = Math.abs(Math.sin(a));
      const line =
        1.646 +
        0.055 * front -
        0.025 * back +
        (style === 2 ? Math.sin(a + 0.4) * 0.012 : 0) +
        (style === 5 ? 0.009 : 0) +
        0.004 * Math.sin(a * 5 + style) * front +
        0.004 * Math.sin(a * 11 + style) * front -
        (style === 3 ? back * 0.106 + side * 0.047 : 0);
      const t = j / rows;
      const extra =
        style === 5
          ? 0.0025
          : style === 1
            ? 0.012
            : style === 2
              ? 0.009
              : style === 3
                ? 0.01
                : 0.0055;
      const wave =
        style === 1
          ? Math.sin(a * 17 + t * 24) * Math.cos(t * 24 - a * 9)
          : Math.sin(a * 11 + t * 17) * Math.cos(t * 16);
      const y = T.MathUtils.lerp(1.783 + extra * 0.6, line, t);
      const [sw, sd, center] = humanHeadSection(clamp(y, 1.522, 1.783));
      const hanging = style === 3 ? clamp((1.614 - y) / 0.125, 0, 1) : 0;
      const w = T.MathUtils.lerp(sw, 0.071, hanging);
      const d = T.MathUtils.lerp(sd, 0.06, hanging);
      const edgeFade = smooth01((1 - t) / 0.17);
      const tuft =
        style === 1
          ? Math.sin(a * 15 + t * 22) * Math.cos(a * 11 - t * 17)
          : Math.sin(a * 12 + t * 14) * Math.cos(t * 23);
      const volume =
        0.0009 +
        (extra *
          Math.sin(Math.PI * t) ** 0.67 *
          (1 + wave * (style === 1 ? 0.3 : 0.16)) +
          0.0019 * tuft) *
          edgeFade;
      const x = Math.sin(a) * (w + volume);
      const z =
        center +
        Math.cos(a) * (d + volume) -
        hanging * 0.032 +
        humanFaceRelief(x, y) * front ** 2;
      positions.push(x, y, z);
      uv.push(i / segments, j / rows);
      const strand =
        0.88 +
        0.08 * Math.sin(a * 31 + t * 18) +
        0.035 * Math.sin(a * 17 - t * 49);
      const base = clamp(strand * (0.89 + 0.11 * edgeFade), 0.55, 1);
      colors.push(base, base * 0.98, base * 0.96);
      if (i < segments && j < rows) {
        const p = j * (segments + 1) + i,
          q = p + segments + 1;
        indices.push(p, q, p + 1, p + 1, q, q + 1);
      }
    }
  const shape = new T.BufferGeometry();
  shape.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  shape.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  shape.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  if (style === 4) {
    return joinSpectatorParts(
      [
        shape,
        new T.SphereGeometry(0.041, 16, 12)
          .scale(0.84, 1, 0.98)
          .translate(0, 1.72, -0.105),
      ],
      true,
    );
  }
  return shape;
}
function sculptClothing(
  geometry: T.BufferGeometry,
  strength: number,
  frequency = 3,
) {
  const p = geometry.getAttribute("position"),
    uv = geometry.getAttribute("uv");
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i),
      envelope = Math.sin(Math.PI * v) ** 0.8;
    const fold =
      Math.sin(TAU * (v * frequency + Math.sin(u * TAU * 3) * 0.19)) * 0.65 +
      Math.sin(TAU * (v * 7 - u * 2)) * 0.35;
    const scale = 1 + strength * fold * envelope;
    p.setXYZ(i, p.getX(i) * scale, p.getY(i), p.getZ(i) * scale);
  }
  p.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}
// The full stadium uses cheap, smoothly shaded human silhouettes rather
// than faceted diamond heads and top-heavy truncated cylinders.
function createCrowdSilhouette(segments: 4 | 6) {
  const geometry = playerProfile(
    [
      [0.43, 0.12, 0.09, -0.067],
      [0.65, 0.148, 0.106, -0.071],
      [0.81, 0.179, 0.101, -0.077],
      [0.913, 0.053, 0.055, -0.087],
    ],
    segments,
  );
  const p = geometry.getAttribute("position"),
    colors: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const value = 0.91 + 0.09 * smooth01((p.getY(i) - 0.43) / 0.45);
    colors.push(value, value, value);
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  return geometry;
}
function createCrowdHead(near: boolean) {
  const geometry = near
    ? new T.SphereGeometry(1, 8, 5)
    : new T.IcosahedronGeometry(1, 0);
  const p = geometry.getAttribute("position"),
    n = geometry.getAttribute("normal"),
    colors: number[] = [];
  const normal = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    // A softer ellipsoidal head with a modeled chin and dark scalp.
    const jaw = 0.83 + 0.17 * smooth01((y + 0.65) / 0.8);
    p.setXYZ(i, x * 0.086 * jaw, 1.035 + y * 0.12, -0.1 + z * 0.079);
    normal.set(x / 0.086, y / 0.12, z / 0.079).normalize();
    n.setXYZ(i, normal.x, normal.y, normal.z);
    const hairLine = 0.31 - 0.34 * Math.max(0, z) + 0.18 * Math.max(0, -z);
    const cap = smooth01((y - hairLine) / 0.27);
    const value = 1 - 0.78 * cap;
    colors.push(value, value * (1 - 0.04 * cap), value * (1 - 0.07 * cap));
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  p.needsUpdate = n.needsUpdate = true;
  return geometry;
}
// Relaxed anatomical hand with separate fingers and opposed thumb,
// oriented along +Y; optimized for the existing instanced wrist anchor.
function createRelaxedHandGeometry(segments = 8) {
  const parts: T.BufferGeometry[] = [
    new T.SphereGeometry(1, segments + 4, 8)
      .scale(0.028, 0.033, 0.018)
      .translate(0, 0.012, 0),
  ];
  for (let i = 0; i < 4; i++) {
    const length = [0.024, 0.032, 0.03, 0.023][i]!;
    parts.push(
      new T.CapsuleGeometry(0.0062, length, 2, segments)
        .rotateX(0.22 + i * 0.09)
        .translate((i - 1.5) * 0.012, 0.032 + length * 0.38, 0.008),
    );
  }
  parts.push(
    new T.CapsuleGeometry(0.009, 0.017, 2, segments)
      .rotateZ(0.65)
      .rotateX(0.4)
      .translate(-0.026, 0.017, 0.008),
  );
  return joinSpectatorParts(parts);
}
function createHumanShoeGeometry() {
  const sole = playerProfile(
    [
      [-0.052, 0.047, 0.105, 0.028],
      [-0.045, 0.061, 0.127, 0.035],
      [-0.029, 0.063, 0.129, 0.035],
    ],
    16,
  );
  const upper = playerProfile(
    [
      [-0.031, 0.062, 0.125, 0.035],
      [-0.014, 0.061, 0.121, 0.031],
      [0.008, 0.056, 0.108, 0.025],
      [0.024, 0.05, 0.083, 0.013],
      [0.043, 0.041, 0.052, -0.018],
      [0.055, 0.033, 0.036, -0.025],
      [0.056, 0.031, 0.034, -0.025],
    ],
    16,
  );
  const colors = (geo: T.BufferGeometry, r: number, g: number, b: number) => {
    const c = new Float32Array(geo.getAttribute("position").count * 3);
    for (let i = 0; i < c.length; i += 3) {
      c[i] = r;
      c[i + 1] = g;
      c[i + 2] = b;
    }
    geo.setAttribute("color", new T.BufferAttribute(c, 3));
    return geo;
  };
  const lace: T.BufferGeometry[] = [];
  for (let j = 0; j < 4; j++)
    lace.push(
      colors(
        new T.BoxGeometry(0.057 - j * 0.005, 0.005, 0.009)
          .rotateY((j % 2 ? -1 : 1) * 0.1)
          .translate(0, 0.029 + j * 0.006, 0.075 - j * 0.019),
        0.73,
        0.73,
        0.72,
      ),
    );
  return joinSpectatorParts(
    [colors(sole, 0.23, 0.24, 0.23), colors(upper, 1, 1, 1), ...lace],
    true,
  );
}
function supporterAppearance(id: number) {
  const hash = Math.imul(id + 51, 2654435761) >>> 0;
  return {
    hairStyle: (hash >>> 10) % 6,
    garment: (hash >>> 16) % 6,
    width: 0.87 + (((hash >>> 4) & 31) / 31) * 0.24,
    height: 0.92 + (((hash >>> 22) & 31) / 31) * 0.16,
    headYaw: (((hash >>> 8) & 63) / 63 - 0.5) * 0.34,
    posture: (((hash >>> 19) & 31) / 31 - 0.5) * 0.15,
  };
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
  // Generic sublimated kit print; fabric shading follows the geometry.
  for (let y = 0; y < 256; y++) {
    const fold = Math.sin(y * 0.075) * 0.019 + Math.sin(y * 0.17) * 0.012;
    ctx.fillStyle =
      fold > 0 ? `rgba(255,255,255,${fold})` : `rgba(0,0,0,${-fold})`;
    ctx.fillRect(0, y, 512, 1);
  }
  for (let y = 3; y < 256; y += 5)
    for (let x = 2; x < 512; x += 5) {
      ctx.fillStyle = "rgba(255,255,255,.025)";
      ctx.fillRect(x, y, 1, 2);
    }
  ctx.fillStyle = group === 0 ? "#c0a150" : group === 1 ? "#506479" : "#705d28";
  ctx.fillRect(0, 0, 512, 8);
  ctx.fillStyle = "rgba(22,27,37,.20)";
  ctx.fillRect(0, 246, 512, 3);
  // Low-contrast stitching without logos or sponsorships.
  for (const x of [0, 256, 511]) {
    ctx.fillStyle = "rgba(10,16,26,.12)";
    ctx.fillRect(x, 8, 2, 240);
    ctx.fillStyle = "rgba(255,255,255,.065)";
    ctx.fillRect(x + 2, 8, 1, 240);
  }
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

// Read dimensions before handing embedded images to the browser decoder.
// Bounds are checked again against the actual decoded textures.
function embeddedImageDimensions(
  bytes: Uint8Array,
  mime: string,
): [number, number] {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (at: number, value: string) =>
    at + value.length <= bytes.length &&
    [...value].every((c, i) => bytes[at + i] === c.charCodeAt(0));
  if (
    mime === "image/png" &&
    bytes.length >= 33 &&
    v.getUint32(0) === 0x89504e47 &&
    v.getUint32(4) === 0x0d0a1a0a &&
    v.getUint32(8) === 13 &&
    tag(12, "IHDR")
  )
    return [v.getUint32(16), v.getUint32(20)];
  if (mime === "image/jpeg" && bytes.length >= 4 && v.getUint16(0) === 0xffd8) {
    let at = 2;
    while (at < bytes.length && bytes[at++] === 0xff) {
      while (bytes[at] === 0xff) at++;
      const marker = bytes[at++];
      if (
        marker === undefined ||
        marker === 0xda ||
        marker === 0xd9 ||
        at + 2 > bytes.length
      )
        break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      const size = v.getUint16(at);
      if (size < 2 || at + size > bytes.length) break;
      if (
        [
          0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd,
          0xce, 0xcf,
        ].includes(marker) &&
        size >= 8
      )
        return [v.getUint16(at + 5), v.getUint16(at + 3)];
      at += size;
    }
  }
  if (
    mime === "image/webp" &&
    bytes.length >= 21 &&
    tag(0, "RIFF") &&
    tag(8, "WEBP") &&
    v.getUint32(4, true) + 8 === bytes.length
  ) {
    const chunkSize = v.getUint32(16, true);
    if (20 + chunkSize <= bytes.length) {
      if (tag(12, "VP8X") && chunkSize === 10 && !(bytes[20]! & 2))
        return [
          1 + bytes[24]! + (bytes[25]! << 8) + (bytes[26]! << 16),
          1 + bytes[27]! + (bytes[28]! << 8) + (bytes[29]! << 16),
        ];
      if (tag(12, "VP8L") && chunkSize >= 5 && bytes[20] === 0x2f) {
        const bits = v.getUint32(21, true);
        return [1 + (bits & 0x3fff), 1 + ((bits >>> 14) & 0x3fff)];
      }
      if (
        tag(12, "VP8 ") &&
        chunkSize >= 10 &&
        bytes[23] === 0x9d &&
        bytes[24] === 1 &&
        bytes[25] === 0x2a
      )
        return [v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff];
    }
  }
  throw new Error("Invalid or unsupported embedded image header.");
}

function validateArchitectureGlb(
  buffer: ArrayBuffer,
  character: boolean | "coach" = false,
): void {
  const coach = character === "coach";
  if (
    buffer.byteLength < 20 ||
    buffer.byteLength >
      (coach
        ? 2_200_000
        : character
          ? 3 * 1024 * 1024
          : ARCHITECTURE_ASSET_LIMIT)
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
    buffers?: {
      uri?: string;
      byteLength?: number;
      extensions?: { EXT_meshopt_compression?: { fallback?: boolean } };
    }[];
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
    (coach
      ? json.animations?.length !== 1
      : (json.animations?.length ?? 0) !== 0) ||
    (character
      ? json.skins?.length !== 1 ||
        json.skins[0]?.joints?.length !==
          (coach ? 56 : FOOTBALL_RIG_NAMES.length)
      : (json.skins?.length ?? 0)) ||
    (json.cameras?.length ?? 0) ||
    (json.scenes?.length ?? 0) !== 1 ||
    (json.nodes?.length ?? 0) > (coach ? 80 : character ? 64 : 256) ||
    (json.images?.length ?? 0) > (coach ? 12 : character ? 8 : 24) ||
    (json.extensionsUsed ?? []).some((name) =>
      coach
        ? name !== "KHR_materials_specular"
        : [
            "KHR_lights_punctual",
            "KHR_draco_mesh_compression",
            "KHR_texture_basisu",
          ].includes(name),
    )
  )
    throw new Error(
      "Architecture GLBs must contain static embedded assets; use uncompressed or Meshopt geometry and embedded PNG/JPEG/WebP textures.",
    );
  // A GLB may include one actual embedded BIN buffer. Meshopt may also
  // declare virtual fallback buffers, but only compressed views can use them.
  const binHeader = 20 + jsonLength;
  const binStart = binHeader + 8;
  const binLength =
    binHeader === buffer.byteLength
      ? 0
      : binStart <= buffer.byteLength
        ? view.getUint32(binHeader, true)
        : -1;
  const declared = json.buffers?.[0]?.byteLength ?? 0;
  if (
    binLength < 0 ||
    (binHeader !== buffer.byteLength &&
      (view.getUint32(binHeader + 4, true) !== 0x004e4942 ||
        binLength % 4 !== 0 ||
        binStart + binLength !== buffer.byteLength)) ||
    declared > binLength ||
    binLength - declared > 3 ||
    (json.buffers ?? [])
      .slice(1)
      .some((b) => !b.extensions?.EXT_meshopt_compression?.fallback)
  )
    throw new Error("Invalid embedded GLB binary chunk.");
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
      offset + count > bufferLength ||
      (entry.buffer !== 0 && !entry.extensions?.EXT_meshopt_compression)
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
        start + length > sourceLength ||
        compressed.buffer !== 0
      )
        throw new Error("Invalid compressed architecture buffer view.");
    }
    if (decodedBytes > maxDecoded)
      throw new Error("Architecture exceeds the decoded memory budget.");
  }
  let pixels = 0;
  const dimensionLimit = character ? 2048 : 4096;
  for (const image of json.images ?? []) {
    const entry = json.bufferViews![image.bufferView!]!;
    if (entry.buffer !== 0 || entry.extensions?.EXT_meshopt_compression)
      throw new Error("Images must use an uncompressed embedded binary view.");
    const [width, height] = embeddedImageDimensions(
      new Uint8Array(
        buffer,
        binStart + (entry.byteOffset ?? 0),
        entry.byteLength!,
      ),
      image.mimeType!,
    );
    pixels += width * height;
    if (
      !width ||
      !height ||
      width > dimensionLimit ||
      height > dimensionLimit ||
      pixels > (character ? 8 : 24) * 1024 * 1024
    )
      throw new Error("Embedded image exceeds the texture budget.");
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
    triangles >
      (coach ? 37000 : character ? 18000 : ARCHITECTURE_TRIANGLE_LIMIT) ||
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
  character: boolean | "coach" = false,
): Promise<ArrayBuffer> {
  const response = await fetch(url, {
    signal,
    credentials: "same-origin",
    redirect: "error",
  });
  if (!response.ok) throw new Error("Architecture file could not be loaded.");
  const limit =
    character === "coach"
      ? 2_200_000
      : character
        ? 3 * 1024 * 1024
        : ARCHITECTURE_ASSET_LIMIT;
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

// Cache only validated compressed bytes, never GPU resources. Each arena
// owns its own LRU and discards it on disposal.
function createStadiumAssetCache(limit = 6 * 1024 * 1024) {
  const entries = new Map<string, ArrayBuffer>();
  let bytes = 0,
    hits = 0,
    misses = 0;
  function forget(key: string) {
    const entry = entries.get(key);
    if (entry) {
      bytes -= entry.byteLength;
      entries.delete(key);
    }
  }
  return {
    get(key: string) {
      const entry = entries.get(key);
      if (entry) {
        hits++;
        entries.delete(key);
        entries.set(key, entry);
      } else misses++;
      return entry;
    },
    put(key: string, entry: ArrayBuffer) {
      forget(key);
      if (entry.byteLength > limit) return;
      while (bytes + entry.byteLength > limit && entries.size)
        forget(entries.keys().next().value!);
      entries.set(key, entry);
      bytes += entry.byteLength;
    },
    forget,
    clear() {
      entries.clear();
      bytes = 0;
    },
    stats() {
      return { bytes, hits, misses };
    },
  };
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
  let total = 0,
    slow = 0,
    longest = 0,
    started = 0;
  let baseline: [number, number, number] | undefined;
  let peak: [number, number, number] | undefined;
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
    total = slow = longest = started = 0;
    baseline = peak = undefined;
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
      "benchmarkTotalSamples",
      "benchmarkElapsedSeconds",
      "benchmarkSlowPercent",
      "benchmarkLongestFrame",
      "benchmarkGeometriesBaseline",
      "benchmarkGeometriesPeak",
      "benchmarkTexturesBaseline",
      "benchmarkTexturesPeak",
      "benchmarkProgramsBaseline",
      "benchmarkProgramsPeak",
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
      if (!started) started = now;
      if (previous) {
        const interval = now - previous;
        push(frames, interval);
        total++;
        if (interval > 50) slow++;
        longest = Math.max(longest, interval);
      }
      previous = now;
      const resources: [number, number, number] = [
        renderer.info.memory.geometries,
        renderer.info.memory.textures,
        renderer.info.programs?.length ?? 0,
      ];
      baseline ??= [...resources];
      peak ??= [...resources];
      for (let i = 0; i < 3; i++) peak[i] = Math.max(peak[i]!, resources[i]!);
      push(cpu, submission);
      if (!lastReport || now - lastReport >= 750) {
        lastReport = now;
        canvas.dataset.benchmarkSamples = String(frames.length);
        canvas.dataset.benchmarkTotalSamples = String(total);
        canvas.dataset.benchmarkElapsedSeconds = (
          (now - started) /
          1000
        ).toFixed(1);
        canvas.dataset.benchmarkSlowPercent = (
          total ? (slow / total) * 100 : 0
        ).toFixed(1);
        canvas.dataset.benchmarkLongestFrame = longest.toFixed(1);
        canvas.dataset.benchmarkGeometriesBaseline = String(baseline[0]);
        canvas.dataset.benchmarkGeometriesPeak = String(peak[0]);
        canvas.dataset.benchmarkTexturesBaseline = String(baseline[1]);
        canvas.dataset.benchmarkTexturesPeak = String(peak[1]);
        canvas.dataset.benchmarkProgramsBaseline = String(baseline[2]);
        canvas.dataset.benchmarkProgramsPeak = String(peak[2]);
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
  pitchside: boolean,
  reportDugout: (access: DugoutAccess) => void,
  coachAsset?: string,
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
  canvas.dataset.geometryRevision = "m11.2-cable-roof";
  canvas.dataset.characterRevision = "h31-human-v4";
  canvas.dataset.roofBays = String(ROOF_BAYS);
  canvas.dataset.roofSupports = String(ARCHITECTURE.roof.supportCount);
  canvas.dataset.roofCableRuns = String(ROOF_BAYS * 2);
  canvas.dataset.roofCompressionSegments = String(
    ROOF_DETAIL.compressionSegments,
  );
  const roofStructureInspection = inspectionView === "roof-structure";
  canvas.dataset.roofSkin = roofStructureInspection ? "hidden" : "visible";
  canvas.dataset.openTerraces = String(
    EXTERIOR_TERRACES.filter((level) => level.open).length,
  );
  canvas.dataset.hospitalityLevels = String(HOSPITALITY_LEVELS.length);
  canvas.dataset.portalReveals = String((TIER_LIST.length * SECTORS) / 3);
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
  type Member = RoofMember;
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
  const surfaceSun = { value: new T.Vector3(-110, 185, 95).normalize() };
  const surfaceSunColor = { value: new T.Color("#fff1da") };
  const surfaceSunStrength = { value: 0 };
  const surfaceSky = { value: 0 };
  const surfaceRoof = { value: roofStructureInspection ? 0 : 1 };
  const turfDetail = daylight
    ? new T.DataTexture(createTurfDetailPixels(), 256, 256, T.RGBAFormat)
    : null;
  if (turfDetail) {
    turfDetail.wrapS = turfDetail.wrapT = T.RepeatWrapping;
    turfDetail.magFilter = T.LinearFilter;
    turfDetail.minFilter = T.LinearMipmapLinearFilter;
    turfDetail.generateMipmaps = true;
    turfDetail.anisotropy = anisotropy;
    turfDetail.needsUpdate = true;
    textures.add(turfDetail);
  }
  const turfPaintColor = { value: new T.Color("#d5dccd") };
  const turfGrassRadius = { value: 6 };
  const ledBrightness = { value: LED_LIGHTING.daylight.brightness as number };
  const ledSpillStrength = { value: 0 };
  const ledSpillColor = { value: new T.Color(LED_CAMPAIGNS[0].spill) };
  const ledSpillNext = new T.Color();
  const ledSlide = { value: 0 };
  const ledNext = { value: 1 };
  const ledBlend = { value: 0 };
  type SurfaceRole =
    | "fabric"
    | "soffit"
    | "glazing"
    | "deck"
    | "turf"
    | "turf-blade";
  const surfaceInstalled = new WeakSet<T.MeshStandardMaterial>();
  function installSurfaceLighting(
    material: T.MeshStandardMaterial,
    role: SurfaceRole,
  ) {
    if (surfaceInstalled.has(material)) return;
    surfaceInstalled.add(material);
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        stCanopyBounce: canopyBounce,
        stSunDirection: surfaceSun,
        stSunColor: surfaceSunColor,
        stSunStrength: surfaceSunStrength,
        stSkyDiffuse: surfaceSky,
        stRoofActive: surfaceRoof,
      });
      shader.vertexShader = "varying vec3 stWorld;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
vec4 stPosition=vec4(transformed,1.0);
#ifdef USE_INSTANCING
stPosition=instanceMatrix*stPosition;
#endif
stWorld=(modelMatrix*stPosition).xyz;`,
      );
      shader.fragmentShader =
        `uniform float stCanopyBounce,stSunStrength,stSkyDiffuse,stRoofActive;
uniform vec3 stSunDirection,stSunColor;
varying vec3 stWorld;\n` + shader.fragmentShader;
      if (role === "turf" || role === "turf-blade") {
        Object.assign(shader.uniforms, {
          stTurfDetail: { value: turfDetail },
          stPaintColor: turfPaintColor,
          stGrassRadius: turfGrassRadius,
          stLedSpillColor: ledSpillColor,
          stLedSpillStrength: ledSpillStrength,
        });
        shader.fragmentShader =
          `uniform sampler2D stTurfDetail;
uniform vec3 stPaintColor,stLedSpillColor;
uniform float stLedSpillStrength;
${LED_SPILL_GLSL}
${TURF_PAINT_GLSL}
${TECHNICAL_AREA_PAINT_GLSL}
` + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <map_fragment>",
          `#include <map_fragment>
vec2 stTurfPoint=stWorld.xz;
vec3 stTurfGrain=texture2D(stTurfDetail,stTurfPoint/.48).rgb;
float stPatchA=texture2D(stTurfDetail,stTurfPoint/11.3).a;
float stPatchB=texture2D(stTurfDetail,vec2(stTurfPoint.x+stTurfPoint.y,stTurfPoint.y-stTurfPoint.x)/26.7).a;
float stStripe=smoothstep(.485,.515,fract((stWorld.x+52.5)/15.0));
float stField=1.0-smoothstep(0.0,.12,max(abs(stWorld.x)-52.5,abs(stWorld.z)-34.0));
float stWear=exp(-dot((abs(stTurfPoint)-vec2(46.0,0.0))/vec2(4.0,8.0),(abs(stTurfPoint)-vec2(46.0,0.0))/vec2(4.0,8.0)));
vec3 stEye=normalize(cameraPosition-stWorld);
float stNap=stEye.x*(stStripe*2.0-1.0);
float stTone=(.79+stStripe*.32+stNap*.08)*(.82+.34*stPatchA)*(.86+.28*stPatchB);
float stGrainFade=1.0-smoothstep(14.0,45.0,length(cameraPosition-stWorld));
float stMicro=mix(1.0,.47+1.06*stTurfGrain.r,stGrainFade);
diffuseColor.rgb*=mix(.93,stTone,stField)*stMicro;
diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.09,.95,.78),stWear*.18*stField);
float stTechnical=stTechnicalPaint(stTurfPoint);
float stPaint=max(stPitchPaint(stTurfPoint),stTechnical);
// The apron markings are slightly worn, with the same grass grain visible
// through their paint and identical placement on the near-camera blades.
float stPaintGrain=mix(.87+.13*stTurfGrain.r,.80+.20*stTurfGrain.r,stTechnical);
diffuseColor.rgb=mix(diffuseColor.rgb,stPaintColor*stPaintGrain,stPaint);
`,
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
roughnessFactor=clamp(mix(.83+(stTurfGrain.r-.5)*.16+(stStripe-.5)*.035,.94,stPaint),.68,1.0);`,
        );
        if (role === "turf") {
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <normal_fragment_maps>",
            `#include <normal_fragment_maps>
vec2 stSlope=(stTurfGrain.gb-.5)*.7*stGrainFade;
normal=normalize(normal+mat3(viewMatrix)*vec3(stSlope.x,0.0,stSlope.y));`,
          );
        } else {
          // Short turf scatters light through the blades; bend the shading
          // normal toward the surface rather than rendering black spikes.
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <normal_fragment_maps>",
            `#include <normal_fragment_maps>
normal=normalize(mix(normal,normalize(mat3(viewMatrix)*vec3(0.0,1.0,0.0)),.72));`,
          );
          shader.vertexShader =
            "attribute vec2 stGrassRoot; uniform float stGrassRadius;\n" +
            shader.vertexShader;
          shader.vertexShader = shader.vertexShader.replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
vec3 stRoot=vec3(stGrassRoot.x,0.0,stGrassRoot.y);
vec3 stRootWorld=(modelMatrix*instanceMatrix*vec4(stRoot,1.0)).xyz;
vec2 stPos=stRootWorld.xz;
float stD=length(stPos-cameraPosition.xz);
float stFade=1.0-smoothstep(stGrassRadius*.52,stGrassRadius,stD);
float stBowl=pow(abs(stPos.x)/61.5,4.2)+pow(abs(stPos.y)/45.5,4.2);
bool stBench=stPos.y>${(DUGOUT_LAYOUT.front - 0.05).toFixed(2)} && stPos.y<${(DUGOUT_LAYOUT.back + 0.05).toFixed(2)} && abs(abs(stPos.x)-${DUGOUT_LAYOUT.centers[1].toFixed(2)})<${(DUGOUT_LAYOUT.halfWidth + 0.05).toFixed(2)};
if(stBench || stBowl>.985 || abs(stPos.x)>56.35 || abs(stPos.y)>37.80)stFade=0.0;
transformed=stRoot+(transformed-stRoot)*stFade;
transformed.y+=.021;
`,
          );
        }
      }
      if (role === "fabric" || role === "soffit") {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
vec3 stDown=normalize(mat3(viewMatrix)*vec3(0.0,-1.0,0.0));
vec3 stSunView=normalize(mat3(viewMatrix)*stSunDirection);
float stUnderside=max(0.0,dot(normal,stDown));
vec2 stRim=abs(stWorld.xz/vec2(61.0,45.0));
float stRadial=pow(pow(stRim.x,4.2)+pow(stRim.y,4.2),1.0/4.2);
float stAngle=atan(stWorld.z,stWorld.x);
float stRimLight=exp(-max(0.0,stRadial-1.0)*2.5);
float stBanks=.76+.24*pow(.5+.5*cos(stAngle*24.0),2.0);
totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.0,.9,.79)*stCanopyBounce*stRimLight*stBanks*stUnderside;
${
  role === "fabric"
    ? `
float stBackscatter=max(0.0,-dot(normal,stSunView));
float stPanel=fract(atan(stWorld.x,-stWorld.z)*${ROOF_BAYS}.0/6.283185307-.5);
float stSeam=smoothstep(0.0,.065,min(stPanel,1.0-stPanel));
totalEmissiveRadiance+=diffuseColor.rgb*${FABRIC_TRANSMISSION}*(.52+.48*stSeam)*stUnderside*(stSunColor*stSunStrength*stBackscatter+vec3(.74,.86,1.0)*stSkyDiffuse);
`
    : ""
}`,
        );
      } else if (role === "glazing") {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
float stBay=floor((atan(stWorld.x,-stWorld.z)/6.283185307+.5)*144.0);
float stRoom=fract(sin(stBay*12.9898+floor(stWorld.y/3.9)*78.233)*43758.5453);
totalEmissiveRadiance*=mix(.16,1.0,smoothstep(.13,.36,stRoom));`,
        );
      } else {
        const { height, inner, outer } = MEMBRANE_LIGHT_ENVELOPE;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <lights_fragment_end>",
          `#include <lights_fragment_end>
${role === "turf" || role === "turf-blade" ? "reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.76,.86,1.0)*stSkyDiffuse*.17;\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*stLedSpillColor*stLedSpillStrength*stLedGroundSpill(stWorld.xz);" : ""}
if(stRoofActive>.5 && stSunStrength>0.0 && stSunDirection.y>.015 && stWorld.y<${height}){
  vec2 stPoint=stWorld.xz+stSunDirection.xz*((${height}-stWorld.y)/stSunDirection.y);
  vec2 stInner=abs(stPoint/vec2(${inner[0]}.0,${inner[1]}.0));
  vec2 stOuter=abs(stPoint/vec2(${outer[0]},${outer[1]}));
  float stA=pow(pow(stInner.x,4.2)+pow(stInner.y,4.2),1.0/4.2);
  float stB=pow(pow(stOuter.x,4.0)+pow(stOuter.y,4.0),.25);
  float stMask=smoothstep(.98,1.04,stA)*(1.0-smoothstep(.97,1.03,stB));
  float stCos=max(0.0,dot(normal,normalize(mat3(viewMatrix)*stSunDirection)));
  reflectedLight.indirectDiffuse+=diffuseColor.rgb*stSunColor*stSunStrength*${FABRIC_TRANSMISSION}*.45*stMask*stCos;
}`,
        );
      }
    };
    material.customProgramCacheKey = () => "stadium-surface-v6-" + role;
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
  // Matching color and physical maps, with independent UV repeats. Data
  // textures stay linear; only base color and room radiance are sRGB.
  function softenHumanSkin(material: T.MeshStandardMaterial) {
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
float stSkinWrap=.55+.45*max(0.0,dot(normal,normalize(mat3(viewMatrix)*vec3(0.0,1.0,0.0))));
float stSkinRim=pow(1.0-clamp(dot(normalize(normal),normalize(vViewPosition)),0.0,1.0),2.0);
reflectedLight.indirectDiffuse+=diffuseColor.rgb*(vec3(.10,.060,.040)*stSkinWrap+vec3(.045,.018,.010)*stSkinRim);`,
      );
    };
    material.customProgramCacheKey = () => "stadium-skin-diffuse-v3";
  }
  const surfaceTiles = new Map<
    StadiumSurface,
    ReturnType<typeof createStadiumSurfacePixels>
  >();
  const surfaceCache = new Map<
    string,
    Partial<T.MeshStandardMaterialParameters>
  >();
  function surfaceMaps(kind: StadiumSurface, x: number, y: number) {
    const key = `${kind}:${x}:${y}`;
    const cached = surfaceCache.get(key);
    if (cached) return cached;
    let pixels = surfaceTiles.get(kind);
    if (!pixels) {
      pixels = createStadiumSurfacePixels(kind);
      surfaceTiles.set(kind, pixels);
    }
    function tile(data: Uint8ClampedArray, color = false) {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const ctx = require2d(c),
        image = ctx.createImageData(128, 128);
      image.data.set(data);
      ctx.putImageData(image, 0, 0);
      const t = trackTexture(new T.CanvasTexture(c));
      if (color) t.colorSpace = T.SRGBColorSpace;
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.repeat.set(x, y);
      t.anisotropy = anisotropy;
      return t;
    }
    const mr = tile(pixels.metallicRoughness);
    const maps: Partial<T.MeshStandardMaterialParameters> = {
      map: tile(pixels.baseColor, true),
      normalMap: tile(pixels.normal),
      roughnessMap: mr,
      metalnessMap: mr,
      roughness: 1,
      metalness: 1,
      normalScale:
        kind === "turf" ? new T.Vector2(0.24, 0.24) : new T.Vector2(0.48, 0.48),
      ...(pixels.emissive ? { emissiveMap: tile(pixels.emissive, true) } : {}),
    };
    surfaceCache.set(key, maps);
    return maps;
  }
  const concreteMap = daylight ? surfaceMaps("concrete", 9, 5) : {};
  const concrete = standard(daylight ? "#bfc0bc" : "#96978f", concreteMap);
  const aisleMaterial = standard(daylight ? "#d7d6cd" : "#bbbcb3", concreteMap);
  const fascia = standard(daylight ? "#eeeeea" : "#d0cec6", concreteMap);
  const wallMaterial = standard(daylight ? "#9ea4a4" : "#8c8e8b", concreteMap);
  const structureMaterial = standard(
    daylight ? "#dbdad5" : "#b4b1a7",
    concreteMap,
  );
  const recessMaterial = standard(daylight ? "#242f3c" : "#636a69");
  let exteriorGlass: T.MeshStandardMaterial | null = null;
  const glassMaterial = daylight
    ? standard("#ffffff", {
        ...surfaceMaps("glass", 1, 1),
        emissive: "#fff3dc",
        emissiveIntensity: 0,
        envMapIntensity: 1.6,
      })
    : recessMaterial;
  const highlight = standard(initialAccent);
  const membraneMaterial = standard(
    daylight ? "#ffffff" : "#e1dfd7",
    daylight ? surfaceMaps("membrane", 92, 5) : {},
  );
  const claddingMaterial = standard(
    daylight ? "#ffffff" : "#c3c5c1",
    daylight ? surfaceMaps("cladding", 92, 7) : {},
  );
  const roofSteel = standard(
    daylight ? "#dedfe0" : "#8b8f8c",
    daylight ? surfaceMaps("steel", 1, 4) : {},
  );
  const cableMaterial = standard(
    daylight ? "#919ba3" : "#666e6d",
    daylight ? surfaceMaps("steel", 1, 4) : {},
  );
  const groundMaterial = standard(daylight ? "#b6b5ae" : "#414548", {
    roughness: 0.96,
  });
  const apronMaterial = standard(daylight ? "#365d25" : "#8b8e87", {
    roughness: 0.88,
    metalness: 0,
  });
  const whiteMaterial = standard(daylight ? "#f5f7f2" : "#e5e4db", {
    roughness: 0.46,
  });
  const railMaterial = daylight
    ? standard("#d6dce0", surfaceMaps("steel", 1, 4))
    : roofSteel;
  if (daylight) {
    for (const material of [
      concrete,
      aisleMaterial,
      fascia,
      wallMaterial,
      structureMaterial,
    ])
      installSurfaceLighting(material, "deck");
    installSurfaceLighting(apronMaterial, "turf");
    installSurfaceLighting(glassMaterial, "glazing");
    installSurfaceLighting(membraneMaterial, "fabric");
  }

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
      bowlPoint(u * TAU, 1.5, daylight ? 0.02 : -0.035).multiply(
        new T.Vector3(v, 1, v),
      ),
    ),
    apronMaterial,
  );
  apron.name = "playing apron";

  // World-space paint and turf share one continuous lawn at field height.
  // The legacy clay inspection keeps its separate schematic field plane.
  const pitchMaterial = daylight
    ? apronMaterial
    : standard("#ffffff", {
        map: trackTexture(createPitchTexture(anisotropy, false)),
        roughness: 0.88,
        metalness: 0,
        emissiveIntensity: 0,
      });
  if (!daylight) {
    const pitch = mesh(
      new T.PlaneGeometry(ARCHITECTURE.pitch.length, ARCHITECTURE.pitch.width),
      pitchMaterial,
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.y = 0.02;
  }
  const grassLayer =
    daylight && pitchside
      ? (() => {
          const material = standard("#365d25", {
            vertexColors: true,
            roughness: 0.86,
            metalness: 0,
          });
          installSurfaceLighting(material, "turf-blade");
          const layer = instances(
            createGrassTileGeometry("high"),
            material,
            GRASS_TILE_LIMIT,
          );
          layer.name = "camera-local turf blades";
          layer.count = 0;
          layer.frustumCulled = false;
          layer.castShadow = false;
          layer.instanceMatrix.setUsage(T.DynamicDrawUsage);
          return layer;
        })()
      : null;
  const grassHighGeometry = grassLayer?.geometry;
  const grassPerformanceGeometry = grassLayer
    ? trackGeometry(createGrassTileGeometry("performance"))
    : null;
  let grassCell = "";
  const grassDummy = new T.Object3D();
  function updateGrass(
    cameraPosition: T.Vector3,
    quality: QualityProfile["name"],
  ) {
    if (!grassLayer) return;
    turfGrassRadius.value = grassRadius(quality);
    const key = `${Math.floor(cameraPosition.x)}:${Math.floor(cameraPosition.z)}:${quality}`;
    if (grassCell === key) return;
    grassCell = key;
    grassLayer.geometry = (
      quality === "high" ? grassHighGeometry : grassPerformanceGeometry
    )!;
    const tiles = grassTiles(
      Math.floor(cameraPosition.x) + 0.5,
      Math.floor(cameraPosition.z) + 0.5,
      quality,
    );
    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i]!;
      grassDummy.position.set(tile.x, 0, tile.z);
      grassDummy.rotation.set(0, tile.rotation, 0);
      grassDummy.updateMatrix();
      grassLayer.setMatrixAt(i, grassDummy.matrix);
    }
    grassLayer.count = tiles.length;
    grassLayer.instanceMatrix.needsUpdate = true;
    canvas.dataset.grassTiles = String(tiles.length);
    canvas.dataset.grassTriangles = String(
      tiles.length * grassTileTriangles(quality),
    );
    canvas.dataset.grassRadius = String(turfGrassRadius.value);
  }
  canvas.dataset.turfRevision = daylight ? "world-pbr-grass-v1" : "clay";
  canvas.dataset.technicalAreaRevision = daylight ? "world-dashed-v1" : "none";
  canvas.dataset.technicalAreas = daylight
    ? String(DUGOUT_LAYOUT.centers.length)
    : "0";
  canvas.dataset.grassTiles = "0";
  canvas.dataset.grassTriangles = "0";
  canvas.dataset.grassRadius = "0";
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
    // Modular front-facing LED cabinets, one instanced screen batch and
    // repeated housing/support hardware. All part coordinates are cabinet-local:
    // positive Z faces the pitch, rear equipment extends away from the walk zone.
    const l = LED_BOARD_LAYOUT;
    const placements = ledCabinetPlacements();
    const cabinetWidth = l.cabinetWidth - l.cabinetGap;
    const screenWidth = cabinetWidth - 0.024;
    const displayGroup = new T.Group();
    displayGroup.name = "Modular perimeter LED displays";
    scene.add(displayGroup);
    const atlas = trackTexture(createLedCampaignAtlas());
    atlas.anisotropy = anisotropy;
    const screen = standard("#161c25", {
      roughness: 0.75,
      metalness: 0.04,
      side: T.FrontSide,
      emissive: "#ffffff",
      emissiveIntensity: 1,
    });
    screen.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        stLedAtlas: { value: atlas },
        stLedBrightness: ledBrightness,
        stLedSlide: ledSlide,
        stLedNext: ledNext,
        stLedBlend: ledBlend,
      });
      shader.vertexShader =
        "attribute float stLedOffset; varying vec2 stLedUv; varying float stLedMetres;\n" +
        shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
stLedUv=uv;
stLedMetres=stLedOffset+uv.x*${screenWidth.toFixed(3)};`,
      );
      shader.fragmentShader =
        `uniform sampler2D stLedAtlas;
uniform float stLedBrightness,stLedSlide,stLedNext,stLedBlend;
varying vec2 stLedUv;
varying float stLedMetres;
vec3 stLedAd(float index){
  return texture2D(stLedAtlas,vec2(stLedMetres/${l.repeatMetres.toFixed(1)},(${LED_CAMPAIGNS.length - 1}.0-index+mix(.025,.975,stLedUv.y))/${LED_CAMPAIGNS.length}.0)).rgb;
}
` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
vec3 stAd=mix(stLedAd(stLedSlide),stLedAd(stLedNext),stLedBlend);
vec2 stCells=stLedUv*vec2(${Math.round(screenWidth / l.pixelPitch)}.0,${Math.round(l.screenHeight / l.pixelPitch)}.0);
float stFoot=max(length(dFdx(stCells)),length(dFdy(stCells)));
float stDot=1.0-smoothstep(.28,.46,length(fract(stCells)-.5));
float stPixel=mix(.58+.42*stDot,1.0,smoothstep(.22,.85,stFoot));
float stModule=mix(.85,1.0,smoothstep(.0,.009,abs(fract(stLedUv.x*4.0+.5)-.5)));
stAd*=stPixel*stModule;
diffuseColor.rgb=mix(diffuseColor.rgb,stAd,.28);`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
totalEmissiveRadiance=stAd*stLedBrightness;`,
      );
    };
    screen.customProgramCacheKey = () => "stadium-perimeter-led-v1";
    const frame = standard("#293039", { roughness: 0.62, metalness: 0.38 });
    const rear = standard("#3a4149", { roughness: 0.72, metalness: 0.2 });
    const steel = standard("#535e68", { roughness: 0.49, metalness: 0.58 });
    const vent = standard("#151b22", { roughness: 0.84, metalness: 0.1 });
    const rubber = standard("#262c31", { roughness: 0.88 });
    const status = standard("#377266", {
      roughness: 0.8,
      emissive: "#419c73",
      emissiveIntensity: 0.35,
    });
    type LedPart = { x: number; y: number; z: number; rx?: number };
    let batches = 0,
      triangles = 0;
    const ledTransform = new T.Object3D();
    function cabinetBatch(
      geometry: T.BufferGeometry,
      material: T.Material,
      parts: readonly LedPart[],
    ) {
      const batch = instances(
        geometry,
        material,
        placements.length * parts.length,
        displayGroup,
      );
      let at = 0;
      for (const p of placements)
        for (const o of parts) {
          const c = Math.cos(p.yaw),
            s = Math.sin(p.yaw);
          ledTransform.position.set(
            p.x + c * o.x + s * o.z,
            o.y,
            p.z - s * o.x + c * o.z,
          );
          ledTransform.rotation.set(o.rx ?? 0, p.yaw, 0, "YXZ");
          ledTransform.updateMatrix();
          batch.setMatrixAt(at++, ledTransform.matrix);
        }
      finishInstances(batch);
      const count = geometry.index
        ? geometry.index.count / 3
        : geometry.getAttribute("position").count / 3;
      batches++;
      triangles += count * batch.count;
      return batch;
    }
    const screenGeo = new T.PlaneGeometry(screenWidth, l.screenHeight);
    screenGeo.setAttribute(
      "stLedOffset",
      new T.InstancedBufferAttribute(
        new Float32Array(placements.map((p) => p.offset)),
        1,
      ),
    );
    cabinetBatch(screenGeo, screen, [{ x: 0, y: l.centerY, z: 0.009 }]);
    // Dark cabinet body, trim, isolated rear electronics and ventilation slots.
    cabinetBatch(
      new T.BoxGeometry(cabinetWidth, l.screenHeight + 0.04, 0.16),
      frame,
      [{ x: 0, y: l.centerY, z: -0.08 }],
    );
    cabinetBatch(new T.BoxGeometry(cabinetWidth, 0.035, 0.16), rubber, [
      { x: 0, y: l.centerY + l.screenHeight / 2 + 0.03, z: -0.078 },
    ]);
    cabinetBatch(new T.BoxGeometry(cabinetWidth - 0.1, 0.72, 0.025), rear, [
      { x: 0, y: l.centerY, z: -0.17 },
    ]);
    cabinetBatch(new T.BoxGeometry(0.46, 0.38, 0.085), vent, [
      { x: 0.52, y: 0.56, z: -0.215 },
    ]);
    cabinetBatch(
      new T.BoxGeometry(0.36, 0.024, 0.012),
      steel,
      Array.from({ length: 6 }, (_, i) => ({
        x: 0.52,
        y: 0.44 + i * 0.047,
        z: -0.262,
      })),
    );
    cabinetBatch(new T.BoxGeometry(0.25, 0.11, 0.018), steel, [
      { x: -0.58, y: 0.56, z: -0.187 },
    ]);
    cabinetBatch(new T.BoxGeometry(0.055, 0.035, 0.013), status, [
      { x: 0.65, y: 0.71, z: -0.263 },
    ]);
    // Grounded support feet, brackets and low-profile rear ballast.
    const feet = [-0.66, 0.66];
    cabinetBatch(
      new T.BoxGeometry(0.16, 0.095, 0.55),
      rubber,
      feet.map((x) => ({ x, y: 0.07, z: -0.26 })),
    );
    cabinetBatch(
      new T.BoxGeometry(0.06, 0.69, 0.075),
      steel,
      feet.map((x) => ({ x, y: 0.43, z: -0.23, rx: -0.19 })),
    );
    cabinetBatch(
      new T.BoxGeometry(0.24, 0.17, 0.19),
      frame,
      feet.map((x) => ({ x, y: 0.15, z: -0.43 })),
    );
    canvas.dataset.ledBoardRevision = "modular-led-v1";
    canvas.dataset.ledCabinets = String(placements.length);
    canvas.dataset.ledBatches = String(batches);
    canvas.dataset.ledTriangles = String(triangles);
  }

  const dugoutPickMeshes: T.InstancedMesh[] = [];
  if (daylight) {
    // Original architectural shelter and upholstered seats. Shared geometry and
    // instancing keep the technical areas affordable even in the crowded bowl.
    let dugoutTriangles = 0,
      dugoutCalls = 0;
    const group = new T.Group();
    group.name = "Detailed technical areas";
    scene.add(group);
    const seats = dugoutSeatOrigins(),
      centers = DUGOUT_LAYOUT.centers;
    const steel = standard("#89949b", {
      ...surfaceMaps("steel", 1, 1),
      roughness: 0.38,
      metalness: 0.65,
    });
    const powder = standard("#35434e", { roughness: 0.53, metalness: 0.46 });
    const gasket = standard("#18212a", { roughness: 0.83, metalness: 0 });
    const shell = standard("#263544", { roughness: 0.49, metalness: 0.08 });
    const leatherMap = surfaceMaps("leather", 2, 2);
    const upholstery = standard("#263f63", {
      ...leatherMap,
      roughnessMap: null,
      roughness: 0.67,
      metalness: 0,
    });
    const insert = standard("#334c70", {
      ...leatherMap,
      roughnessMap: null,
      roughness: 0.72,
      metalness: 0,
    });
    const homeTrim = standard("#742840", {
      ...leatherMap,
      roughnessMap: null,
      roughness: 0.7,
      metalness: 0,
    });
    const awayTrim = standard("#385571", {
      ...leatherMap,
      roughnessMap: null,
      roughness: 0.72,
      metalness: 0,
    });
    const rubber = standard("#454c51", {
      roughness: 0.94,
      normalMap: concreteMap.normalMap,
      normalScale: new T.Vector2(0.34, 0.34),
    });
    const slab = standard("#777c80", {
      ...concreteMap,
      roughness: 0.86,
      metalness: 0,
    });
    const glazing = trackMaterial(
      new T.MeshPhysicalMaterial({
        color: "#c9e2ec",
        roughness: 0.17,
        metalness: 0,
        clearcoat: 0.78,
        clearcoatRoughness: 0.14,
        transparent: true,
        opacity: 0.19,
        depthWrite: false,
        side: T.DoubleSide,
        forceSinglePass: true,
        envMapIntensity: 0.95,
      }),
    );
    // Grazing-angle reflections without a costly second scene transmission pass.
    glazing.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `float stGlassFresnel=pow(1.0-clamp(abs(dot(normal,normalize(vViewPosition))),0.0,1.0),3.0);
diffuseColor.a=mix(.10,.39,stGlassFresnel);
#include <opaque_fragment>`,
      );
    };
    glazing.customProgramCacheKey = () => "stadium-dugout-polycarbonate-v1";
    type Part = {
      x: number;
      y: number;
      z: number;
      rx?: number;
      ry?: number;
      rz?: number;
    };
    const transformer = new T.Object3D();
    const triangles = (g: T.BufferGeometry) =>
      g.index ? g.index.count / 3 : g.getAttribute("position").count / 3;
    function batchPart(
      g: T.BufferGeometry,
      mat: T.Material,
      parts: readonly Part[],
      cast = true,
      order = 0,
    ) {
      const result = instances(g, mat, parts.length, group);
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i]!;
        transformer.position.set(p.x, p.y, p.z);
        transformer.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0);
        transformer.updateMatrix();
        result.setMatrixAt(i, transformer.matrix);
      }
      finishInstances(result);
      result.castShadow = cast;
      result.renderOrder = order;
      dugoutTriangles += triangles(g) * parts.length;
      dugoutCalls++;
      return result;
    }
    const atBoth = (x: number, y: number, z: number): Part[] =>
      centers.map((center) => ({ x: center + x, y, z }));
    const atSeats = (offsets: readonly Part[], team?: number): Part[] =>
      seats
        .filter((seat) => team === undefined || seat.team === team)
        .flatMap((seat) =>
          offsets.map((o) => ({ ...o, x: seat.x + o.x, z: seat.z + o.z })),
        );
    const box = (w: number, h: number, d: number, r: number) =>
      createDugoutBeveledBox(w, h, d, r);
    // Floor, recessed nonslip surface, nosing and anti-slip front-edge rails.
    batchPart(box(12.98, 0.12, 1.98, 0.018), slab, atBoth(0, 0.08, 36.15));
    batchPart(box(12.86, 0.023, 1.82, 0.008), rubber, atBoth(0, 0.148, 36.19));
    batchPart(box(12.94, 0.035, 0.095, 0.009), steel, atBoth(0, 0.146, 35.21));
    batchPart(
      box(12.83, 0.013, 0.018, 0.003),
      gasket,
      centers.flatMap((center) =>
        [35.24, 35.28, 35.32].map((z) => ({ x: center, y: 0.169, z })),
      ),
    );
    // Longitudinal foundation rails and visible framing for the canopy.
    const curve = dugoutShelterCurve(),
      ribPlaces: Part[] = centers.flatMap((center) =>
        Array.from({ length: DUGOUT_LAYOUT.bays + 1 }, (_, i) => ({
          x: center - 6.42 + (i * 12.84) / DUGOUT_LAYOUT.bays,
          y: 0,
          z: 0,
        })),
      );
    batchPart(
      new T.TubeGeometry(curve, 42, 0.027, 10, false),
      powder,
      ribPlaces,
    );
    const railPoints = [
      curve.getPoint(0),
      curve.getPoint(0.3),
      curve.getPoint(0.63),
      curve.getPoint(1),
    ];
    batchPart(
      box(12.91, 0.05, 0.058, 0.009),
      powder,
      centers.flatMap((center) =>
        railPoints.map((q) => ({ x: center, y: q.y, z: q.z })),
      ),
    );
    batchPart(box(12.9, 0.052, 0.055, 0.008), steel, atBoth(0, 0.203, 37.035));
    const ends = centers.flatMap((center) =>
      [-6.42, 6.42].map((x) => ({ x: center + x, y: 0, z: 0 })),
    );
    batchPart(
      box(0.04, 0.045, 1.81, 0.006),
      powder,
      ends.map((p) => ({ ...p, y: 0.177, z: 36.14 })),
    );
    batchPart(
      box(0.045, 2.02, 0.046, 0.007),
      powder,
      ends.map((p) => ({ ...p, y: 1.18, z: 35.25 })),
    );
    batchPart(
      box(0.15, 0.025, 0.13, 0.006),
      steel,
      ribPlaces.map((p) => ({ ...p, y: 0.166, z: 37.01 })),
    );
    const boltPlaces = ribPlaces.flatMap((p) =>
      [-0.045, 0.045].map((dx) => ({ x: p.x + dx, y: 0.187, z: 37.01 })),
    );
    batchPart(
      new T.CylinderGeometry(0.012, 0.012, 0.012, 6),
      gasket,
      boltPlaces,
    );
    // Individual curved glass bays and end profile cut from the same section.
    batchPart(
      createDugoutGlazingGeometry(),
      glazing,
      atBoth(0, 0, 0),
      false,
      4,
    );
    batchPart(createDugoutEndGlazing(), glazing, ends, false, 5);
    // Back wall low kick plate, cushion supports, individual pedestal frames.
    batchPart(box(12.78, 0.21, 0.055, 0.01), powder, atBoth(0, 0.27, 36.99));
    batchPart(box(12.05, 0.075, 0.1, 0.015), powder, atBoth(0, 0.43, 36.36));
    batchPart(
      box(0.34, 0.035, 0.42, 0.012),
      powder,
      atSeats([{ x: 0, y: 0.18, z: 0.045 }]),
    );
    batchPart(
      box(0.11, 0.31, 0.125, 0.014),
      steel,
      atSeats([{ x: 0, y: 0.345, z: 0.065 }]),
    );
    batchPart(
      box(0.57, 0.075, 0.48, 0.024),
      shell,
      atSeats([{ x: 0, y: 0.49, z: -0.02 }]),
    );
    dugoutPickMeshes.push(
      batchPart(
        createDugoutCushionGeometry(DUGOUT_PAN),
        upholstery,
        atSeats([{ x: 0, y: 0, z: 0 }]),
      ),
    );
    dugoutPickMeshes.push(
      batchPart(
        createDugoutCushionGeometry(DUGOUT_BACK_SHELL),
        shell,
        atSeats([{ x: 0, y: 0, z: 0 }]),
      ),
    );
    dugoutPickMeshes.push(
      batchPart(
        createDugoutCushionGeometry(DUGOUT_BACK_CUSHION),
        insert,
        atSeats([{ x: 0, y: 0, z: 0 }]),
      ),
    );
    const bolsterGeometry = createDugoutCushionGeometry(DUGOUT_BOLSTER, 20);
    const bolsters = [
      { x: -0.246, y: 0, z: 0 },
      { x: 0.246, y: 0, z: 0 },
    ];
    batchPart(bolsterGeometry, homeTrim, atSeats(bolsters, 0));
    batchPart(bolsterGeometry, awayTrim, atSeats(bolsters, 1));
    batchPart(
      createDugoutCushionGeometry(
        [
          [1.345, 0.09, 0.014, 0.348],
          [1.36, 0.132, 0.023, 0.348],
          [1.41, 0.137, 0.025, 0.36],
          [1.455, 0.1, 0.015, 0.377],
          [1.47, 0.045, 0.008, 0.39],
        ],
        20,
      ),
      upholstery,
      atSeats([{ x: 0, y: 0, z: 0 }]),
    );
    // Armrests are actual padded supports rather than seat-width blocks.
    batchPart(
      box(0.05, 0.245, 0.065, 0.009),
      powder,
      atSeats([-0.36, 0.36].map((x) => ({ x, y: 0.652, z: 0.09 }))),
    );
    batchPart(
      box(0.083, 0.065, 0.43, 0.022),
      gasket,
      atSeats([-0.36, 0.36].map((x) => ({ x, y: 0.78, z: -0.035 }))),
    );
    batchPart(
      new T.CylinderGeometry(0.019, 0.019, 0.014, 12),
      steel,
      atSeats(
        [-0.36, 0.36].map((x) => ({ x, y: 0.796, z: 0.13, rz: Math.PI / 2 })),
      ),
    );
    // Embossed seam channels sit in front of the central padded backrest.
    for (const [y, z] of [
      [0.91, 0.208],
      [1.1, 0.255],
      [1.3, 0.297],
    ] as const) {
      const seam = new T.CatmullRomCurve3([
        new T.Vector3(-0.19, y, z + 0.012),
        new T.Vector3(-0.1, y, z),
        new T.Vector3(0.1, y, z),
        new T.Vector3(0.19, y, z + 0.012),
      ]);
      batchPart(
        new T.TubeGeometry(seam, 12, 0.0026, 5, false),
        gasket,
        atSeats([{ x: 0, y: 0, z: 0 }]),
        false,
      );
    }
    // Low-cost soft contact shadows remain visible at night when the key
    // shadow map is off, and are grounded beneath the shelter and pedestals.
    const ao = trackTexture(createLampHaloTexture());
    const groundShadow = basic("#071219", {
      map: ao,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: T.DoubleSide,
    });
    const slabShadow = new T.PlaneGeometry(14.0, 2.9);
    slabShadow.rotateX(-Math.PI / 2);
    batchPart(slabShadow, groundShadow, atBoth(0, 0.024, 36.13), false, 1);
    const seatShadow = new T.PlaneGeometry(0.91, 0.89);
    seatShadow.rotateX(-Math.PI / 2);
    batchPart(
      seatShadow,
      groundShadow,
      atSeats([{ x: 0, y: 0.162, z: 0.045 }]),
      false,
      2,
    );
    canvas.dataset.dugoutRevision = "curved-glazed-upholstery-v1";
    canvas.dataset.dugoutSeats = String(seats.length);
    canvas.dataset.dugoutBays = String(centers.length * DUGOUT_LAYOUT.bays);
    canvas.dataset.dugoutTriangles = String(dugoutTriangles);
    canvas.dataset.dugoutBatches = String(dugoutCalls);
  }

  // Three seating bowls. Separate aisle half-steps, front walls and rear
  // concrete volumes replace the former single uninterrupted sloping skin.
  const deckMeshes: T.Mesh[] = [];
  const deckInfo = new Map<T.Mesh, { ring: number; section: number }>();
  for (const tier of TIER_LIST) {
    const front = tier.depth - tier.depthStep / 2;
    const back = tierBack(tier);
    mesh(createProfileSweepGeometry(tierLipProfile(tier)), fascia);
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

  // Thin blue pitch-facing ribbons on the elevated tier noses. Original
  // matchday typography; no reproduction of an official screen or sponsor.
  const tierRibbonMaterial = daylight
    ? standard("#ffffff", {
        map: trackTexture(
          createIdentityTexture("CAMP NOU", "#e9f1ff", "#15366a", 24),
        ),
        roughness: 0.64,
        emissive: "#18417b",
        emissiveIntensity: 0.08,
      })
    : recessMaterial;
  if (daylight) ledBoardMaterials.push(tierRibbonMaterial);
  for (const tier of [MIDDLE_TIER, UPPER_TIER]) {
    const front = tier.depth - tier.depthStep / 2;
    const ribbon = createBandGeometry(
      front - 0.435,
      tier.height - 0.79,
      tier.height - 0.23,
      384,
    );
    // The lettering is read from the pitch-facing (inside) face.
    const uv = ribbon.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    mesh(ribbon, tierRibbonMaterial);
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
    const reveals: T.BufferGeometry[] = [];
    for (let boundary = 0; boundary < SECTORS; boundary += 3) {
      const opening = portalOpening(tier, boundary);
      const { theta, endDepth: depth, floor: y, halfAngle, height } = opening;
      reveals.push(createPortalRevealGeometry(tier, boundary));
      const center = bowlPoint(theta, depth, y);
      const normal = outwardNormal(theta, depth);
      const tangent = new T.Vector3(-normal.z, 0, normal.x);
      const width = bowlPoint(theta - halfAngle, depth, y).distanceTo(
        bowlPoint(theta + halfAngle, depth, y),
      );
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
    mesh(mergeAisleGeometry(reveals), wallMaterial);
  }

  // Two recessed hospitality floors. Thick chamfered slab noses, a shadow
  // gap, deep-set divided glazing and structural pilasters establish actual
  // 3D layers rather than a single glossy circular band.
  const hospitalityMullions: Member[] = [];
  const hospitalitySoffits: Member[] = [];
  for (const level of HOSPITALITY_LEVELS) {
    const { floor, ceiling, front } = level;
    mesh(annularGeometry(front - 0.9, 46, floor), fascia);
    mesh(annularGeometry(front - 0.9, 46, ceiling), structureMaterial);
    mesh(
      createProfileSweepGeometry([
        [front - 0.94, floor + 0.34],
        [front - 1.02, floor + 0.16],
        [front - 1.02, floor - 0.28],
        [front - 0.58, floor - 0.48],
        [front + 0.35, floor - 0.48],
        [front + 0.35, floor + 0.34],
      ]),
      fascia,
    );
    mesh(
      createBandGeometry(front + 1.35, floor + 0.34, ceiling - 0.16, 384),
      recessMaterial,
    );
    mesh(
      createInsetBayGeometry(front + 0.68, floor + 0.61, ceiling - 0.29),
      glassMaterial,
    );
    mesh(
      createBandGeometry(front + 0.38, floor + 0.38, floor + 0.62, 384),
      roofSteel,
    );
    mesh(
      createBandGeometry(front + 0.38, ceiling - 0.3, ceiling - 0.11, 384),
      roofSteel,
    );
    const ribbon = createBandGeometry(
      front - 1.035,
      floor - 0.2,
      floor + 0.12,
      384,
    );
    const uv = ribbon.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    mesh(ribbon, tierRibbonMaterial);
    for (let i = 0; i < 144; i++) {
      const theta = (TAU * i) / 144;
      hospitalityMullions.push({
        from: bowlPoint(theta, front + 0.4, floor + 0.35),
        to: bowlPoint(theta, front + 0.4, ceiling - 0.12),
        width: i % 3 === 0 ? 0.38 : 0.16,
        depth: 0.65,
      });
      if (i % 3 === 0)
        hospitalitySoffits.push({
          from: bowlPoint(theta, front - 0.68, ceiling - 0.19),
          to: bowlPoint(theta, front + 2.7, ceiling - 0.19),
          width: 0.19,
          depth: 0.34,
        });
    }
  }
  members(hospitalityMullions, structureMaterial);
  members(hospitalitySoffits, roofSteel);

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
  const terraces = EXTERIOR_TERRACES;
  const terraceMembers: Member[] = [];
  const terraceRails: Member[] = [];
  const terraceSoffits: Member[] = [];
  for (const level of terraces) {
    const edgeStart = Math.max(level.inner, level.outer - 1.15);
    if (edgeStart > level.inner) {
      mesh(annularGeometry(level.inner, edgeStart, level.y), fascia);
      mesh(
        annularGeometry(level.inner, edgeStart, level.y - 0.85),
        structureMaterial,
      );
    }
    mesh(createProfileSweepGeometry(terraceEdgeProfile(level)), fascia);
    // Three publicly open terraces with low concrete curbs and fine rails.
    // The top maintenance rim remains a solid parapet. Permanent geometry
    // must not vanish when a detailed external glazing GLB loads.
    mesh(
      createBandGeometry(
        level.outer - 0.24,
        level.y,
        level.y + (level.open ? 0.2 : 0.93),
        384,
      ),
      fascia,
    );
    if (!level.open) continue;
    const edge = level.outer - 0.26;
    for (let i = 0; i < 192; i++) {
      const a = (i / 192) * TAU,
        b = ((i + 1) / 192) * TAU;
      for (const h of [0.57, 1.12])
        terraceRails.push({
          from: bowlPoint(a, edge, level.y + h),
          to: bowlPoint(b, edge, level.y + h),
          width: h > 1 ? 0.09 : 0.055,
        });
      terraceRails.push({
        from: bowlPoint(a, edge, level.y + 0.2),
        to: bowlPoint(a, edge, level.y + 1.12),
        width: 0.055,
      });
      if (i % 4 === 0)
        terraceSoffits.push({
          from: bowlPoint(
            a,
            Math.max(level.inner, level.outer - 5.1),
            level.y - 1.04,
          ),
          to: bowlPoint(a, level.outer - 0.8, level.y - 1.04),
          width: 0.28,
          depth: 0.38,
        });
    }
  }
  members(terraceRails, railMaterial);
  members(terraceSoffits, structureMaterial);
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
    exteriorGlass = standard("#ffffff", {
      ...surfaceMaps("glass", 1, 1),
      emissive: "#fff3dc",
      emissiveIntensity: 0,
      envMapIntensity: 1.6,
    });
    installSurfaceLighting(exteriorGlass, "glazing");
    const frameMembers: Member[] = [];
    for (const band of EXTERIOR_GLASS_BANDS) {
      mesh(
        createGlazingBandGeometry(band, band.bottom, band.top, 0, 288, 144),
        exteriorGlass,
        facadeFallback,
      );
      const mid = (band.bottom + band.top) * 0.5;
      mesh(
        createGlazingBandGeometry(band, mid - 0.13, mid + 0.13, 0.12),
        roofSteel,
        facadeFallback,
      );
      for (let i = 0; i < 144; i++) {
        const a = (i / 144) * TAU;
        frameMembers.push({
          from: bowlPoint(a, band.bottomDepth + 0.17, band.bottom),
          to: bowlPoint(a, band.topDepth + 0.17, band.top),
          width: 0.12,
          depth: 0.16,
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
  canopyFallback.visible = !roofStructureInspection;
  const membrane = mesh(
    createRoofPanelGeometry("membrane"),
    membraneMaterial,
    canopyFallback,
  );
  const cladding = mesh(
    createRoofPanelGeometry("cladding"),
    claddingMaterial,
    canopyFallback,
  );
  membrane.castShadow = daylight;
  cladding.castShadow = daylight;
  const undersideMaterial = daylight
    ? standard("#ffffff", surfaceMaps("membrane", 92, 4))
    : null;
  if (undersideMaterial) {
    mesh(
      createRoofPanelGeometry("membrane", -0.085, true),
      undersideMaterial,
      canopyFallback,
    );
    const soffit = standard("#ffffff", surfaceMaps("soffit", 92, 6));
    mesh(
      createRoofPanelGeometry("cladding", -0.13, true),
      soffit,
      canopyFallback,
    );
    installSurfaceLighting(undersideMaterial, "fabric");
    installSurfaceLighting(soffit, "soffit");
  }
  // Upper-side lighting skin, hidden from the seated underside. Preserves
  // the calibrated base roof mesh and the solar field in daytime.
  const canopyLight = daylight
    ? mesh(
        roofSurface(0, ARCHITECTURE.roof.membraneEnd, 0.32),
        basic("#ffffff", {
          map: trackTexture(createCanopyLightTexture()),
          side: T.DoubleSide,
          transparent: true,
          opacity: 0.42,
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
        ...surfaceMaps("solar", 1, 1),
      }),
      canopyFallback,
    );
  }
  // Beveled outer box ring, separate upper/lower tensile chords and the
  // rear service-frame chord; this permanent skeleton remains in every shell.
  const d = ROOF_DETAIL;
  const compression = mesh(
    createRoofSectionGeometry(roofCompressionProfile()),
    roofSteel,
    roofGroup,
  );
  compression.castShadow = daylight;
  for (const [t, y, w, h] of [
    [d.innerRingT, d.upperChordY, 0.004, 0.26],
    [d.innerRingT, d.lowerChordY, 0.0048, 0.29],
    [d.rearChordT, d.lowerChordY, 0.0034, 0.2],
  ] as const) {
    const chord = mesh(
      createRoofSectionGeometry(roofChordProfile(t, y, w, h)),
      roofSteel,
      roofGroup,
    );
    chord.castShadow = daylight;
  }
  for (const t of [0.033, d.rearChordT + 0.014]) {
    mesh(
      createRoofSectionGeometry(
        roofChordProfile(t, -1.81, 0.0016, 0.09),
        ROOF_BAYS * 2,
      ),
      roofSteel,
      roofGroup,
    );
  }
  mesh(roofRing(1, 0.55, -0.2), roofSteel, roofGroup);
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
        const anchor = roofPoint(
          theta - (side * 1.42) / Math.hypot(center.x, center.z),
          d.innerRingT,
          d.lowerChordY,
        );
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
      [lampPositions, 2.7, 0.56],
      [bankPositions, 6.6, 0.13],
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
      const anchor = roofPoint(
        theta - (side * 9.1) / Math.hypot(center.x, center.z),
        d.innerRingT,
        d.upperChordY,
      );
      scoreboardSupports.push({ from: top, to: anchor, width: 0.14 });
    }
  }
  members(scoreboardSupports, roofSteel, roofGroup, true);
  const roofMembers = createRoofMembers();
  canvas.dataset.roofMembers = String(
    Object.values(roofMembers).reduce((sum, parts) => sum + parts.length, 0),
  );
  const hardwareMaterial = standard(daylight ? "#b5bec5" : "#a7a8a0", {
    metalness: daylight ? 0.53 : 0,
    roughness: 0.4,
  });
  members(roofMembers.columns, roofSteel, roofGroup);
  members(roofMembers.bearings, hardwareMaterial, roofGroup);
  members(roofMembers.columnFeet, hardwareMaterial, roofGroup);
  members(roofMembers.innerWebs, roofSteel, roofGroup);
  members(roofMembers.upperCables, cableMaterial, roofGroup, true);
  members(roofMembers.lowerCables, cableMaterial, roofGroup, true);
  members(roofMembers.hangers, cableMaterial, roofGroup, true);
  members(roofMembers.sockets, hardwareMaterial, roofGroup, true);
  members(roofMembers.pins, roofSteel, roofGroup, true);
  members(roofMembers.seams, roofSteel, roofGroup, true);
  members(roofMembers.purlins, roofSteel, roofGroup);
  members(roofMembers.eave, roofSteel, roofGroup);
  members(roofMembers.ringSplices, hardwareMaterial, roofGroup);
  members(roofMembers.serviceRails, railMaterial, roofGroup, true);
  members(roofMembers.serviceDeck, roofSteel, roofGroup);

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
    for (const [index, { y: level, outer }] of EXTERIOR_TERRACES.entries()) {
      const fasciaGlow = basic(facadeLightColors[index]!, {
        transparent: true,
        opacity: 0.66,
        toneMapped: false,
      });
      mesh(
        createBandGeometry(outer + 0.025, level - 0.36, level - 0.15, 192),
        fasciaGlow,
        concourseGlow,
      );
      mesh(
        createBandGeometry(outer + 0.035, level - 0.32, level - 0.24, 192),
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
    headHigh: T.BufferGeometry;
    headLow: T.BufferGeometry;
    localByRank: Uint32Array;
    order: Uint32Array;
    slots: Uint32Array;
    reserved: number;
  } | null = null;
  let nearCrowd: {
    bodies: T.InstancedMesh;
    heads: T.InstancedMesh;
    legs: T.InstancedMesh;
    shoes: T.InstancedMesh;
    faces: T.InstancedMesh;
    sleeves: T.InstancedMesh;
    skinArms: T.InstancedMesh;
    hands: T.InstancedMesh;
    scarves: T.InstancedMesh;
  } | null = null;
  const HERO_CAPACITY = 64;
  let heroCrowd: { heads: T.InstancedMesh; faces: T.InstancedMesh } | null =
    null;
  let nearHairBatches: T.InstancedMesh[] = [];
  const nearHairSlots: { style: number; local: number }[] = [];
  const nearHairCounts = new Uint16Array(6);
  let nearHeroCount = 0;
  const headWorld = new T.Matrix4(),
    headPivotMatrix = new T.Matrix4().makeTranslation(0, -1.021, 0.086);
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
    const look = supporterAppearance(id);
    crowdDummy.rotation.set(
      look.posture * 0.48,
      (variation - 0.5) * 0.32,
      sway + look.posture * 0.18,
    );
    crowdDummy.scale.set(
      hidden ? 0.00001 : look.width,
      hidden ? 0.00001 : look.height,
      hidden ? 0.00001 : 0.94 + variation * 0.09,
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
    const torso = trackGeometry(createCrowdSilhouette(6));
    const compactTorso = trackGeometry(createCrowdSilhouette(4));
    const farHead = trackGeometry(createCrowdHead(false));
    const middleHead = trackGeometry(createCrowdHead(true));
    const material = standard("#ffffff", {
      roughness: 0.92,
      vertexColors: true,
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
float stPulse=.65+.35*sin(stCrowdTime*.42+stPhase*.19);
transformed.x+=sin(stCrowdTime*1.8+stPhase)*0.021*stWeight*stCrowdMotion*stPulse;
transformed.y+=sin(stCrowdTime*2.15+stPhase*.74)*0.012*stWeight*stCrowdMotion*stPulse;
#endif`,
      );
    };
    material.customProgramCacheKey = () => "stadium-far-crowd-v3";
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
      headHigh: middleHead,
      headLow: farHead,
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
      color.lerp(new T.Color("#57544f"), 0.12 + ((hash >>> 17) & 7) * 0.025);
      color.multiplyScalar(0.74 + ((hash >>> 20) & 15) / 58);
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
    const mat = standard("#ffffff", {
      ...surfaceMaps("leather", 1, 1),
      side: T.FrontSide,
    });
    const skinMat = standard("#ffffff", {
      ...surfaceMaps("skin", 1, 1),
      side: T.FrontSide,
    });
    const faceMat = standard("#ffffff", {
      roughness: 0.72,
      vertexColors: true,
      side: T.FrontSide,
    });
    const headMat = standard("#ffffff", {
      ...surfaceMaps("skin", 1, 1),
      vertexColors: true,
      side: T.FrontSide,
    });
    softenHumanSkin(headMat);
    softenHumanSkin(skinMat);
    const cloth = standard("#ffffff", {
      ...surfaceMaps("kit", 2, 2),
      side: T.FrontSide,
    });
    const bodyCloth = standard("#ffffff", {
      ...surfaceMaps("kit", 2, 2),
      side: T.FrontSide,
    });
    // Per-seat garment types change the actual fabric pattern, not the
    // spectator identity or draw-call count.
    bodyCloth.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "attribute float stGarment; varying float stGarmentKind; varying vec2 stClothUV;\n" +
        shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nstGarmentKind=stGarment; stClothUV=uv;",
      );
      shader.fragmentShader =
        "varying float stGarmentKind; varying vec2 stClothUV;\n" +
        shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
float stBand=step(.5,fract(stClothUV.x*4.0));
if(stGarmentKind<2.0){
  vec3 stStripe=mix(vec3(.035,.065,.17),vec3(.30,.022,.055),stBand);
  diffuseColor.rgb=mix(diffuseColor.rgb,stStripe,.76);
}else if(stGarmentKind<3.0){
  diffuseColor.rgb*=.86+.14*step(.15,fract(stClothUV.y*5.0));
}
if(stGarmentKind>=4.0){
  float stZip=1.0-smoothstep(.004,.009,min(stClothUV.x,1.0-stClothUV.x));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.065,.068,.075),stZip*.65);
}
float stHem=1.0-smoothstep(.0,.028,stClothUV.y);
diffuseColor.rgb*=1.0-.13*stHem;
`,
      );
    };
    bodyCloth.customProgramCacheKey = () => "stadium-crowd-garment-v2";
    const torso = sculptClothing(
      playerProfile(
        [
          [0.43, 0.112, 0.091, -0.064],
          [0.47, 0.139, 0.099, -0.066],
          [0.52, 0.147, 0.102, -0.065],
          [0.6, 0.141, 0.105, -0.064],
          [0.68, 0.146, 0.11, -0.065],
          [0.74, 0.161, 0.109, -0.067],
          [0.79, 0.167, 0.097, -0.068],
          [0.815, 0.151, 0.092, -0.071],
          [0.845, 0.114, 0.072, -0.073],
          [0.877, 0.062, 0.055, -0.075],
        ],
        16,
      ),
      0.038,
      3,
    );
    torso.setAttribute(
      "stGarment",
      new T.InstancedBufferAttribute(new Float32Array(NEAR_CAPACITY), 1),
    );
    const toSupporter = (g: T.BufferGeometry) =>
      g
        .translate(0, -1.65, 0)
        .scale(0.91, 0.91, 0.91)
        .rotateY(Math.PI)
        .translate(0, 1.021, -0.086);
    function headGeometry(hero: boolean) {
      return joinSpectatorParts(
        [
          toSupporter(createHumanHeadGeometry(hero ? 36 : 14, hero ? 30 : 12)),
          new T.CylinderGeometry(0.046, 0.052, 0.082, 10).translate(
            0,
            0.892,
            -0.075,
          ),
          ...[-1, 1].map((side) =>
            toSupporter(
              createHumanEarGeometry(side, hero ? 18 : 8, hero ? 5 : 2),
            ),
          ),
        ],
        true,
      );
    }
    const legs = joinSpectatorParts(
      [-1, 1].flatMap((side) => [
        new T.CapsuleGeometry(0.067, 0.17, 3, 8)
          .rotateX(Math.PI / 2)
          .translate(side * 0.081, 0.46, -0.178),
        new T.CylinderGeometry(0.051, 0.039, 0.34, 8)
          .rotateX(-0.12)
          .translate(side * 0.083, 0.265, -0.26),
      ]),
    );
    const shoes = joinSpectatorParts(
      [-1, 1].flatMap((side) => [
        new T.SphereGeometry(0.085, 9, 5)
          .scale(0.6, 0.43, 1.14)
          .translate(side * 0.082, 0.066, -0.307),
        new T.SphereGeometry(0.085, 7, 3)
          .scale(0.62, 0.115, 1.15)
          .translate(side * 0.082, 0.036, -0.31),
      ]),
    );
    const sleeves = playerProfile(
      [
        [-0.53, 0.054, 0.055],
        [-0.42, 0.062, 0.064],
        [0.14, 0.059, 0.06],
        [0.45, 0.053, 0.054],
        [0.53, 0.051, 0.052],
      ],
      10,
    );
    const arms = playerProfile(
      [
        [-0.54, 0.034, 0.035],
        [-0.43, 0.041, 0.04],
        [0.04, 0.042, 0.041],
        [0.45, 0.03, 0.031],
        [0.54, 0.029, 0.029],
      ],
      10,
    );
    const hands = createRelaxedHandGeometry(5);
    const scarf = joinSpectatorParts([
      new T.TorusGeometry(0.054, 0.0105, 5, 12)
        .rotateX(Math.PI / 2)
        .scale(1.24, 0.9, 1.12)
        .translate(0, 0.894, -0.076),
      new T.BoxGeometry(0.066, 0.19, 0.016, 2, 4, 1)
        .rotateX(-0.16)
        .rotateZ(-0.095)
        .translate(-0.044, 0.785, -0.196),
      new T.BoxGeometry(0.066, 0.15, 0.016, 2, 3, 1)
        .rotateX(-0.13)
        .rotateZ(0.11)
        .translate(0.043, 0.807, -0.195),
    ]);
    const scarfMat = standard("#ffffff", {
      ...surfaceMaps("knit", 2, 2),
      side: T.FrontSide,
    });
    scarfMat.onBeforeCompile = (shader) => {
      shader.vertexShader = "varying float stScarfY;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nstScarfY=position.y;",
      );
      shader.fragmentShader =
        "varying float stScarfY;\n" + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
float stP=fract(stScarfY*19.0);
vec3 stColor=stP<.09?vec3(.55,.33,.065):stP<.51?vec3(.27,.026,.058):vec3(.028,.059,.16);
diffuseColor.rgb=mix(diffuseColor.rgb,stColor,.72);`,
      );
    };
    scarfMat.customProgramCacheKey = () => "stadium-knit-scarf-v2";
    nearCrowd = {
      bodies: instances(torso, bodyCloth, NEAR_CAPACITY),
      heads: instances(headGeometry(false), headMat, NEAR_CAPACITY),
      legs: instances(legs, cloth, NEAR_CAPACITY),
      shoes: instances(shoes, mat, NEAR_CAPACITY),
      faces: instances(
        toSupporter(createHumanFaceGeometry(6)),
        faceMat,
        NEAR_CAPACITY,
      ),
      sleeves: instances(sleeves, cloth, NEAR_CAPACITY * 2),
      skinArms: instances(arms, skinMat, NEAR_CAPACITY * 4),
      hands: instances(hands, skinMat, NEAR_CAPACITY * 2),
      scarves: instances(scarf, scarfMat, NEAR_CAPACITY),
    };
    heroCrowd = {
      heads: instances(headGeometry(true), headMat, HERO_CAPACITY),
      faces: instances(
        toSupporter(createHumanFaceGeometry(16)),
        faceMat,
        HERO_CAPACITY,
      ),
    };
    const hairMat = standard("#ffffff", {
      ...surfaceMaps("hair", 2, 1),
      vertexColors: true,
      side: T.FrontSide,
    });
    nearHairBatches = Array.from({ length: 6 }, (_, style) =>
      instances(
        toSupporter(createHumanHairGeometry(style, 20, 10)),
        hairMat,
        NEAR_CAPACITY,
      ),
    );
    for (const m of [
      ...Object.values(nearCrowd),
      ...Object.values(heroCrowd),
      ...nearHairBatches,
    ]) {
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
    energy = 0,
  ): void {
    if (!nearCrowd || !crowd) return;
    const matrix = spectatorTransform(slot, false, sway);
    const {
      bodies,
      heads,
      legs,
      shoes,
      faces,
      scarves,
      sleeves,
      skinArms,
      hands,
    } = nearCrowd;
    for (const mesh of [bodies, legs, shoes, scarves])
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
    const id = crowd.order[slot]!,
      look = supporterAppearance(id);
    armDummy.position.set(0, 1.021, -0.086);
    armDummy.rotation.set(
      look.posture * 0.15,
      look.headYaw +
        (nearGestures.has(index) ? Math.sin(time * 0.91 + id) * 0.11 : 0),
      look.posture * 0.22,
    );
    armDummy.scale.set(
      0.94 + (id % 7) * 0.018,
      0.94 + ((id * 3) % 7) * 0.018,
      0.95 + ((id * 5) % 7) * 0.014,
    );
    armDummy.updateMatrix();
    headWorld
      .multiplyMatrices(matrix, armDummy.matrix)
      .multiply(headPivotMatrix);
    if (index < nearHeroCount && heroCrowd) {
      heroCrowd.heads.setMatrixAt(index, headWorld);
      heroCrowd.faces.setMatrixAt(index, headWorld);
      armWorld.copy(headWorld).scale(new T.Vector3(0.00001, 0.00001, 0.00001));
      heads.setMatrixAt(index, armWorld);
      faces.setMatrixAt(index, armWorld);
    } else {
      heads.setMatrixAt(index, headWorld);
      faces.setMatrixAt(index, headWorld);
    }
    const hairSlot = nearHairSlots[index];
    if (hairSlot)
      nearHairBatches[hairSlot.style]!.setMatrixAt(hairSlot.local, headWorld);
    for (const side of [-1, 1]) {
      const at = index * 2 + (side > 0 ? 1 : 0);
      const { shoulder, elbow, wrist } = supporterArmPose(
        id,
        side,
        time,
        nearGestures.has(index),
        energy,
      );
      const cuff = shoulder.clone().lerp(elbow, 0.48);
      between(
        sleeves,
        at,
        shoulder.clone().lerp(elbow, -0.19),
        cuff.clone().lerp(elbow, 0.04),
      );
      between(
        skinArms,
        at * 2,
        cuff.clone().lerp(shoulder, 0.1),
        elbow.clone().lerp(cuff, -0.08),
      );
      between(skinArms, at * 2 + 1, elbow.clone().lerp(wrist, -0.1), wrist);
      armDummy.position.copy(wrist);
      armDummy.quaternion.setFromUnitVectors(
        armUp,
        wrist.clone().sub(elbow).normalize(),
      );
      armDummy.scale.setScalar(1);
      armDummy.updateMatrix();
      hands.setMatrixAt(at, armWorld.multiplyMatrices(matrix, armDummy.matrix));
    }
    if (id % 7 > 1) {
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
      canvas.dataset.heroSpectators = "0";
      canvas.dataset.crowdHairStyles = "0";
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
    nearHairSlots.length = 0;
    nearHairCounts.fill(0);
    nearHeroCount = 0;
    if (crowd.reserved >= 0) writeSpectator(crowd.reserved, false);
    const reserved = pitchside ? -1 : crowd.slots[selectedId]!;
    if (reserved >= 0) writeSpectator(reserved, true);
    crowd.reserved = reserved;
    if (detailed && count > 0) {
      buildNearCrowd();
      const tier = tierFor(seat.ring);
      const color = new T.Color();
      const candidates: { id: number; slot: number; distance: number }[] = [];
      const eye = pitchside
        ? new T.Vector3(walkPose.x, 1.7, walkPose.z)
        : seatEyePoint(seat);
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
      const selected = candidates.slice(
        0,
        Math.min(
          NEAR_CAPACITY,
          quality.nearCrowdLimit,
          pitchside ? 220 : Infinity,
        ),
      );
      nearHeroCount = Math.min(
        selected.length,
        pitchside ? 16 : quality.name === "high" ? HERO_CAPACITY : 24,
      );
      for (const { id, slot, distance } of selected) {
        if (!nearCrowd) break;
        const at = nearSlots.length;
        nearSlots.push(slot);
        const look = supporterAppearance(id);
        nearHairSlots.push({
          style: look.hairStyle,
          local: nearHairCounts[look.hairStyle] ?? 0,
        });
        nearHairCounts[look.hairStyle] =
          (nearHairCounts[look.hairStyle] ?? 0) + 1;
        (
          nearCrowd.bodies.geometry.getAttribute(
            "stGarment",
          ) as T.InstancedBufferAttribute
        ).setX(at, look.garment);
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
        for (let side = 0; side < 2; side++) {
          if (look.garment < 2)
            color.set((side + look.garment) % 2 ? "#92253f" : "#273968");
          nearCrowd.sleeves.setColorAt(at * 2 + side, color);
        }
        farChunk.heads.getColorAt(farIndex, color);
        nearCrowd.heads.setColorAt(at, color);
        if (at < nearHeroCount) heroCrowd?.heads.setColorAt(at, color);
        for (let side = 0; side < 2; side++)
          nearCrowd.hands.setColorAt(at * 2 + side, color);
        for (let part = 0; part < 4; part++)
          nearCrowd.skinArms.setColorAt(at * 4 + part, color);
        const hash = Math.imul(id + 5, 2654435761) >>> 0;
        const hairSlot = nearHairSlots[at]!;
        nearHairBatches[hairSlot.style]!.setColorAt(
          hairSlot.local,
          color.set(hairColors[(hash >>> 13) % hairColors.length]!),
        );
        nearCrowd.scarves.setColorAt(
          at,
          color.set(hash % 2 ? "#e2d5b5" : "#ffffff"),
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
    let occupiedChunks = 0,
      roundedChunks = 0;
    for (const [chunkIndex, chunk] of crowd.chunks.entries()) {
      const occupied = occupiedChunkCount(chunk.ranks, count);
      chunk.bodies.geometry =
        quality.name === "performance" ? crowd.bodyLow : crowd.bodyHigh;
      const groupRing = Math.floor(chunkIndex / (SECTORS / 2)) + 1;
      const groupSection = (chunkIndex % (SECTORS / 2)) * 2;
      const round =
        detailed &&
        groupRing === seat.ring &&
        Math.min(
          sectionDistance(groupSection, seat.section),
          sectionDistance(groupSection + 1, seat.section),
        ) <= (quality.name === "high" ? 5 : 2);
      chunk.heads.geometry = round ? crowd.headHigh : crowd.headLow;
      if (round && occupied) roundedChunks++;
      chunk.bodies.count = chunk.heads.count = occupied;
      chunk.bodies.visible = chunk.heads.visible = occupied > 0;
      chunk.bodies.instanceMatrix.needsUpdate =
        chunk.heads.instanceMatrix.needsUpdate = true;
      if (occupied) occupiedChunks++;
    }
    canvas.dataset.roundedCrowdChunks = String(roundedChunks);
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
    if (nearCrowd)
      nearCrowd.bodies.geometry.getAttribute("stGarment").needsUpdate = true;
    for (const [style, m] of nearHairBatches.entries()) {
      m.count = nearHairCounts[style] ?? 0;
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    if (heroCrowd)
      for (const m of Object.values(heroCrowd)) {
        m.count = nearHeroCount;
        m.visible = nearHeroCount > 0;
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    canvas.dataset.heroSpectators = String(nearHeroCount);
    canvas.dataset.crowdHairStyles = String(
      nearHairCounts.filter((n) => n > 0).length,
    );
    canvas.dataset.spectators = String(count - (reserved < count ? 1 : 0));
    canvas.dataset.nearSpectators = String(nearSlots.length);
    canvas.dataset.gestureSupporters = String(nearGestures.size);
    canvas.dataset.animatedSupporters = "0";
    updateSupporterFlags(count, seat, detailed);
    waveSupporterFlags(0.8);
  }

  let matchEnergy = 0;
  function drawCrowdMotion(time: number, energy: number): void {
    farCrowdTime.value = time;
    farCrowdMotion.value = 0.8 + 0.3 * energy;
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
        (Math.sin(time * 0.93 + slot * 0.63) * 0.036 +
          Math.sin(time * 0.37 + slot) * 0.018) *
          (1 + energy * 0.25),
        time,
        energy,
      );
    }
    for (const m of [
      ...Object.values(nearCrowd),
      ...nearHairBatches,
      ...(heroCrowd ? Object.values(heroCrowd) : []),
    ])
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
          ...surfaceMaps("skin", 1, 1),
          side: T.FrontSide,
        });
        softenHumanSkin(skinMat);
        const headSkin = standard("#ffffff", {
          ...surfaceMaps("skin", 1, 1),
          vertexColors: true,
          side: T.FrontSide,
        });
        softenHumanSkin(headSkin);
        const fabric = standard("#ffffff", {
          ...surfaceMaps("kit", 2, 2),
          side: T.FrontSide,
        });
        const hairMat = standard("#ffffff", {
          ...surfaceMaps("hair", 2, 1),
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
              ...surfaceMaps("kit", 2, 2),
              map: trackTexture(makePlayerKitTexture(group)),
              side: T.FrontSide,
            }),
            group === 2 ? 2 : 10,
          ),
        );
        const head = joinSpectatorParts(
          [
            createHumanHeadGeometry(40, 34),
            new T.CylinderGeometry(0.049, 0.054, 0.13, 14).translate(
              0,
              1.51,
              0,
            ),
            ...[-1, 1].map((side) => createHumanEarGeometry(side, 14, 4)),
          ],
          true,
        );
        const eyes = createHumanFaceGeometry(12);
        const whites = new T.SphereGeometry(0.001, 4, 3).translate(0, 1.64, 0); // buried; features are in the shared face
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
          heads: made(head, headSkin),
          eyes: made(
            eyes,
            standard("#ffffff", {
              vertexColors: true,
              roughness: 0.68,
              side: T.FrontSide,
            }),
          ),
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
  // Compact distant players retain the same animated joint targets but use
  // instanced low-poly body parts instead of drawing seven skinned meshes
  // for every player on the other side of the pitch.
  const compactPlayers =
    daylight && players
      ? (() => {
          const group = new T.Group();
          group.visible = false;
          matchGroup.add(group);
          const make = (
            geometry: T.BufferGeometry,
            material: T.Material,
            count = 22,
          ) => {
            const result = instances(geometry, material, count, group);
            result.frustumCulled = false;
            result.instanceMatrix.setUsage(T.DynamicDrawUsage);
            return result;
          };
          const simple = standard("#ffffff", {
            roughness: 0.88,
            side: T.FrontSide,
          });
          const jerseys = [0, 1, 2].map((team) =>
            make(
              playerProfile(
                [
                  [0.92, 0.13, 0.086],
                  [1.03, 0.145, 0.098],
                  [1.24, 0.165, 0.105],
                  [1.39, 0.197, 0.1],
                  [1.47, 0.075, 0.058],
                ],
                8,
              ),
              standard("#ffffff", {
                map: (players.jerseys[team]!.material as T.MeshStandardMaterial)
                  .map,
                roughness: 0.86,
                side: T.FrontSide,
              }),
              team === 2 ? 2 : 10,
            ),
          );
          const head = make(
            new T.SphereGeometry(1, 9, 7)
              .scale(0.083, 0.124, 0.079)
              .translate(0, 1.65, 0),
            simple,
          );
          const hair = make(
            new T.SphereGeometry(1, 9, 5, 0, TAU, 0, Math.PI * 0.64)
              .scale(0.09, 0.09, 0.087)
              .translate(0, 1.702, -0.008),
            simple,
          );
          const pelvis = make(
            playerProfile(
              [
                [0.82, 0.1, 0.07],
                [0.87, 0.151, 0.1],
                [0.99, 0.15, 0.1],
              ],
              8,
            ),
            simple,
          );
          const shorts = make(
            new T.CylinderGeometry(0.082, 0.072, 1, 7),
            simple,
            44,
          );
          const thighs = make(
            new T.CylinderGeometry(0.067, 0.052, 1, 7),
            simple,
            44,
          );
          const socks = make(
            new T.CylinderGeometry(0.057, 0.037, 1, 7),
            simple,
            44,
          );
          const sleeves = make(
            new T.CylinderGeometry(0.062, 0.057, 1, 7),
            simple,
            44,
          );
          const arms = make(
            new T.CylinderGeometry(0.046, 0.03, 1, 6),
            simple,
            88,
          );
          const boots = make(
            new T.SphereGeometry(1, 7, 5)
              .scale(0.047, 0.044, 0.106)
              .translate(0, -0.034, 0.055),
            simple,
            44,
          );
          const color = new T.Color();
          for (let i = 0; i < 22; i++) {
            const home = i < 11,
              keeper = i % 11 === 0;
            const complexion = skin[(i * 7 + 3) % skin.length]!;
            const short = keeper ? "#a88a37" : home ? "#1e2e60" : "#273848";
            head.setColorAt(i, color.set(complexion));
            hair.setColorAt(
              i,
              color.set(hairColors[(i * 11 + 2) % hairColors.length]!),
            );
            pelvis.setColorAt(i, color.set(short));
            for (let side = 0; side < 2; side++) {
              const at = i * 2 + side;
              shorts.setColorAt(at, color.set(short));
              thighs.setColorAt(at, color.set(complexion));
              socks.setColorAt(
                at,
                color.set(keeper ? "#c4a742" : home ? "#a82042" : "#e4e5df"),
              );
              sleeves.setColorAt(
                at,
                color.set(keeper ? "#d5b64c" : home ? "#273568" : "#e4e5df"),
              );
              arms.setColorAt(at * 2, color.set(complexion));
              arms.setColorAt(at * 2 + 1, color.set(complexion));
              boots.setColorAt(
                at,
                color.set(["#242934", "#e5e8e4", "#af5d37", "#686c65"][i % 4]!),
              );
            }
          }
          const meshes = [
            ...jerseys,
            head,
            hair,
            pelvis,
            shorts,
            thighs,
            socks,
            sleeves,
            arms,
            boots,
          ];
          for (const m of meshes)
            if (m.instanceColor) m.instanceColor.needsUpdate = true;
          return {
            group,
            jerseys,
            head,
            hair,
            pelvis,
            shorts,
            thighs,
            socks,
            sleeves,
            arms,
            boots,
            meshes,
          };
        })()
      : null;
  const compactPlayerVisibility = new Uint8Array(22).fill(2);
  function poseCompactPlayer(
    index: number,
    root: T.Vector3,
    motion: ReturnType<typeof playerMotion>,
    show: boolean,
  ) {
    if (!compactPlayers || (!show && compactPlayerVisibility[index] === 0))
      return;
    compactPlayerVisibility[index] = show ? 1 : 0;
    const p = compactPlayers,
      yaw = new T.Quaternion().setFromAxisAngle(limbUp, motion.facing),
      s = motion.scale;
    const local = (point: T.Vector3) =>
      point.clone().multiplyScalar(s).applyQuaternion(yaw).add(root);
    const bob = Math.abs(Math.sin(motion.phase * 2)) * motion.effort * 0.013,
      lean = motion.effort * 0.12 - motion.kick * 0.085;
    const bodyPose = new T.Quaternion()
      .copy(yaw)
      .multiply(
        new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), lean),
      );
    const origin = root
      .clone()
      .add(new T.Vector3(0, bob * s, 0))
      .add(new T.Vector3(0, 0.9 * s, 0).applyQuaternion(yaw))
      .sub(new T.Vector3(0, 0.9 * s, 0).applyQuaternion(bodyPose));
    const body = (
      m: T.InstancedMesh,
      at: number,
      position = origin,
      rotation = bodyPose,
    ) => {
      dummy.position.copy(position);
      dummy.quaternion.copy(rotation);
      dummy.scale.setScalar(show ? s : 0.00001);
      dummy.updateMatrix();
      m.setMatrixAt(at, dummy.matrix);
    };
    const between = (
      m: T.InstancedMesh,
      at: number,
      a: T.Vector3,
      b: T.Vector3,
    ) => {
      const start = local(a),
        end = local(b),
        delta = end.clone().sub(start);
      dummy.position.copy(start).lerp(end, 0.5);
      dummy.quaternion.setFromUnitVectors(limbUp, delta.clone().normalize());
      dummy.scale.set(
        show ? s : 0.00001,
        show ? delta.length() : 0.00001,
        show ? s : 0.00001,
      );
      dummy.updateMatrix();
      m.setMatrixAt(at, dummy.matrix);
    };
    const keeper = index % 11 === 0,
      team = keeper ? 2 : index < 11 ? 0 : 1;
    body(p.jerseys[team]!, keeper ? (index < 11 ? 0 : 1) : (index % 11) - 1);
    body(p.head, index);
    body(p.hair, index);
    body(p.pelvis, index, root.clone().add(new T.Vector3(0, bob * s, 0)), yaw);
    for (const side of [-1, 1]) {
      const at = index * 2 + (side > 0 ? 1 : 0),
        leg = playerLegPose(side, motion),
        arm = playerArmPose(side, motion, bob, lean);
      const hem = leg.hip.clone().lerp(leg.knee, 0.54),
        sock = leg.knee.clone().lerp(leg.ankle, 0.13);
      between(p.shorts, at, leg.hip, hem);
      between(p.thighs, at, hem, sock);
      between(p.socks, at, sock, leg.ankle);
      body(p.boots, at, local(leg.ankle), yaw);
      const cuff = arm.shoulder.clone().lerp(arm.elbow, 0.63);
      between(p.sleeves, at, arm.shoulder, cuff);
      between(p.arms, at * 2, cuff, arm.elbow);
      between(p.arms, at * 2 + 1, arm.elbow, arm.wrist);
    }
  }

  type PlayerRig = { model: T.Object3D; bones: Map<string, T.Bone> };
  let playerRigs: PlayerRig[] = [];
  let playerTemplate: T.Object3D | undefined;
  let playerAssetState: StadiumPlayerAssetStatus = "procedural";
  let playerAssetSource: string | undefined;
  let playerAssetRequest: AbortController | undefined;
  let playerAssetTriangles = 0;
  let playerUsesDetailLod = false;
  function showPlayerFallback() {
    for (const mesh of playerMeshes) mesh.visible = true;
    if (compactPlayers) compactPlayers.group.visible = false;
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
    playerUsesDetailLod = false;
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
    matchEnergy = stadiumMatchEnergy(frame);
    let detailedCount = 0,
      compactCount = 0;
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
        const rig = playerRigs[i]!;
        const distance = Math.hypot(
          camera.position.x - p.x,
          camera.position.y - 0.9,
          camera.position.z - p.z,
        );
        const detail =
          !playerUsesDetailLod ||
          !compactPlayers ||
          shouldRenderDetailedFootballer(
            distance,
            profile.name,
            rig.model.visible,
          );
        rig.model.visible = detail;
        if (detail) {
          detailedCount++;
          poseFootballModel(rig, p.x, p.z, motion, headTurn);
        } else compactCount++;
        poseCompactPlayer(i, root, motion, !detail);
        dummy.position.copy(root);
        dummy.position.y = 0.042;
        dummy.rotation.set(0, facing, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        players.shadows.setMatrixAt(i, dummy.matrix);
        const tilt = new T.Quaternion().setFromAxisAngle(
          new T.Vector3(1, 0, 0),
          lean,
        );
        dummy.quaternion.copy(yaw).multiply(tilt);
        dummy.position.copy(
          new T.Vector3(0, 0.9 + bob, 0)
            .sub(FOOTBALL_RIG_BIND.Torso!.clone().applyQuaternion(tilt))
            .multiplyScalar(scale)
            .applyQuaternion(yaw)
            .add(root),
        );
        dummy.scale.setScalar(detail ? scale : 0.00001);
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
    if (compactPlayers) {
      compactPlayers.group.visible = compactCount > 0;
      for (const item of compactPlayers.meshes)
        item.instanceMatrix.needsUpdate = true;
    }
    canvas.dataset.visibleRiggedPlayers = String(detailedCount);
    canvas.dataset.compactPlayers = String(compactCount);
    canvas.dataset.playerLod =
      playerRigs.length === 22
        ? playerUsesDetailLod
          ? "distance-hysteresis"
          : "custom-rig"
        : "procedural";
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

  // Original pitch-level television equipment. Each material is batched
  // across all four stations; only the fluid camera heads move.
  const broadcastGroup = new T.Group();
  broadcastGroup.name = "Pitchside broadcast production";
  broadcastGroup.visible = false;
  scene.add(broadcastGroup);
  const broadcastRig = daylight
    ? (() => {
        type Part = T.BufferGeometry;
        const baseDark: Part[] = [],
          baseMetal: Part[] = [],
          baseRubber: Part[] = [];
        const housing: Part[] = [],
          hardware: Part[] = [],
          optical: Part[] = [];
        const controls: Part[] = [],
          display: Part[] = [],
          tally: Part[] = [];
        const box = (
          w: number,
          h: number,
          d: number,
          x: number,
          y: number,
          z: number,
        ) => new T.BoxGeometry(w, h, d).translate(x, y, z);
        const rod = (
          from: number[],
          to: number[],
          radius: number,
          other = radius,
          segments = 10,
        ) => {
          const a = new T.Vector3(...from),
            b = new T.Vector3(...to),
            delta = b.clone().sub(a);
          return new T.CylinderGeometry(other, radius, delta.length(), segments)
            .applyQuaternion(
              new T.Quaternion().setFromUnitVectors(
                new T.Vector3(0, 1, 0),
                delta.normalize(),
              ),
            )
            .translate(...a.lerp(b, 0.5).toArray());
        };
        const ring = (
          radius: number,
          tube: number,
          x: number,
          y: number,
          z: number,
        ) => new T.TorusGeometry(radius, tube, 8, 24).translate(x, y, z);
        const axial = (radius: number, length: number, z: number, y = 0.035) =>
          new T.CylinderGeometry(radius, radius, length, 24)
            .rotateX(Math.PI / 2)
            .translate(0, y, z);
        // Three telescoping legs, spreaders, rubber feet and circular fluid head.
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI * 2) / 3 + Math.PI / 6;
          const x = Math.cos(a) * 0.54,
            z = Math.sin(a) * 0.54;
          baseDark.push(
            rod([0, 1.27, 0], [x * 0.58, 0.61, z * 0.58], 0.043, 0.035),
            rod([x * 0.22, 0.95, z * 0.22], [x * 0.91, 0.12, z * 0.91], 0.028),
            rod([0, 0.39, 0], [x * 0.83, 0.24, z * 0.83], 0.015),
          );
          baseMetal.push(
            rod([x * 0.58, 0.65, z * 0.58], [x, 0.065, z], 0.022, 0.018),
            new T.CylinderGeometry(0.045, 0.044, 0.065, 10).translate(
              x * 0.61,
              0.59,
              z * 0.61,
            ),
          );
          baseRubber.push(
            new T.CylinderGeometry(0.052, 0.066, 0.045, 12).translate(
              x,
              0.035,
              z,
            ),
          );
        }
        baseDark.push(
          new T.CylinderGeometry(0.16, 0.12, 0.11, 20).translate(0, 1.3, 0),
          new T.CylinderGeometry(0.1, 0.13, 0.08, 20).translate(0, 1.4, 0),
          rod([0, 0.37, 0], [0, 1.25, 0], 0.028),
        );
        baseMetal.push(
          new T.CylinderGeometry(0.112, 0.112, 0.03, 24).translate(0, 1.44, 0),
        );
        // Latching road case at the tripod's side, cable tucked behind station.
        baseDark.push(box(0.52, 0.29, 0.34, 0.79, 0.155, -0.12));
        baseRubber.push(box(0.54, 0.035, 0.36, 0.79, 0.31, -0.12));
        for (const x of [0.56, 1.02]) {
          baseMetal.push(
            box(0.037, 0.29, 0.35, x, 0.16, -0.12),
            box(0.065, 0.08, 0.015, x, 0.27, 0.06),
          );
          baseRubber.push(
            box(0.085, 0.035, 0.085, x, 0.017, -0.23),
            box(0.085, 0.035, 0.085, x, 0.017, 0),
          );
        }
        baseMetal.push(box(0.19, 0.025, 0.016, 0.79, 0.23, 0.065));
        const cable = new T.CatmullRomCurve3([
          new T.Vector3(0, 1.34, 0),
          new T.Vector3(0.08, 0.8, -0.11),
          new T.Vector3(0.08, 0.045, -0.15),
          new T.Vector3(0.35, 0.025, -0.18),
          new T.Vector3(0.67, 0.026, -0.31),
          new T.Vector3(0.79, 0.11, -0.29),
        ]);
        baseRubber.push(new T.TubeGeometry(cable, 32, 0.012, 6, false));
        for (let i = 0; i < 3; i++)
          baseRubber.push(
            new T.TorusGeometry(0.13 + i * 0.012, 0.009, 6, 24)
              .rotateX(Math.PI / 2)
              .translate(0.41, 0.025 + i * 0.012, -0.36),
          );
        // Camera body, oversized box zoom, hood, lens rings, viewfinder,
        // tally lamps and two pan/focus controls aligned to hand IK targets.
        housing.push(
          box(0.27, 0.245, 0.46, 0, 0.03, -0.07),
          box(0.32, 0.255, 0.28, 0, 0.035, 0.24),
          box(0.3, 0.05, 0.33, 0, -0.12, -0.04),
          box(0.19, 0.048, 0.26, 0, 0.2, -0.07),
          box(0.045, 0.07, 0.05, -0.075, 0.16, -0.16),
          box(0.045, 0.07, 0.05, -0.075, 0.16, 0.03),
          box(0.23, 0.16, 0.045, 0, 0.2, -0.23),
        );
        hardware.push(
          box(0.22, 0.045, 0.28, 0, -0.147, 0),
          axial(0.104, 0.16, 0.43),
          axial(0.117, 0.035, 0.37),
          ring(0.106, 0.008, 0, 0.035, 0.52),
          box(0.008, 0.12, 0.2, 0.143, 0.055, -0.06),
          box(0.008, 0.12, 0.2, -0.143, 0.055, -0.06),
        );
        // Four-sided lens shade leaves the actual glass aperture visible.
        for (const sign of [-1, 1])
          housing.push(
            box(0.28, 0.025, 0.115, 0, 0.035 + sign * 0.123, 0.54),
            box(0.025, 0.245, 0.115, sign * 0.128, 0.035, 0.54),
          );
        optical.push(
          axial(0.091, 0.007, 0.519),
          new T.SphereGeometry(0.091, 20, 12)
            .scale(1, 1, 0.15)
            .translate(0, 0.035, 0.524),
        );
        for (const sign of [-1, 1]) {
          for (let i = 0; i < 8; i++)
            controls.push(
              box(0.008, 0.007, 0.1, sign * 0.141, 0.084 - i * 0.014, -0.08),
            );
          hardware.push(
            rod(
              [sign * 0.1, -0.085, -0.13],
              [sign * BROADCAST_GRIP.x, BROADCAST_GRIP.y, BROADCAST_GRIP.z],
              0.014,
            ),
          );
          controls.push(
            rod(
              [
                sign * BROADCAST_GRIP.x,
                BROADCAST_GRIP.y,
                BROADCAST_GRIP.z - 0.052,
              ],
              [
                sign * BROADCAST_GRIP.x,
                BROADCAST_GRIP.y,
                BROADCAST_GRIP.z + 0.052,
              ],
              0.025,
            ),
          );
        }
        controls.push(box(0.12, 0.07, 0.022, 0, 0.07, -0.31));
        for (let i = 0; i < 3; i++)
          hardware.push(
            new T.SphereGeometry(0.012, 8, 6).translate(
              -0.055 + i * 0.055,
              0.07,
              -0.329,
            ),
          );
        display.push(
          new T.PlaneGeometry(0.195, 0.125)
            .rotateY(Math.PI)
            .translate(0, 0.2, -0.254),
        );
        tally.push(
          box(0.058, 0.025, 0.015, 0, 0.188, 0.383),
          box(0.045, 0.022, 0.015, 0, 0.29, -0.232),
        );
        const monitorCanvas = document.createElement("canvas");
        monitorCanvas.width = 192;
        monitorCanvas.height = 120;
        const ctx = monitorCanvas.getContext("2d")!;
        ctx.fillStyle = "#10282b";
        ctx.fillRect(0, 0, 192, 120);
        ctx.strokeStyle = "#8ba7a1";
        ctx.lineWidth = 1;
        ctx.strokeRect(16, 16, 160, 88);
        ctx.beginPath();
        ctx.moveTo(96, 16);
        ctx.lineTo(96, 104);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(96, 60, 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeRect(16, 37, 27, 46);
        ctx.strokeRect(149, 37, 27, 46);
        ctx.fillStyle = "#d3e5dd";
        ctx.font = "10px monospace";
        ctx.fillText("VIEWFINDER", 8, 11);
        ctx.fillStyle = "#8fd1a8";
        ctx.fillRect(165, 6, 19, 4);
        const screenTexture = trackTexture(new T.CanvasTexture(monitorCanvas));
        screenTexture.colorSpace = T.SRGBColorSpace;
        const film = standard("#343b41", { roughness: 0.69, metalness: 0.18 });
        const metal = standard("#777e82", { roughness: 0.4, metalness: 0.73 });
        const rubber = standard("#131719", { roughness: 0.88 });
        const batches: { mesh: T.InstancedMesh; moving: boolean }[] = [];
        const batch = (parts: Part[], material: T.Material, moving = false) => {
          const m = instances(
            joinSpectatorParts(parts),
            material,
            BROADCAST_STATIONS.length,
            broadcastGroup,
          );
          m.frustumCulled = false;
          if (moving) m.instanceMatrix.setUsage(T.DynamicDrawUsage);
          batches.push({ mesh: m, moving });
          return m;
        };
        batch(baseDark, film);
        batch(baseMetal, metal);
        batch(baseRubber, rubber);
        // Localized, soft ground contact instead of four additional shadow lights.
        const contactParts = Array.from({ length: 3 }, (_, i) => {
          const a = (i * Math.PI * 2) / 3 + Math.PI / 6;
          return new T.PlaneGeometry(0.27, 0.27)
            .rotateX(-Math.PI / 2)
            .translate(Math.cos(a) * 0.54, 0.024, Math.sin(a) * 0.54);
        });
        contactParts.push(
          new T.PlaneGeometry(0.73, 0.53)
            .rotateX(-Math.PI / 2)
            .translate(0.79, 0.024, -0.12),
        );
        batch(
          contactParts,
          basic("#161d19", {
            map: trackTexture(createContactShadow()),
            transparent: true,
            opacity: 0.46,
            depthWrite: false,
          }),
        );
        batch(housing, film, true);
        batch(hardware, metal, true);
        batch(controls, rubber, true);
        batch(
          optical,
          standard("#243f49", { roughness: 0.14, metalness: 0.55 }),
          true,
        );
        batch(
          display,
          basic("#ffffff", { map: screenTexture, side: T.FrontSide }),
          true,
        );
        const tallyMesh = batch(tally, basic("#ffffff"), true);
        const basePose = new T.Object3D();
        for (const [i, station] of BROADCAST_STATIONS.entries()) {
          basePose.position.set(station.x, 0, station.z);
          basePose.rotation.set(0, station.yaw, 0);
          basePose.updateMatrix();
          for (const b of batches)
            if (!b.moving) b.mesh.setMatrixAt(i, basePose.matrix);
        }
        for (const b of batches) if (!b.moving) finishInstances(b.mesh);
        const triangles = batches.reduce(
          (sum, b) =>
            sum +
            ((b.mesh.geometry.index?.count ??
              b.mesh.geometry.getAttribute("position").count) /
              3) *
              b.mesh.count,
          0,
        );
        canvas.dataset.broadcastBatches = String(batches.length);
        return { batches, tallyMesh, triangles };
      })()
    : null;
  const broadcastDummy = new T.Object3D();
  let lastTally = -1;
  function drawBroadcast(time: number, motion: boolean) {
    if (!broadcastRig) return;
    const enabled = broadcastGroup.visible;
    canvas.dataset.broadcastCameras = String(
      enabled ? BROADCAST_STATIONS.length : 0,
    );
    canvas.dataset.broadcastTriangles = String(
      enabled ? broadcastRig.triangles : 0,
    );
    canvas.dataset.broadcastMotion = String(enabled && motion);
    if (!enabled) {
      canvas.dataset.broadcastTally = "none";
      return;
    }
    const { ball } = sampleMatchFrame(time);
    const tally = broadcastTally(ball);
    for (const [i, station] of BROADCAST_STATIONS.entries()) {
      const tracking = broadcastTracking(station, ball);
      broadcastDummy.position.set(station.x, BROADCAST_PIVOT, station.z);
      broadcastDummy.rotation.set(
        tracking.tilt,
        station.yaw + tracking.pan,
        0,
        "YXZ",
      );
      broadcastDummy.updateMatrix();
      for (const b of broadcastRig.batches)
        if (b.moving) b.mesh.setMatrixAt(i, broadcastDummy.matrix);
      if (tally !== lastTally)
        broadcastRig.tallyMesh.setColorAt(
          i,
          new T.Color(i === tally ? "#ff3535" : "#44191b"),
        );
      if (i === 0) canvas.dataset.broadcastPan = tracking.pan.toFixed(4);
    }
    for (const b of broadcastRig.batches)
      if (b.moving) b.mesh.instanceMatrix.needsUpdate = true;
    if (tally !== lastTally && broadcastRig.tallyMesh.instanceColor)
      broadcastRig.tallyMesh.instanceColor.needsUpdate = true;
    lastTally = tally;
    canvas.dataset.broadcastTally = String(tally + 1);
  }

  // Original long-lens still cameras and field equipment, instanced by material.
  const photographerGroup = new T.Group();
  photographerGroup.name = "Pitchside sports photographers";
  photographerGroup.visible = false;
  scene.add(photographerGroup);
  const photographerRig = daylight
    ? (() => {
        type Part = T.BufferGeometry;
        const body: Part[] = [],
          barrel: Part[] = [],
          rubber: Part[] = [],
          glass: Part[] = [],
          metal: Part[] = [],
          screen: Part[] = [],
          indicator: Part[] = [];
        const propDark: Part[] = [],
          propFabric: Part[] = [],
          propMetal: Part[] = [],
          stoolParts: Part[] = [],
          seatParts: Part[] = [],
          padParts: Part[] = [];
        const box = (
          w: number,
          h: number,
          d: number,
          x: number,
          y: number,
          z: number,
        ) => new T.BoxGeometry(w, h, d).translate(x, y, z);
        const axial = (r1: number, r2: number, length: number, z: number) =>
          new T.CylinderGeometry(r1, r2, length, 24)
            .rotateX(Math.PI / 2)
            .translate(0, 0, z);
        const rod = (
          from: [number, number, number],
          to: [number, number, number],
          radius: number,
        ) => {
          const a = new T.Vector3(...from),
            b = new T.Vector3(...to),
            delta = b.clone().sub(a);
          return new T.CylinderGeometry(radius, radius, delta.length(), 10)
            .applyQuaternion(
              new T.Quaternion().setFromUnitVectors(
                new T.Vector3(0, 1, 0),
                delta.normalize(),
              ),
            )
            .translate(...a.lerp(b, 0.5).toArray());
        };
        body.push(
          box(0.149, 0.102, 0.078, 0.012, 0, -0.022),
          box(0.047, 0.092, 0.094, 0.079, -0.005, 0.002),
          box(0.055, 0.035, 0.047, -0.004, 0.061, -0.023),
          axial(0.057, 0.057, 0.032, 0.028),
        );
        // Off-white super-telephoto barrel with independently modeled focus rings,
        // lens collar, black hood lip, front glass and metal mounting plate.
        barrel.push(
          axial(0.062, 0.056, 0.108, 0.102),
          axial(0.071, 0.061, 0.12, 0.216),
          axial(0.079, 0.072, 0.075, 0.314),
        );
        rubber.push(
          axial(0.069, 0.069, 0.039, 0.155),
          axial(0.073, 0.073, 0.031, 0.268),
          new T.CylinderGeometry(0.086, 0.08, 0.077, 32, 1, true)
            .rotateX(Math.PI / 2)
            .translate(0, 0, 0.376),
          new T.TorusGeometry(0.081, 0.005, 8, 32).translate(0, 0, 0.415),
          box(0.044, 0.08, 0.012, 0.079, -0.006, -0.049),
          box(0.031, 0.021, 0.012, 0, 0.057, -0.053),
        );
        for (let i = 0; i < 24; i++) {
          const a = (i * Math.PI * 2) / 24;
          rubber.push(
            box(0.008, 0.007, 0.031, 0, 0, 0)
              .rotateZ(a)
              .translate(Math.sin(-a) * 0.067, Math.cos(a) * 0.067, 0.155),
          );
        }
        metal.push(
          axial(0.058, 0.058, 0.012, 0.061),
          new T.CylinderGeometry(0.018, 0.018, 0.008, 16).translate(
            -0.047,
            0.055,
            -0.018,
          ),
          new T.CylinderGeometry(0.009, 0.009, 0.006, 12).translate(
            0.077,
            0.05,
            0.025,
          ),
          box(0.048, 0.028, 0.085, 0, -0.082, 0.184),
        );
        glass.push(
          new T.SphereGeometry(0.071, 20, 12)
            .scale(1, 1, 0.1)
            .translate(0, 0, 0.357),
        );
        screen.push(box(0.074, 0.048, 0.004, 0.004, -0.008, -0.063));
        indicator.push(box(0.01, 0.007, 0.005, 0.058, 0.029, -0.064));
        // Small padded bag with zipper, handle, buckles and a side lens pouch.
        propFabric.push(
          new T.SphereGeometry(1, 18, 12)
            .scale(0.225, 0.18, 0.151)
            .translate(0.68, 0.19, -0.14),
          box(0.36, 0.17, 0.255, 0.68, 0.13, -0.14),
          new T.CylinderGeometry(0.075, 0.077, 0.21, 14).translate(
            0.86,
            0.12,
            -0.14,
          ),
        );
        propDark.push(
          box(0.395, 0.04, 0.28, 0.68, 0.038, -0.14),
          box(0.34, 0.018, 0.014, 0.68, 0.23, 0.004),
          rod([0.59, 0.33, -0.14], [0.6, 0.38, -0.14], 0.014),
          rod([0.6, 0.38, -0.14], [0.76, 0.38, -0.14], 0.014),
          rod([0.76, 0.38, -0.14], [0.77, 0.33, -0.14], 0.014),
        );
        for (const x of [0.55, 0.8]) {
          propDark.push(box(0.035, 0.2, 0.014, x, 0.16, 0.005));
          propMetal.push(box(0.045, 0.028, 0.017, x, 0.15, 0.015));
        }
        // Low folding stools for seated photographers; rubber mats for kneeling.
        for (const x of [-0.14, 0.14]) {
          stoolParts.push(
            rod([x, 0.027, -0.16], [x, 0.428, 0.14], 0.013),
            rod([x, 0.027, 0.16], [x, 0.428, -0.14], 0.013),
          );
        }
        stoolParts.push(rod([-0.15, 0.23, 0], [0.15, 0.23, 0], 0.013));
        seatParts.push(box(0.34, 0.032, 0.3, 0, 0.442, 0));
        padParts.push(box(0.75, 0.026, 0.75, 0, 0.015, 0.015));
        const count = PHOTOGRAPHER_STATIONS.length;
        const seated = PHOTOGRAPHER_STATIONS.map((s, i) =>
          s.seated ? i : -1,
        ).filter((i) => i >= 0);
        const kneeling = PHOTOGRAPHER_STATIONS.map((s, i) =>
          !s.seated ? i : -1,
        ).filter((i) => i >= 0);
        const batches: {
          mesh: T.InstancedMesh;
          ids: number[];
          moving: boolean;
        }[] = [];
        const ids = PHOTOGRAPHER_STATIONS.map((_, i) => i);
        const cloth = standard("#343c3e", {
          roughness: 0.93,
          ...surfaceMaps("kit", 2, 2),
        });
        const black = standard("#24292c", { roughness: 0.69, metalness: 0.17 });
        const grip = standard("#15191b", { roughness: 0.91 });
        const alloy = standard("#b0b7ba", { roughness: 0.44, metalness: 0.64 });
        const lensMat = standard("#d6d5ca", {
          roughness: 0.46,
          metalness: 0.22,
        });
        const batch = (
          parts: Part[],
          material: T.Material,
          moving = false,
          selected = ids,
        ) => {
          const m = instances(
            joinSpectatorParts(parts),
            material,
            selected.length,
            photographerGroup,
          );
          m.frustumCulled = false;
          if (moving) m.instanceMatrix.setUsage(T.DynamicDrawUsage);
          batches.push({ mesh: m, ids: selected, moving });
          return m;
        };
        batch(body, black, true);
        batch(barrel, lensMat, true);
        batch(rubber, grip, true);
        batch(
          glass,
          standard("#263b4d", { roughness: 0.13, metalness: 0.5 }),
          true,
        );
        batch(metal, alloy, true);
        const viewCanvas = document.createElement("canvas");
        viewCanvas.width = 96;
        viewCanvas.height = 64;
        const ctx = viewCanvas.getContext("2d")!;
        ctx.fillStyle = "#142c29";
        ctx.fillRect(0, 0, 96, 64);
        ctx.strokeStyle = "#98a8a4";
        ctx.lineWidth = 1;
        ctx.strokeRect(10, 10, 76, 44);
        ctx.strokeRect(40, 26, 16, 12);
        ctx.fillStyle = "#dce6d9";
        ctx.font = "8px monospace";
        ctx.fillText("AF", 5, 8);
        const tex = trackTexture(new T.CanvasTexture(viewCanvas));
        tex.colorSpace = T.SRGBColorSpace;
        batch(screen, basic("#ffffff", { map: tex }), true);
        const led = batch(indicator, basic("#ffffff"), true);
        batch(propDark, grip);
        batch(propFabric, cloth);
        batch(propMetal, alloy);
        batch(stoolParts, alloy, false, seated);
        batch(seatParts, cloth, false, seated);
        batch(padParts, grip, false, kneeling);
        const feetShadow = [
          new T.PlaneGeometry(0.58, 0.43)
            .rotateX(-Math.PI / 2)
            .translate(0.68, 0.024, -0.14),
          new T.PlaneGeometry(0.58, 0.53)
            .rotateX(-Math.PI / 2)
            .translate(0, 0.024, 0),
        ];
        batch(
          feetShadow,
          basic("#18211d", {
            map: trackTexture(createContactShadow()),
            transparent: true,
            opacity: 0.36,
            depthWrite: false,
          }),
        );
        const dummy = new T.Object3D();
        for (const b of batches)
          if (!b.moving) {
            for (const [slot, id] of b.ids.entries()) {
              const station = PHOTOGRAPHER_STATIONS[id]!;
              dummy.position.set(station.x, 0, station.z);
              dummy.rotation.set(0, station.yaw, 0);
              dummy.updateMatrix();
              b.mesh.setMatrixAt(slot, dummy.matrix);
            }
            finishInstances(b.mesh);
          }
        // Three telescoping monopods support seated photographers' lenses. Their
        // tips remain planted while the top follows the tracked lens collar.
        const monopod = instances(
          new T.CylinderGeometry(0.012, 0.015, 1, 12),
          black,
          seated.length,
          photographerGroup,
        );
        const monopodLower = instances(
          new T.CylinderGeometry(0.01, 0.01, 1, 10),
          alloy,
          seated.length,
          photographerGroup,
        );
        const monopodFoot = instances(
          new T.CylinderGeometry(0.027, 0.037, 0.04, 12),
          grip,
          seated.length,
          photographerGroup,
        );
        for (const m of [monopod, monopodLower, monopodFoot]) {
          m.frustumCulled = false;
          m.instanceMatrix.setUsage(T.DynamicDrawUsage);
        }
        const all = [
          ...batches.map((b) => b.mesh),
          monopod,
          monopodLower,
          monopodFoot,
        ];
        const triangles = all.reduce(
          (sum, m) =>
            sum +
            ((m.geometry.index?.count ??
              m.geometry.getAttribute("position").count) /
              3) *
              m.count,
          0,
        );
        canvas.dataset.photographerBatches = String(all.length);
        return {
          batches,
          led,
          monopod,
          monopodLower,
          monopodFoot,
          seated,
          triangles,
          count,
        };
      })()
    : null;
  const photoDummy = new T.Object3D(),
    photoUp = new T.Vector3(0, 1, 0);
  function drawPhotographers(time: number, motion: boolean) {
    if (!photographerRig) return;
    const r = photographerRig,
      enabled = photographerGroup.visible;
    canvas.dataset.photoCameras = String(enabled ? r.count : 0);
    canvas.dataset.photoMonopods = String(enabled ? r.seated.length : 0);
    canvas.dataset.photographerTriangles = String(enabled ? r.triangles : 0);
    canvas.dataset.photographerMotion = String(enabled && motion);
    if (!enabled) {
      canvas.dataset.photographerShutters = "0";
      canvas.dataset.photographerRaised = "0";
      return;
    }
    const frame = sampleMatchFrame(time),
      energy = stadiumMatchEnergy(frame);
    let shots = 0,
      raised = 0;
    function segment(
      mesh: T.InstancedMesh,
      slot: number,
      a: T.Vector3,
      b: T.Vector3,
    ) {
      const axis = b.clone().sub(a);
      photoDummy.position.copy(a).lerp(b, 0.5);
      photoDummy.quaternion.setFromUnitVectors(
        photoUp,
        axis.clone().normalize(),
      );
      photoDummy.scale.set(1, axis.length(), 1);
      photoDummy.updateMatrix();
      mesh.setMatrixAt(slot, photoDummy.matrix);
    }
    for (const [i, station] of PHOTOGRAPHER_STATIONS.entries()) {
      const pose = photographerPose(
        station,
        i,
        time,
        frame.ball,
        energy,
        staffGoalAge,
        motion,
      );
      const root = new T.Vector3(station.x, 0, station.z);
      const camera = pose.cameraLocal
        .clone()
        .applyQuaternion(pose.facing)
        .add(root);
      const rotation = pose.facing.clone().multiply(pose.cameraLocalRotation);
      photoDummy.position.copy(camera);
      photoDummy.quaternion.copy(rotation);
      photoDummy.scale.setScalar(1);
      photoDummy.updateMatrix();
      for (const b of r.batches)
        if (b.moving) b.mesh.setMatrixAt(i, photoDummy.matrix);
      if (pose.shot) shots++;
      if (pose.raised > 0.87) raised++;
      r.led.setColorAt(i, new T.Color(pose.shot ? "#efae55" : "#29332e"));
      if (station.seated) {
        const slot = r.seated.indexOf(i);
        const top = new T.Vector3(0, -0.097, 0.184)
          .applyQuaternion(rotation)
          .add(camera);
        const foot = new T.Vector3(
          station.x,
          0.042,
          station.z + Math.cos(station.yaw) * 0.44,
        );
        const joint = foot.clone().lerp(top, 0.39);
        segment(r.monopodLower, slot, foot, joint);
        segment(r.monopod, slot, joint, top);
        photoDummy.position.copy(foot);
        photoDummy.quaternion.identity();
        photoDummy.scale.setScalar(1);
        photoDummy.updateMatrix();
        r.monopodFoot.setMatrixAt(slot, photoDummy.matrix);
      }
      if (i === 0) canvas.dataset.photographerPan = pose.pan.toFixed(4);
    }
    for (const b of r.batches)
      if (b.moving) b.mesh.instanceMatrix.needsUpdate = true;
    for (const m of [r.monopod, r.monopodLower, r.monopodFoot])
      m.instanceMatrix.needsUpdate = true;
    if (r.led.instanceColor) r.led.instanceColor.needsUpdate = true;
    canvas.dataset.photographerShutters = String(shots);
    canvas.dataset.photographerRaised = String(raised);
  }

  // Small shared articulated technical-area character pool. Each actor writes
  // one matrix per anatomical part, with no individual skeleton draw calls.
  const technicalActors = [
    ...technicalStaffActors(),
    ...broadcastActors(),
    ...photographerActors(),
  ];
  const staffGroup = new T.Group();
  staffGroup.name = "Animated illustrative technical staff";
  staffGroup.visible = false;
  scene.add(staffGroup);
  const staffRig = daylight
    ? (() => {
        const count = technicalActors.length;
        const cloth = standard("#ffffff", {
          ...surfaceMaps("kit", 2, 2),
          roughnessMap: null,
          roughness: 0.91,
          side: T.FrontSide,
        });
        const skin = standard("#ffffff", {
          ...surfaceMaps("skin", 1, 1),
          roughnessMap: null,
          roughness: 0.66,
          vertexColors: true,
          side: T.FrontSide,
        });
        const handSkin = standard("#ffffff", {
          ...surfaceMaps("skin", 1, 1),
          roughnessMap: null,
          roughness: 0.72,
        });
        softenHumanSkin(skin);
        softenHumanSkin(handSkin);
        const face = standard("#ffffff", {
          vertexColors: true,
          roughness: 0.72,
          side: T.DoubleSide,
        });
        const hairMat = standard("#ffffff", {
          ...surfaceMaps("hair", 2, 1),
          vertexColors: true,
          roughness: 0.72,
          side: T.DoubleSide,
        });
        const shoeMat = standard("#ffffff", {
          ...surfaceMaps("leather", 1, 1),
          vertexColors: true,
          roughness: 0.79,
          metalness: 0,
        });
        const make = (g: T.BufferGeometry, m: T.Material, c = count) => {
          const result = instances(g, m, c, staffGroup);
          result.frustumCulled = false;
          result.instanceMatrix.setUsage(T.DynamicDrawUsage);
          return result;
        };
        const torso = make(
          sculptClothing(
            playerProfile(
              [
                [-0.055, 0.12, 0.087],
                [-0.01, 0.15, 0.1],
                [0.08, 0.155, 0.105],
                [0.22, 0.142, 0.103],
                [0.36, 0.177, 0.11],
                [0.438, 0.19, 0.094],
                [0.485, 0.14, 0.079],
                [0.52, 0.063, 0.06],
                [0.521, 0.059, 0.057],
              ],
              22,
            ),
            0.035,
          ),
          cloth,
        );
        const headGeo = joinSpectatorParts(
          [
            createHumanHeadGeometry(40, 34),
            ...[-1, 1].map((side) => createHumanEarGeometry(side, 18, 5)),
          ],
          true,
        ).translate(0, -1.522, 0);
        const heads = make(headGeo, skin);
        const faces = make(
          createHumanFaceGeometry(18).translate(0, -1.522, 0),
          face,
        );
        const hairCounts = Array<number>(6).fill(0);
        const hairSlots = technicalActors.map(
          (actor) => hairCounts[actor.style]!++,
        );
        const hair = Array.from({ length: 6 }, (_, style) =>
          make(
            createHumanHairGeometry(style, 36, 19).translate(0, -1.522, 0),
            hairMat,
            hairCounts[style]!,
          ),
        );
        const neck = make(
          new T.CylinderGeometry(0.047, 0.055, 0.105, 12),
          handSkin,
        );
        const pelvis = make(
          playerProfile(
            [
              [-0.105, 0.101, 0.078],
              [-0.075, 0.146, 0.095],
              [0.005, 0.156, 0.102],
              [0.065, 0.127, 0.09],
            ],
            18,
          ),
          cloth,
        );
        const upper = make(
          playerProfile(
            [
              [-0.58, 0.054, 0.055],
              [-0.4, 0.058, 0.059],
              [0.15, 0.051, 0.052],
              [0.58, 0.043, 0.046],
            ],
            12,
          ),
          cloth,
          count * 2,
        );
        const lower = make(
          playerProfile(
            [
              [-0.58, 0.041, 0.043],
              [-0.34, 0.048, 0.049],
              [0.1, 0.044, 0.044],
              [0.58, 0.035, 0.036],
            ],
            12,
          ),
          cloth,
          count * 2,
        );
        const elbow = make(
          new T.SphereGeometry(0.046, 10, 7),
          cloth,
          count * 2,
        );
        const hands = make(createRelaxedHandGeometry(7), handSkin, count * 2);
        const thigh = make(
          sculptClothing(
            playerProfile(
              [
                [-0.57, 0.083, 0.086],
                [-0.4, 0.087, 0.088],
                [0.15, 0.073, 0.077],
                [0.57, 0.062, 0.062],
              ],
              16,
            ),
            0.055,
            4,
          ),
          cloth,
          count * 2,
        );
        const shin = make(
          sculptClothing(
            playerProfile(
              [
                [-0.57, 0.051, 0.052],
                [-0.4, 0.063, 0.065],
                [0.15, 0.055, 0.056],
                [0.57, 0.039, 0.041],
              ],
              16,
            ),
            0.055,
            4,
          ),
          cloth,
          count * 2,
        );
        const knees = make(
          new T.SphereGeometry(0.067, 12, 8),
          cloth,
          count * 2,
        );
        const shoes = make(createHumanShoeGeometry(), shoeMat, count * 2);
        // Front collar and zipper-like detail on coaches' jackets; substitutes
        // wear contrasting original warm-up bibs over long sleeves.
        const trim = make(
          joinSpectatorParts([
            new T.BoxGeometry(0.009, 0.34, 0.011).translate(0, 0.23, 0.104),
            new T.BoxGeometry(0.056, 0.018, 0.011)
              .rotateZ(0.45)
              .translate(-0.036, 0.43, 0.095),
            new T.BoxGeometry(0.056, 0.018, 0.011)
              .rotateZ(-0.45)
              .translate(0.036, 0.43, 0.095),
          ]),
          standard("#ffffff", { roughness: 0.85 }),
        );
        const tablets = make(
          new T.BoxGeometry(0.215, 0.014, 0.147),
          standard("#202731", { roughness: 0.62 }),
          2,
        );
        const tabletScreens = make(
          new T.BoxGeometry(0.19, 0.004, 0.122),
          standard("#4a6469", { roughness: 0.45 }),
          2,
        );
        const headset = make(
          joinSpectatorParts([
            new T.TorusGeometry(0.098, 0.009, 8, 24, Math.PI).translate(
              0,
              0.117,
              -0.005,
            ),
            ...[-1, 1].map((side) =>
              new T.SphereGeometry(1, 12, 8)
                .scale(0.025, 0.038, 0.031)
                .translate(side * 0.097, 0.118, 0),
            ),
            new T.CylinderGeometry(0.006, 0.006, 0.105, 8)
              .rotateX(Math.PI / 2)
              .rotateY(-0.45)
              .translate(-0.075, 0.083, 0.046),
            new T.SphereGeometry(0.013, 10, 7)
              .scale(1, 0.67, 0.85)
              .translate(-0.045, 0.083, 0.093),
          ]),
          standard("#202629", { roughness: 0.72, metalness: 0.12 }),
          BROADCAST_STATIONS.length,
        );
        const bibCanvas = document.createElement("canvas");
        bibCanvas.width = 192;
        bibCanvas.height = 64;
        const bibCtx = bibCanvas.getContext("2d")!;
        bibCtx.fillStyle = "#294951";
        bibCtx.fillRect(0, 0, 192, 64);
        bibCtx.fillStyle = "#e6e8dd";
        bibCtx.font = "bold 40px sans-serif";
        bibCtx.textAlign = "center";
        bibCtx.textBaseline = "middle";
        bibCtx.fillText("MEDIA", 96, 34);
        const bibTexture = trackTexture(new T.CanvasTexture(bibCanvas));
        bibTexture.colorSpace = T.SRGBColorSpace;
        const mediaBib = make(
          joinSpectatorParts([
            new T.PlaneGeometry(0.22, 0.073).translate(0, 0.285, 0.116),
            new T.PlaneGeometry(0.22, 0.073)
              .rotateY(Math.PI)
              .translate(0, 0.285, -0.116),
          ]),
          standard("#ffffff", {
            map: bibTexture,
            roughness: 0.9,
            side: T.FrontSide,
          }),
          BROADCAST_STATIONS.length + PHOTOGRAPHER_STATIONS.length,
        );
        const shadow = make(
          new T.PlaneGeometry(0.65, 0.66).rotateX(-Math.PI / 2),
          basic("#19201d", {
            map: trackTexture(createContactShadow()),
            transparent: true,
            opacity: 0.36,
            depthWrite: false,
          }),
          2 + BROADCAST_STATIONS.length + PHOTOGRAPHER_STATIONS.length,
        );
        const all = [
          torso,
          heads,
          faces,
          ...hair,
          neck,
          pelvis,
          upper,
          lower,
          elbow,
          hands,
          thigh,
          shin,
          knees,
          shoes,
          trim,
          tablets,
          tabletScreens,
          headset,
          mediaBib,
          shadow,
        ];
        const tint = (m: T.InstancedMesh, i: number, c: string) =>
          m.setColorAt(i, new T.Color(c));
        technicalActors.forEach((a, i) => {
          tint(torso, i, a.top);
          tint(heads, i, a.skin);
          tint(neck, i, a.skin);
          tint(pelvis, i, a.trousers);
          tint(trim, i, a.role === "substitute" ? "#d8cfab" : "#89949a");
          tint(hair[a.style]!, hairSlots[i]!, a.hair);
          for (let j = 0; j < 2; j++) {
            const n = i * 2 + j;
            for (const m of [upper, lower, elbow]) tint(m, n, a.sleeve);
            tint(hands, n, a.skin);
            for (const m of [thigh, shin, knees]) tint(m, n, a.trousers);
            tint(
              shoes,
              n,
              a.role === "manager"
                ? "#22262c"
                : ["#9d9e99", "#343c43", "#666b6d", "#c3c2b8"][(i * 5) % 4]!,
            );
          }
        });
        for (const m of all) {
          if (m.instanceColor) m.instanceColor.needsUpdate = true;
        }
        canvas.dataset.technicalStaffBatches = String(all.length);
        return {
          torso,
          heads,
          faces,
          hair,
          hairSlots,
          neck,
          pelvis,
          upper,
          lower,
          elbow,
          hands,
          thigh,
          shin,
          knees,
          shoes,
          trim,
          tablets,
          tabletScreens,
          headset,
          mediaBib,
          shadow,
          all,
        };
      })()
    : null;
  // One licensed download, independent staff and bench rigs; shared meshes/textures and
  // cheap procedural substitutes outside the detailed pitchside camera range.
  let coachRoot: T.Group | undefined;
  const coachRigs = new Map<string, CoachRig>();
  let coachTriangles = 0;
  let coachRequest: AbortController | undefined;
  canvas.dataset.coachAsset =
    coachAsset && pitchside && daylight ? "pending" : "disabled";
  canvas.dataset.coachCharacters = "0";
  canvas.dataset.detailedSubstitutes = "0";
  canvas.dataset.coachManagers = "0";
  canvas.dataset.coachAssistants = "0";
  async function loadCoachAsset() {
    if (!pitchside || !daylight || !coachAsset || !staffRig) return;
    const url = architectureAssetUrl(coachAsset, window.location.href);
    if (!url) {
      canvas.dataset.coachAsset = "fallback";
      return;
    }
    const controller = new AbortController();
    coachRequest = controller;
    canvas.dataset.coachAsset = "loading";
    const timer = window.setTimeout(() => controller.abort(), 25000);
    let candidate: T.Object3D | undefined;
    let staged: T.Group | undefined;
    const rigs = new Map<string, CoachRig>();
    try {
      const bytes = await fetchArchitectureGlb(url, controller.signal, "coach");
      const [{ GLTFLoader }, { clone }] = await Promise.all([
        import("three/addons/loaders/GLTFLoader.js"),
        import("three/addons/utils/SkeletonUtils.js"),
      ]);
      if (!active || controller.signal.aborted) return;
      const manager = new T.LoadingManager();
      manager.setURLModifier((resource) => {
        if (!resource.startsWith("blob:") && !resource.startsWith("data:"))
          throw new Error("External coach resources are disabled.");
        return resource;
      });
      const asset = await new GLTFLoader(manager).parseAsync(bytes, "");
      candidate = asset.scene;
      if (!active || controller.signal.aborted)
        throw new Error("Obsolete coach request.");
      const clip = asset.animations[0];
      if (
        asset.animations.length !== 1 ||
        !clip ||
        clip.name !== "Idle_Standing" ||
        !Number.isFinite(clip.duration) ||
        clip.duration <= 0 ||
        clip.duration > 30
      )
        throw new Error("Unexpected coach animation.");
      let meshes = 0,
        triangles = 0;
      candidate.traverse((child) => {
        if (!(child instanceof T.Mesh)) return;
        if (
          !(child instanceof T.SkinnedMesh) ||
          child.skeleton.bones.length !== 56
        )
          throw new Error("Unexpected coach skin.");
        const positions = child.geometry.getAttribute("position");
        const weights = child.geometry.getAttribute("skinWeight");
        const joints = child.geometry.getAttribute("skinIndex");
        if (
          !positions ||
          !weights ||
          !joints ||
          weights.count !== positions.count ||
          joints.count !== positions.count ||
          weights.itemSize !== 4 ||
          joints.itemSize !== 4
        )
          throw new Error("Missing coach weights.");
        for (let i = 0; i < positions.count; i++) {
          const w = [
            weights.getX(i),
            weights.getY(i),
            weights.getZ(i),
            weights.getW(i),
          ];
          const j = [
            joints.getX(i),
            joints.getY(i),
            joints.getZ(i),
            joints.getW(i),
          ];
          if (
            w.some((x) => !Number.isFinite(x) || x < 0 || x > 1.001) ||
            Math.abs(w.reduce((sum, x) => sum + x, 0) - 1) > 0.025 ||
            j.some((x) => !Number.isInteger(x) || x < 0 || x >= 56)
          )
            throw new Error("Invalid coach skin weights.");
        }
        triangles += (child.geometry.index?.count ?? positions.count) / 3;
        meshes++;
        child.frustumCulled = false;
        child.receiveShadow = true;
        child.castShadow = false;
      });
      if (!meshes || meshes > 16 || triangles > 37000)
        throw new Error("Coach geometry exceeds runtime budget.");
      const mixer = new T.AnimationMixer(candidate);
      mixer.clipAction(clip).play();
      mixer.setTime(0);
      candidate.updateMatrixWorld(true);
      const bounds = new T.Box3().setFromObject(candidate, true);
      const size = bounds.getSize(new T.Vector3());
      if (
        !Number.isFinite(size.y) ||
        size.y < 1.55 ||
        size.y > 2.1 ||
        size.x > 1.5 ||
        size.z > 1.5
      )
        throw new Error("Invalid standing coach dimensions.");
      // Fictional staff and substitutes share a single source mesh.
      // Clone skeletons independently; geometry and textures remain shared.
      mixer.stopAllAction();
      mixer.uncacheRoot(candidate);
      candidate.position.y -= bounds.min.y;
      staged = new T.Group();
      staged.name = "Licensed technical staff";
      const numbering = document.createElement("canvas");
      numbering.width = 768;
      numbering.height = 128;
      const ink = require2d(numbering);
      ink.font = "900 86px sans-serif";
      ink.textAlign = "center";
      ink.textBaseline = "middle";
      ink.fillStyle = "#fff";
      for (let n = 0; n < 6; n++)
        ink.fillText(String(n + 12), 64 + 128 * n, 68, 108);
      const atlas = trackTexture(new T.CanvasTexture(numbering));
      const profiles = [
        {
          key: "manager:0",
          height: 1,
          top: "#162b49",
          bottom: null,
          skin: null,
          hair: null,
          head: [1, 1, 1],
        },
        {
          key: "manager:1",
          height: 1.045,
          top: "#222932",
          bottom: "#353942",
          skin: "#d8bca5",
          hair: "#b9a89a",
          head: [1.035, 0.985, 1.015],
        },
        {
          key: "assistant:0",
          height: 0.975,
          top: "#29496b",
          bottom: "#333743",
          skin: "#c5a78f",
          hair: "#776b61",
          head: [0.965, 1.025, 0.99],
        },
        {
          key: "assistant:1",
          height: 1.005,
          top: "#32454b",
          bottom: "#363b44",
          skin: "#ad8b78",
          hair: "#8d796b",
          head: [1.025, 1.01, 0.97],
        },
      ];
      for (const actor of technicalActors) {
        if (actor.role !== "substitute") continue;
        const variant = (actor.seat! + 3 * actor.team) % 7;
        profiles.push({
          key: "substitute:" + actor.team + ":" + actor.seat,
          height: 0.965 + variant * 0.014,
          top: actor.team ? "#243639" : "#192e51",
          bottom: actor.team ? "#19252b" : "#1a253c",
          skin: [
            "#ffe1cc",
            "#ac806a",
            "#edc9ba",
            "#986b55",
            "#f8d4af",
            "#d4a183",
            "#ffeade",
          ][variant]!,
          hair: "#a5968a",
          head: [0.95 + variant * 0.017, 1.045 - variant * 0.014, 1],
        });
      }
      const models = profiles.map((_, i) =>
        i === 0 ? candidate! : clone(candidate!),
      );
      const holders = profiles.map((profile, i) => {
        const holder = new T.Group();
        holder.name = "Fictional " + profile.key;
        holder.scale.setScalar(profile.height);
        holder.visible = false;
        holder.add(models[i]!);
        staged!.add(holder);
        return holder;
      });
      for (const [i, profile] of profiles.entries()) {
        const model = models[i]!;
        const holder = holders[i]!;
        const materials = new Map<T.Material, T.Material>();
        model.traverse((node) => {
          if (!(node instanceof T.Mesh)) return;
          const style = (original: T.Material) => {
            const existing = materials.get(original);
            if (existing) return existing;
            const material = i === 0 ? original : original.clone();
            if (material instanceof T.MeshStandardMaterial) {
              const name = material.name.toLowerCase();
              if (name.includes("original top") && profile.top) {
                material.color.set(profile.top);
                dressTechnicalStaff(
                  material,
                  profile.key.split(":")[1] === "1",
                  profile.key.startsWith("substitute"),
                  Math.max(0, i - 4) % 6,
                  atlas,
                );
              } else if (name.includes("original bottom") && profile.bottom)
                material.color.set(profile.bottom);
              else if (
                name.endsWith(".shoes01") &&
                profile.key.startsWith("substitute")
              ) {
                material.map = null;
                material.color.set(["#ebebdf", "#222833", "#cb6645"][i % 3]!);
                material.roughness = 0.56;
              } else if (name.endsWith(".body") && profile.skin)
                material.color.multiply(new T.Color(profile.skin));
              else if (/hair|short01|eyebrow/.test(name) && profile.hair)
                material.color.multiply(new T.Color(profile.hair));
            }
            if (
              material instanceof T.MeshStandardMaterial &&
              material.name.includes("short01")
            ) {
              material.map = null;
              material.color.set(
                [
                  "#34241a",
                  "#65605c",
                  "#3d2b21",
                  "#231c1a",
                  "#181210",
                  "#513424",
                  "#30201c",
                  "#886746",
                ][i % 8]!,
              );
              material.roughness = 0.92;
            }
            if (material instanceof T.MeshStandardMaterial) {
              if (material.name.endsWith(".shoes01"))
                dressStadiumBoot(material, false, i);
              else {
                if (material.name.endsWith(".body")) softenHumanSkin(material);
                shapeStadiumHuman(material, i, false);
              }
            }
            materials.set(original, material);
            return material;
          };
          node.material = Array.isArray(node.material)
            ? node.material.map(style)
            : style(node.material);
          node.frustumCulled = false;
        });
        rigs.set(
          profile.key,
          createCoachRig(model, holder, clip, new T.Vector3(...profile.head)),
        );
      }
      addCoachGlasses(rigs.get("manager:1")!);
      candidate = undefined;
      staffGroup.add(staged);
      coachRoot = staged;
      for (const [key, rig] of rigs) coachRigs.set(key, rig);
      staged = undefined;
      coachTriangles = triangles;
      canvas.dataset.coachAsset = "ready";
      canvas.dataset.coachTriangles = String(triangles);
      schedule();
    } catch {
      for (const rig of rigs.values()) {
        rig.mixer.stopAllAction();
        rig.mixer.uncacheRoot(rig.model);
      }
      if (staged) disposeArchitectureModel(staged);
      else if (candidate) disposeArchitectureModel(candidate);
      if (active) {
        canvas.dataset.coachAsset = "fallback";
        schedule();
      }
    } finally {
      window.clearTimeout(timer);
      if (coachRequest === controller) coachRequest = undefined;
    }
  }
  function disposeCoachAsset() {
    coachRequest?.abort();
    coachRequest = undefined;
    for (const rig of coachRigs.values()) {
      rig.mixer.stopAllAction();
      rig.mixer.uncacheRoot(rig.model);
    }
    coachRigs.clear();
    if (coachRoot) disposeArchitectureModel(coachRoot);
    coachRoot = undefined;
  }
  let staffGoalAge = Infinity,
    staffGoalTeam = 0;
  let protectedDugout: { team: number; seat: number } | null = null;
  const staffDummy = new T.Object3D(),
    staffUp = new T.Vector3(0, 1, 0);
  const staffFacing = new T.Quaternion().setFromAxisAngle(staffUp, Math.PI);
  const staffAxis = new T.Vector3();
  function previewStaffGoal(team = 0) {
    if (!staffRig || !currentAtmosphere.matchActivity) return;
    staffGoalTeam = team === 1 ? 1 : 0;
    staffGoalAge = reduced ? 1.15 : 0;
    schedule();
  }
  function drawTechnicalStaff(time: number, motion: boolean) {
    if (!staffRig) return;
    const r = staffRig;
    const frame = sampleMatchFrame(time);
    const energy = stadiumMatchEnergy(frame);
    let visibleActors = 0,
      managerCount = 0,
      substituteCount = 0,
      assistantCount = 0,
      operatorCount = 0,
      photographerCount = 0;
    let triangles = 0;
    function write(
      m: T.InstancedMesh,
      i: number,
      position: T.Vector3,
      rotation: T.Quaternion,
      scale: T.Vector3,
      visible: boolean,
    ) {
      staffDummy.position.copy(position);
      staffDummy.quaternion.copy(rotation);
      staffDummy.scale.copy(scale).multiplyScalar(visible ? 1 : 0.00001);
      staffDummy.updateMatrix();
      m.setMatrixAt(i, staffDummy.matrix);
    }
    let detailedSubs = 0;
    let licensedManagers = 0,
      licensedAssistants = 0;
    for (const [i, a] of technicalActors.entries()) {
      const visitor = occupiedDugout ?? protectedDugout;
      const actorVisible =
        staffGroup.visible &&
        !(
          a.seat !== null &&
          visitor?.team === a.team &&
          visitor.seat === a.seat
        ) &&
        !(
          a.seat === null &&
          pitchside &&
          Math.hypot(walkPose.x - a.x, walkPose.z - a.z) < 0.22
        );
      const sub = a.role === "substitute";
      const rig = coachRigs.get(
        a.role + ":" + a.team + (sub ? ":" + a.seat : ""),
      );
      const range = sub ? (rig?.holder.visible ? 13 : 12) : 40;
      const useCoach =
        !!rig &&
        actorVisible &&
        Math.hypot(camera.position.x - a.x, camera.position.z - a.z) < range;
      if (rig) rig.holder.visible = useCoach;
      const visible = actorVisible && !useCoach;
      if (actorVisible) {
        if (a.role === "camera-operator") operatorCount++;
        else if (a.role === "photographer") photographerCount++;
        else visibleActors++;
        if (a.role === "manager") managerCount++;
        else if (a.role === "assistant") assistantCount++;
        else if (a.role === "substitute") substituteCount++;
      }
      const operatorStation =
        a.role === "camera-operator" ? BROADCAST_STATIONS[a.team]! : null;
      const tracking = operatorStation
        ? broadcastTracking(operatorStation, frame.ball)
        : null;
      const photoStation =
        a.role === "photographer" ? PHOTOGRAPHER_STATIONS[a.team]! : null;
      const photo = photoStation
        ? photographerPose(
            photoStation,
            a.team,
            time,
            frame.ball,
            energy,
            staffGoalAge,
            motion,
          )
        : null;
      const pose =
        photo ??
        technicalStaffPose(
          a,
          i,
          time,
          frame.ball,
          energy,
          operatorStation ? Infinity : staffGoalAge,
          staffGoalTeam,
          motion,
        );
      const facing =
        photo?.facing ??
        (operatorStation && tracking
          ? broadcastOperatorFacing(operatorStation, tracking)
          : staffFacing);
      if (operatorStation && tracking) {
        pose.headYaw = tracking.pan * 0.4;
        for (const [j, limb] of pose.limbs.entries()) {
          const side = j === 0 ? -1 : 1;
          Object.assign(
            limb,
            staffArmSolve(
              limb.shoulder,
              broadcastOperatorGrip(operatorStation, tracking, side),
              side,
            ),
          );
        }
      }
      const root = new T.Vector3(a.x, 0, a.z);
      const seated = a.seat !== null;
      if (useCoach && rig) {
        rig.holder.visible = true;
        rig.holder.position.copy(root);
        rig.holder.quaternion.copy(staffFacing);
        poseCoachRig(
          rig,
          pose,
          seated,
          time + a.team * 1.7 + (seated ? 0.8 : 0) + (sub ? i * 0.63 : 0),
          motion,
          sub,
        );
        if (sub) detailedSubs++;
        else if (seated) licensedAssistants++;
        else licensedManagers++;
      }
      // Scale around the hip rather than the origin to preserve seat contact.
      const local = (v: T.Vector3) =>
        v
          .clone()
          .sub(pose.hip)
          .multiplyScalar(a.scale)
          .add(pose.hip)
          .applyQuaternion(facing)
          .add(root);
      const rotate = facing.clone().multiply(pose.tilt);
      const headRotate = rotate
        .clone()
        .multiply(new T.Quaternion().setFromAxisAngle(staffUp, pose.headYaw));
      const uniform = new T.Vector3(a.scale, a.scale, a.scale);
      const headScale = new T.Vector3(
        a.scale * (0.94 + ((i * 7) % 5) * 0.025),
        a.scale * (0.92 + ((i * 3) % 4) * 0.023),
        a.scale * (0.96 + ((i * 5) % 7) * 0.014),
      );
      const body = (
        m: T.InstancedMesh,
        n: number,
        v: T.Vector3,
        q = rotate,
        show = visible,
        sc = uniform,
      ) => write(m, n, local(v), q, sc, show);
      body(r.torso, i, pose.hip);
      body(
        r.trim,
        i,
        pose.hip,
        rotate,
        visible &&
          a.role !== "substitute" &&
          a.role !== "camera-operator" &&
          a.role !== "photographer",
      );
      body(r.pelvis, i, pose.hip, facing);
      body(r.heads, i, pose.head, headRotate, visible, headScale);
      body(r.faces, i, pose.head, headRotate, visible, headScale);
      if (operatorStation) {
        body(r.headset, a.team, pose.head, headRotate, visible, headScale);
        body(r.mediaBib, a.team, pose.hip);
      } else if (photoStation) {
        body(r.mediaBib, BROADCAST_STATIONS.length + a.team, pose.hip);
      }
      body(
        r.hair[a.style]!,
        r.hairSlots[i]!,
        pose.head,
        headRotate,
        visible,
        headScale,
      );
      const neck = pose.head.clone().add(new T.Vector3(0, -0.035, 0));
      body(r.neck, i, neck);
      const between = (
        m: T.InstancedMesh,
        n: number,
        from: T.Vector3,
        to: T.Vector3,
      ) => {
        const start = local(from),
          end = local(to);
        staffAxis.copy(end).sub(start);
        write(
          m,
          n,
          start.clone().lerp(end, 0.5),
          new T.Quaternion().setFromUnitVectors(
            staffUp,
            staffAxis.clone().normalize(),
          ),
          new T.Vector3(a.scale, staffAxis.length(), a.scale),
          visible,
        );
      };
      for (const [j, limb] of pose.limbs.entries()) {
        const n = i * 2 + j;
        between(r.upper, n, limb.shoulder, limb.elbow);
        between(r.lower, n, limb.elbow, limb.wrist);
        body(r.elbow, n, limb.elbow, facing);
        body(
          r.hands,
          n,
          limb.wrist,
          new T.Quaternion().setFromUnitVectors(
            staffUp,
            local(limb.wrist).sub(local(limb.elbow)).normalize(),
          ),
        );
        between(r.thigh, n, limb.legHip, limb.knee);
        between(r.shin, n, limb.knee, limb.ankle);
        body(r.knees, n, limb.knee, facing);
        const foot = limb.ankle.clone();
        foot.y = seated ? 0.216 : 0.074;
        body(r.shoes, n, foot, facing);
      }
      if (a.role === "assistant") {
        const tablet = pose.hip
          .clone()
          .add(
            useCoach
              ? new T.Vector3(0, 0.045, 0.31)
              : new T.Vector3(0, 0.07, 0.26),
          );
        const showTablet = actorVisible;
        body(r.tablets, a.team, tablet, facing, showTablet);
        body(
          r.tabletScreens,
          a.team,
          tablet.clone().add(new T.Vector3(0, 0.009, 0)),
          facing,
          showTablet,
        );
      }
      if (
        a.role === "manager" ||
        a.role === "camera-operator" ||
        a.role === "photographer"
      ) {
        write(
          r.shadow,
          a.role === "camera-operator"
            ? 2 + a.team
            : a.role === "photographer"
              ? 2 + BROADCAST_STATIONS.length + a.team
              : a.team,
          new T.Vector3(a.x, 0.024, a.z),
          facing,
          new T.Vector3(1, 1, 1),
          actorVisible,
        );
      }
    }
    const licensedCount = licensedManagers + licensedAssistants;
    canvas.dataset.coachCharacters = String(licensedCount);
    canvas.dataset.detailedSubstitutes = String(detailedSubs);
    canvas.dataset.coachManagers = String(licensedManagers);
    canvas.dataset.coachAssistants = String(licensedAssistants);
    for (const m of r.all) {
      m.instanceMatrix.needsUpdate = true;
      triangles +=
        (m.geometry.index
          ? m.geometry.index.count / 3
          : m.geometry.getAttribute("position").count / 3) * m.count;
    }
    canvas.dataset.technicalStaff = String(visibleActors);
    canvas.dataset.broadcastOperators = String(operatorCount);
    canvas.dataset.photographers = String(photographerCount);
    canvas.dataset.managers = String(managerCount);
    canvas.dataset.assistantCoaches = String(assistantCount);
    canvas.dataset.substitutes = String(substituteCount);
    canvas.dataset.technicalStaffTriangles = String(
      staffGroup.visible
        ? triangles + (licensedCount + detailedSubs) * coachTriangles
        : 0,
    );
    canvas.dataset.staffGoalReaction =
      staffGoalAge < STAFF_GOAL_DURATION ? "true" : "false";
    canvas.dataset.staffMotion = String(motion && staffGroup.visible);
  }

  let currentAtmosphere = EMPTY_ATMOSPHERE;
  let activeLighting: StadiumEnvironment | null = null;
  function applyLighting(preset: StadiumEnvironment): void {
    if (!daylight || activeLighting === preset) return;
    activeLighting = preset;
    settleAsset();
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
    surfaceSun.value.copy(key.position).normalize();
    surfaceSunColor.value.copy(key.color);
    surfaceSunStrength.value = lighting.sun;
    surfaceSky.value = lighting.fabricSky;
    canvas.dataset.fabricLightActive = String(
      surfaceRoof.value === 1 && lighting.sun > 0,
    );
    canvas.dataset.lightingModel = "linear-hdr-v2-transmission";
    canvas.dataset.materialRevision = "pbr-v3";
    canvas.dataset.fabricTransmission = String(FABRIC_TRANSMISSION);
    canvas.dataset.pitchCenterMembrane = stadiumMembraneMask(
      new T.Vector3(),
      surfaceSun.value,
    ).toFixed(3);
    canvas.dataset.exposure = lighting.exposure.toFixed(2);
    canvas.dataset.ledIntensity = String(lighting.flood);
    groundMaterial.color.set(night ? "#30333a" : "#a7a8a4");
    // Slightly warm reflected light under the canopy balances the neutral pitch.
    if (canopyLight)
      canopyLight.visible =
        night &&
        !roofStructureInspection &&
        (inspectionView === "exterior" ||
          inspectionView === "plan" ||
          state.exterior);
    for (const board of ledBoardMaterials)
      board.emissiveIntensity = night ? 1.05 : sunset ? 0.65 : 0.08;
    ledBrightness.value = LED_LIGHTING[preset].brightness;
    ledSpillStrength.value = LED_LIGHTING[preset].spill;
    canvas.dataset.ledBoardBrightness = ledBrightness.value.toFixed(2);
    canvas.dataset.ledSpill = ledSpillStrength.value.toFixed(2);
    lampHaloGroup.visible = night || sunset;
    concourseGlow.visible = night || sunset;
    scene.fog = night ? new T.FogExp2("#253040", 0.0008) : null;
    if (fixtureGlow)
      fixtureGlow.emissiveIntensity = night ? 5.5 : sunset ? 3.8 : 0;
    glassMaterial.emissiveIntensity = night ? 0.72 : sunset ? 0.26 : 0;
    if (exteriorGlass) {
      exteriorGlass.emissive.set("#fff4dc");
      exteriorGlass.emissiveIntensity = night ? 0.88 : sunset ? 0.32 : 0;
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
  let boardTime = 0;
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
  let walkPose: PitchsidePose = { ...PITCHSIDE_STOPS.halfway };
  let occupiedDugout: { team: number; seat: number } | null = null;
  let dugoutMotion: {
    from: T.Vector3;
    start: number;
    duration: number;
  } | null = null;
  let lastDugoutAccess = "";
  const walkKeys = new Set<PitchsideDirection>();
  function publishDugout() {
    if (!pitchside) return;
    const access: DugoutAccess = {
      team:
        occupiedDugout?.team ??
        (daylight ? dugoutTeamAt(walkPose.x, walkPose.z) : null),
      seat: occupiedDugout?.seat ?? null,
      busy: !!dugoutMotion,
    };
    const key = `${access.team}:${access.seat}:${access.busy}`;
    if (key === lastDugoutAccess) return;
    lastDugoutAccess = key;
    canvas.dataset.dugoutTeam =
      access.team === null ? "none" : String(access.team);
    canvas.dataset.dugoutSeat =
      access.seat === null ? "none" : String(access.seat + 1);
    canvas.dataset.dugoutAccess = access.busy
      ? "transition"
      : access.seat !== null
        ? "seated"
        : access.team !== null
          ? "inside"
          : "outside";
    reportDugout(access);
  }
  function walkStep(forward: number, strafe: number, distance: number) {
    if (occupiedDugout || dugoutMotion) return;
    const inside = dugoutTeamAt(walkPose.x, walkPose.z) !== null;
    walkPose = pitchsideWalk(
      walkPose,
      forward,
      strafe,
      inside ? distance * 0.55 : distance,
      daylight,
      daylight && currentAtmosphere.matchActivity,
    );
    positionCamera(state);
    const cell = pitchsideCrowdCell();
    if (cell !== lastPitchsideCrowdCell) refreshDetail();
    publishDugout();
    schedule();
  }
  function walk(direction: PitchsideDirection, pressed?: boolean) {
    if (!pitchside) return;
    if (pressed === false) {
      walkKeys.delete(direction);
      return;
    }
    if (occupiedDugout || dugoutMotion) return;
    if (pressed === true) {
      walkKeys.add(direction);
      schedule();
    } else
      walkStep(
        direction === "forward" ? 1 : direction === "back" ? -1 : 0,
        direction === "right" ? 1 : direction === "left" ? -1 : 0,
        0.75,
      );
  }
  function stopWalking() {
    walkKeys.clear();
  }
  function snapPitchside() {
    positionCamera(state);
    refreshDetail();
    camera.position.copy(destination);
    target.copy(aim);
    camera.lookAt(target);
    publishCamera();
    publishDugout();
    schedule();
  }
  function goPitchside(stop: PitchsideStop) {
    if (!pitchside || !PITCHSIDE_STOPS[stop]) return;
    if (!daylight && (stop === "home-inside" || stop === "away-inside")) return;
    stopWalking();
    occupiedDugout = null;
    protectedDugout = null;
    dugoutMotion = null;
    walkPose = { ...PITCHSIDE_STOPS[stop] };
    offsets = {
      ...DEFAULT_CAMERA,
      pitch:
        stop === "home-inside" || stop === "away-inside"
          ? -0.26
          : stop === "broadcast-detail" || stop === "broadcast-opposite"
            ? -0.19
            : stop === "photographer-detail" || stop === "photographer-opposite"
              ? -0.29
              : stop === "home-assistant" || stop === "away-assistant"
                ? -0.3
                : stop === "home-detail" || stop === "away-detail"
                  ? -0.25
                  : 0,
    };
    snapPitchside();
  }
  function sitDugout(seat: number) {
    if (!pitchside || !daylight || occupiedDugout || dugoutMotion) return;
    const team = dugoutTeamAt(walkPose.x, walkPose.z);
    if (team === null || staffSeatTaken(seat, currentAtmosphere.matchActivity))
      return;
    const poses = dugoutSeatPose(team, seat);
    if (!poses) return;
    stopWalking();
    // A deliberate seat selection aligns the visitor in the clear aisle.
    // The subsequent sitting animation moves only within that seat's width.
    walkPose = { ...poses.aisle };
    offsets = { ...DEFAULT_CAMERA };
    positionCamera(state);
    const from = destination.clone();
    occupiedDugout = { team, seat };
    walkPose = { ...poses.seated };
    positionCamera(state);
    dugoutMotion = reduced
      ? null
      : { from, start: performance.now(), duration: 650 };
    if (!dugoutMotion) snapPitchside();
    else {
      camera.position.copy(from);
      target.copy(from).add(new T.Vector3(0, 0, -1));
      publishDugout();
      schedule();
    }
  }
  function standDugout() {
    if (!occupiedDugout || dugoutMotion) return;
    const poses = dugoutSeatPose(occupiedDugout.team, occupiedDugout.seat);
    if (!poses) return;
    stopWalking();
    const from = camera.position.clone();
    protectedDugout = occupiedDugout;
    occupiedDugout = null;
    walkPose = { ...poses.aisle };
    offsets = { ...DEFAULT_CAMERA };
    positionCamera(state);
    dugoutMotion = reduced
      ? null
      : { from, start: performance.now(), duration: 550 };
    if (!dugoutMotion) {
      protectedDugout = null;
      snapPitchside();
    } else {
      publishDugout();
      schedule();
    }
  }
  function exitDugout() {
    if (
      occupiedDugout ||
      dugoutMotion ||
      dugoutTeamAt(walkPose.x, walkPose.z) === null
    )
      return;
    stopWalking();
    walkPose = { x: walkPose.x, z: 34.65, yaw: 0 };
    offsets = { ...DEFAULT_CAMERA };
    snapPitchside();
  }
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

  const assetCache = createStadiumAssetCache();
  function publishAssetCache() {
    const { bytes, hits, misses } = assetCache.stats();
    canvas.dataset.assetCacheBytes = String(bytes);
    canvas.dataset.assetCacheHits = String(hits);
    canvas.dataset.assetCacheMisses = String(misses);
  }
  publishAssetCache();
  async function readSceneAsset(
    url: string,
    signal: AbortSignal,
    character = false,
  ) {
    const key = (character ? "player:" : "shell:") + url;
    const cached = assetCache.get(key);
    publishAssetCache();
    if (signal.aborted) throw new Error("Obsolete asset request.");
    if (cached) return cached;
    const buffer = await fetchArchitectureGlb(url, signal, character);
    if (signal.aborted || !active) throw new Error("Obsolete asset request.");
    assetCache.put(key, buffer);
    publishAssetCache();
    return buffer;
  }
  function forgetSceneAsset(url: string, character = false) {
    assetCache.forget((character ? "player:" : "shell:") + url);
    publishAssetCache();
  }
  function settleAsset() {
    slowFrames = 0;
    sampleAfter = performance.now() + 2500;
  }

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
        const role =
          material.userData.stadiumSurfaceRole ??
          (/membrane/i.test(material.name + " " + child.name)
            ? "fabric"
            : /soffit/i.test(material.name + " " + child.name)
              ? "soffit"
              : /glazing/i.test(material.name + " " + child.name)
                ? "glazing"
                : undefined);
        if (role === "fabric" || role === "soffit" || role === "glazing") {
          installSurfaceLighting(material, role);
          material.emissiveIntensity =
            role === "glazing"
              ? preset === "night"
                ? 0.88
                : preset === "sunset"
                  ? 0.32
                  : 0
              : 0;
          continue;
        }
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
    canvas.dataset.roofSkin =
      canopyFallback.visible || shells.canopy.model?.visible
        ? "visible"
        : "hidden";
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
    shellFallbacks[slot].visible =
      slot !== "canopy" || !roofStructureInspection;
    shells[slot] = { state: "procedural" };
    renderer.shadowMap.needsUpdate = true;
  }
  async function loadShell(slot: ArchitectureSlot, shell: Shell, url: string) {
    const controller = new AbortController();
    shell.request = controller;
    const timer = window.setTimeout(() => controller.abort(), 25_000);
    let model: T.Object3D | undefined;
    try {
      const buffer = await readSceneAsset(url, controller.signal);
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
      model.visible = slot !== "canopy" || !roofStructureInspection;
      shell.model = model;
      shell.triangles = triangles;
      shellFallbacks[slot].visible = false;
      shell.state = "ready";
      model = undefined;
      renderer.shadowMap.needsUpdate = true;
    } catch {
      if (model) disposeArchitectureModel(model);
      if (shells[slot] === shell && active) {
        forgetSceneAsset(url);
        shell.state = "fallback";
        shellFallbacks[slot].visible =
          slot !== "canopy" || !roofStructureInspection;
      }
    } finally {
      window.clearTimeout(timer);
      if (shells[slot] === shell && active) {
        shell.request = undefined;
        settleAsset();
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
        inspectionView === "player-detail" ||
          inspectionView === "player-portrait"
          ? PLAYER_REVIEW_TIME
          : inspectionView
            ? 9.6
            : matchTime,
      );
    schedule();
  }
  let playerHairGeometry: T.BufferGeometry[] | undefined;
  let playerHairMaterials: T.MeshStandardMaterial[] | undefined;
  function originalPlayerHair(bone: T.Bone, index: number) {
    playerHairGeometry ??= Array.from({ length: 6 }, (_, style) =>
      trackGeometry(
        createHumanHairGeometry(style, 36, 19).translate(0, -1.5, 0),
      ),
    );
    playerHairMaterials ??= hairColors.map((color) =>
      standard(color, {
        ...surfaceMaps("hair", 2, 1),
        vertexColors: true,
        side: T.FrontSide,
      }),
    );
    const style = (index * 7 + 2) % 6;
    const hair = new T.Mesh(
      playerHairGeometry[style]!,
      playerHairMaterials[(index * 11 + 2) % hairColors.length]!,
    );
    hair.receiveShadow = true;
    hair.frustumCulled = false;
    bone.add(hair);
  }
  async function loadPlayerAsset(url: string, controller: AbortController) {
    const timer = window.setTimeout(() => controller.abort(), 25000);
    let model: T.Object3D | undefined;
    try {
      const data = await readSceneAsset(url, controller.signal, true);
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
      let authoredHuman = false;
      model.traverse((child) => {
        if (
          ["m11.4-human-v2", "m12-human-v3","h31-human-v4"].includes(
            child.userData.stadiumCharacterRevision,
          )
        )
          authoredHuman = true;
      });
      playerUsesDetailLod = authoredHuman;
      playerTemplate = model;
      model = undefined;
      for (let i = 0; i < 22; i++) {
        const keeper = i % 11 === 0,
          home = i < 11,
          team = keeper ? 2 : home ? 0 : 1;
        const instance = clone(playerTemplate);
        const bones = collectFootballRig(instance);
        if (authoredHuman) {
          const head = bones.get("Head")!;
          head.scale.set(
            0.94 + (i % 5) * 0.026,
            0.96 + (i % 4) * 0.025,
            0.96 + ((i * 3) % 5) * 0.024,
          );
        }
        instance.traverse((child) => {
          if (!(child instanceof T.SkinnedMesh)) return;
          const tint = (source: T.Material) => {
            const material = source.clone() as T.MeshStandardMaterial;
            if (authoredHuman) {
              const kind =
                source.name === "Skin"
                  ? "skin"
                  : source.name === "Hair"
                    ? "hair"
                    : source.name === "Boots"
                      ? "leather"
                      : source.name === "Face"
                        ? null
                        : source.name === "Socks"
                          ? "knit"
                          : "kit";
              if (kind) {
                Object.assign(
                  material,
                  surfaceMaps(
                    kind,
                    kind === "hair" ? 2 : 1,
                    kind === "kit" ? 2 : 1,
                  ),
                );
                material.envMapIntensity = source.name === "Skin" ? 1.18 : 1;
                if (source.name === "Skin") softenHumanSkin(material);
              }
            }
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
            if (authoredHuman) {
              if (source.name === "Boots") dressStadiumBoot(material, true, i);
              else {
                if (["Jersey", "Shorts", "Socks"].includes(source.name))
                  finishMatchKit(
                    material,
                    keeper ? "#423022" : home ? "#e9ba64" : "#195d61",
                  );
                shapeStadiumHuman(material, i + 16, true);
              }
            }
            return material;
          };
          child.material = Array.isArray(child.material)
            ? child.material.map(tint)
            : tint(child.material);
          child.frustumCulled = false;
          if (
            authoredHuman &&
            (Array.isArray(child.material)
              ? child.material.every((m) => m.name === "Hair")
              : child.material.name === "Hair")
          )
            child.visible = false;
        });
        if (authoredHuman) originalPlayerHair(bones.get("Head")!, i);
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
        forgetSceneAsset(url, true);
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
        settleAsset();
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
    surfaceRoof.value = value && !roofStructureInspection ? 1 : 0;
    canvas.dataset.fabricLightActive = String(
      surfaceRoof.value === 1 && surfaceSunStrength.value > 0,
    );
    if (canopyLight)
      canopyLight.visible =
        value &&
        !roofStructureInspection &&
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
      } else if (inspectionView === "roof-structure") {
        setFov(45);
        fitStadium(new T.Vector3(0.53, 1.45, 1), 43, 0.92);
      } else if (inspectionView === "roof-underside") {
        destination.copy(seatEyePoint(REFERENCE_SEATS["roof-underside"]));
        const theta = Math.atan2(destination.x, -destination.z);
        aim.copy(roofPoint(theta + 0.22, 0.32, -1.4));
        setFov(70, true);
      } else if (
        inspectionView === "player-detail" ||
        inspectionView === "player-portrait"
      ) {
        const frame = sampleMatchFrame(PLAYER_REVIEW_TIME),
          index = MATCH_SEQUENCE[frame.segment]!.owner;
        const p = frame.players[index]!,
          motion = playerMotion(index, PLAYER_REVIEW_TIME);
        const angle = motion.facing + 0.69;
        const portrait = inspectionView === "player-portrait";
        const distance = portrait
          ? Math.max(1.24, 0.82 / Math.max(camera.aspect, 0.45))
          : Math.max(3.3, 2.2 / Math.max(camera.aspect, 0.45));
        aim.set(p.x, portrait ? 1.48 : 0.91, p.z);
        destination.set(
          p.x + Math.sin(angle) * distance,
          portrait ? 1.58 : 1.47,
          p.z + Math.cos(angle) * distance,
        );
        setFov(portrait ? 38 : 43, true);
      } else {
        const reviewSeat = REFERENCE_SEATS[inspectionView];
        spectatorCamera(reviewSeat);
        if (inspectionView === "crowd-portrait") {
          aim.copy(
            seatPoint(
              reviewSeat.ring,
              reviewSeat.section,
              reviewSeat.row + 2,
              reviewSeat.seat + 1,
            ),
          );
          aim.y += 0.99;
          destination.y += 0.18;
          setFov(52, true);
        } else if (inspectionView === "crowd-detail") {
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
    if (pitchside) {
      destination.set(
        walkPose.x,
        occupiedDugout
          ? DUGOUT_LAYOUT.seatedEye
          : pitchsideStandingEye(walkPose.x, walkPose.z),
        walkPose.z,
      );
      const yaw = walkPose.yaw;
      const tilt = offsets.pitch;
      aim
        .copy(destination)
        .add(
          new T.Vector3(
            Math.sin(yaw) * Math.cos(tilt),
            Math.sin(tilt),
            -Math.cos(yaw) * Math.cos(tilt),
          ),
        );
      setFov(65, true);
      camera.near = 0.1;
      camera.updateProjectionMatrix();
      canvas.dataset.pitchsideYaw = yaw.toFixed(3);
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

  // Update detailed front-row supporters only after moving across a spatial
  // cell. This bounds CPU work during held-key navigation.
  let lastPitchsideCrowdCell = "";
  function pitchsideCrowdCell() {
    return `${Math.round(walkPose.x / 6)}:${Math.round(walkPose.z / 6)}`;
  }
  function pitchsideCrowdSeat(): StadiumSeat {
    let best = Infinity,
      section = 0,
      col = 1;
    for (let candidate = 0; candidate < SECTORS; candidate++) {
      const middle = Math.ceil(LOWER_TIER.cols / 2);
      const point = seatPoint(1, candidate, 1, middle);
      const distance =
        (point.x - walkPose.x) ** 2 + (point.z - walkPose.z) ** 2;
      if (distance < best) {
        best = distance;
        section = candidate;
      }
    }
    best = Infinity;
    for (let candidate = 1; candidate <= LOWER_TIER.cols; candidate++) {
      const point = seatPoint(1, section, 1, candidate);
      const distance =
        (point.x - walkPose.x) ** 2 + (point.z - walkPose.z) ** 2;
      if (distance < best) {
        best = distance;
        col = candidate;
      }
    }
    return { ring: 1, section, row: 5, seat: col };
  }
  function refreshDetail(): void {
    const detailed = inspectionView
      ? inspectionView !== "plan" &&
        inspectionView !== "exterior" &&
        inspectionView !== "roof-structure" &&
        inspectionView !== "player-detail" &&
        inspectionView !== "player-portrait"
      : state.stage === "view" && !pitchside;
    const cameraSeat =
      inspectionView &&
      inspectionView !== "plan" &&
      inspectionView !== "exterior" &&
      inspectionView !== "roof-structure" &&
      inspectionView !== "player-detail" &&
      inspectionView !== "player-portrait"
        ? REFERENCE_SEATS[inspectionView]
        : state;
    const density = daylight ? currentAtmosphere.crowdDensity : 0;
    updateSeatDetail(cameraSeat, detailed, density > 0, profile);
    if (pitchside) {
      lastPitchsideCrowdCell = pitchsideCrowdCell();
      updateCrowd(density, pitchsideCrowdSeat(), true, profile);
    } else updateCrowd(density, cameraSeat, detailed, profile);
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
        !pitchside &&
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
    markerGroup.visible =
      !pitchside && !inspectionView && selection.stage === "section";
    selectedChair.visible = markerGroup.visible;
    getSeatMatrix(seatInstanceId(selection), selectedChair.matrix);
    selectedChair.matrix.scale(new T.Vector3(1.035, 1.035, 1.035));
    selectedChair.matrixWorldNeedsUpdate = true;
    roofWanted =
      !!inspectionView ||
      pitchside ||
      selection.stage === "view" ||
      (selection.stage === "overview" && selection.exterior);
    setRoofVisible(roofWanted && !travel);
    refreshDetail();
    matchGroup.visible =
      daylight &&
      (currentAtmosphere.matchActivity ||
        inspectionView === "player-detail" ||
        inspectionView === "player-portrait");
    if (matchGroup.visible)
      drawMatch(
        inspectionView === "player-detail" ||
          inspectionView === "player-portrait"
          ? PLAYER_REVIEW_TIME
          : inspectionView
            ? 9.6
            : matchTime,
      );
    staffGroup.visible =
      !!staffRig && currentAtmosphere.matchActivity && !inspectionView;
    if (!staffGroup.visible) {
      staffGoalAge = Infinity;
      canvas.dataset.coachCharacters = "0";
      canvas.dataset.detailedSubstitutes = "0";
      canvas.dataset.coachManagers = "0";
      canvas.dataset.coachAssistants = "0";
    }
    drawTechnicalStaff(matchTime, false);
    broadcastGroup.visible = !!broadcastRig && staffGroup.visible;
    drawBroadcast(matchTime, false);
    photographerGroup.visible = !!photographerRig && staffGroup.visible;
    drawPhotographers(matchTime, false);
    canvas.dataset.players = matchGroup.visible ? "22" : "0";
    if (!matchGroup.visible) {
      canvas.dataset.visibleRiggedPlayers = "0";
      canvas.dataset.compactPlayers = "0";
    }
    canvas.style.cursor = inspectionView ? "default" : "grab";
    positionCamera(selection);
    publishDugout();
    if (
      !pitchside &&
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
    updateGrass(camera.position, profile.name);
    camera.getWorldDirection(acousticForward);
    const acoustics = stadiumAcousticPerspective(
      camera.position,
      acousticForward,
      pitchside || state.stage === "view",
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
    if (!drawnFrames)
      canvas.dataset.firstFrameMs = (ended - setupStart).toFixed(1);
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
    canvas.dataset.programs = String(renderer.info.programs?.length ?? 0);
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
    if (pitchside && walkKeys.size) {
      const forward =
        Number(walkKeys.has("forward")) - Number(walkKeys.has("back"));
      const strafe =
        Number(walkKeys.has("right")) - Number(walkKeys.has("left"));
      walkStep(forward, strafe, delta * 3.2);
    }
    if (
      qualityRequest === "auto" &&
      !inspectionView &&
      !reduced &&
      profile.name === "high" &&
      time >= sampleAfter &&
      !travel &&
      canvas.dataset.cameraMoving === "false" &&
      shells.canopy.state !== "loading" &&
      shells.facade.state !== "loading" &&
      playerAssetState !== "loading"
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
      pitchside || reduced || inspectionView || !initialised
        ? 1
        : 1 - Math.exp(-4.2 * delta);
    if (pitchside && dugoutMotion) {
      const t = reduced
        ? 1
        : clamp((time - dugoutMotion.start) / dugoutMotion.duration, 0, 1);
      camera.position.copy(dugoutMotion.from).lerp(destination, smooth01(t));
      target.copy(camera.position).add(new T.Vector3(0, 0, -1));
      if (t >= 1) {
        dugoutMotion = null;
        protectedDugout = null;
        target.copy(aim);
        publishDugout();
      }
    } else if (travel && !reduced) {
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
    if (
      camera.position.distanceToSquared(destination) < 0.001 &&
      !travel &&
      !dugoutMotion
    )
      camera.position.copy(destination);
    if (target.distanceToSquared(aim) < 0.001 && !travel && !dugoutMotion)
      target.copy(aim);
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    canvas.dataset.cameraPosition = camera.position
      .toArray()
      .map((value) => value.toFixed(3))
      .join(",");
    canvas.dataset.cameraTravel = travel ? "true" : "false";
    canvas.dataset.cameraMoving =
      travel ||
      dugoutMotion ||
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
      (pitchside || state.stage === "view") &&
      !reduced &&
      !inspectionView;
    const animate = animateMatch || animateCrowd;
    const animateBoards =
      daylight &&
      !reduced &&
      !inspectionView &&
      (pitchside || state.stage === "view");
    const live = animate || animateBoards;
    if (animateBoards) boardTime += delta;
    if (!animate) {
      farCrowdMotion.value = 0;
      canvas.dataset.crowdShaderMotion = "false";
    }
    if (animateMatch) {
      matchTime += delta;
      if (staffGoalAge < STAFF_GOAL_DURATION) staffGoalAge += delta;
      else staffGoalAge = Infinity;
    }
    if (animate) crowdTime += delta;
    if (
      (live || (markerGroup.visible && !reduced)) &&
      !moving &&
      initialised &&
      time - lastDraw <
        1000 / (animateBoards && !animate ? 12 : profile.matchFps) - 1.5
    ) {
      schedule();
      return;
    }
    const ad = ledPlayback(boardTime, animateBoards);
    ledSlide.value = ad.index;
    ledNext.value = ad.next;
    ledBlend.value = ad.blend;
    ledSpillColor.value
      .set(LED_CAMPAIGNS[ad.index]!.spill)
      .lerp(ledSpillNext.set(LED_CAMPAIGNS[ad.next]!.spill), ad.blend);
    canvas.dataset.ledAdIndex = String(ad.index);
    canvas.dataset.ledAdBlend = ad.blend.toFixed(2);
    canvas.dataset.ledAdMotion = String(animateBoards);
    if (!animateMatch && matchGroup.visible && playerRigs.length === 22)
      drawMatch(
        inspectionView === "player-detail" ||
          inspectionView === "player-portrait"
          ? PLAYER_REVIEW_TIME
          : inspectionView
            ? 9.6
            : matchTime,
      );
    if (animateMatch) {
      drawMatch(matchTime);
      canvas.dataset.matchTime = matchTime.toFixed(2);
    }
    if (staffGroup.visible) drawTechnicalStaff(matchTime, animateMatch);
    if (broadcastGroup.visible) drawBroadcast(matchTime, animateMatch);
    if (photographerGroup.visible) drawPhotographers(matchTime, animateMatch);
    canvas.dataset.matchEnergy = (animateMatch ? matchEnergy : 0).toFixed(3);
    if (animate) {
      drawCrowdMotion(crowdTime, animateMatch ? matchEnergy : 0);
      canvas.dataset.crowdTime = crowdTime.toFixed(2);
    }
    lastDraw = time;
    if (
      !live &&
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
      stopWalking();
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
    if (pitchside) {
      if (action === "reset") return goPitchside("halfway");
      if (dugoutMotion) return;
      if (action === "left" || action === "right")
        walkPose.yaw += action === "left" ? -0.18 : 0.18;
      if (action === "up" || action === "down")
        offsets.pitch = clamp(
          offsets.pitch + (action === "up" ? 0.12 : -0.12),
          -0.9,
          0.9,
        );
      positionCamera(state);
      schedule();
      return;
    }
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
    if (pitchside) {
      if (dugoutMotion) return;
      if (pointers.size === 1) {
        walkPose.yaw =
          T.MathUtils.euclideanModulo(
            walkPose.yaw - dx * 0.004 + Math.PI,
            TAU,
          ) - Math.PI;
        offsets.pitch = clamp(offsets.pitch + dy * 0.004, -0.9, 0.9);
        positionCamera(state);
        schedule();
      }
      return;
    }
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
    if (inspectionView || pitchside) return;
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
      (!pitchside &&
        (state.stage === "view" ||
          (state.stage === "overview" && state.exterior)))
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
    if (pitchside) {
      const team = dugoutTeamAt(walkPose.x, walkPose.z);
      if (team === null || occupiedDugout || dugoutMotion || !daylight) return;
      const hit = raycaster.intersectObjects(dugoutPickMeshes, false)[0];
      if (
        hit?.instanceId !== undefined &&
        Math.floor(hit.instanceId / DUGOUT_LAYOUT.seats) === team
      )
        sitDugout(hit.instanceId % DUGOUT_LAYOUT.seats);
      return;
    }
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
      stopWalking();
      cancelAnimationFrame(raf);
      raf = 0;
      previousTime = 0;
      slowFrames = 0;
      sampleAfter = performance.now() + 1500;
      lastPresented = 0;
      monitor?.pause();
    }
  };
  window.addEventListener("blur", stopWalking);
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
  void loadCoachAsset();
  canvas.dataset.setupMs = (performance.now() - setupStart).toFixed(1);

  return {
    update,
    adjustCamera,
    walk,
    stopWalking,
    goPitchside,
    sitDugout,
    standDugout,
    exitDugout,
    previewStaffGoal,
    setArchitectureAssets,
    setPlayerAsset,
    dispose() {
      active = false;
      stopWalking();
      window.removeEventListener("blur", stopWalking);
      assetCache.clear();
      clearPlayerRig();
      disposeCoachAsset();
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
function createStadiumAcousticGraph(
  media: HTMLAudioElement | HTMLAudioElement[],
) {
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
    const inputs = Array.isArray(media) ? media : [media];
    const layered = Array.isArray(media);
    const layers = inputs.map((input) => {
      const source = context!.createMediaElementSource(input);
      const level = layered ? context!.createGain() : null;
      if (level) {
        level.gain.value = 0;
        source.connect(level);
        level.connect(pan);
      } else source.connect(pan);
      return { source, level };
    });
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
      setLayerGain(index: number, value: number, immediate = false) {
        const level = layers[index]?.level;
        if (!level) return;
        if (immediate)
          level.gain.setValueAtTime(value, audioContext.currentTime);
        else level.gain.setTargetAtTime(value, audioContext.currentTime, 0.075);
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
        for (const { source, level } of layers) {
          source.disconnect();
          level?.disconnect();
        }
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

type SoundscapeLayer = keyof StadiumSoundscape;
const SOUNDSCAPE_LAYERS: SoundscapeLayer[] = [
  "crowd",
  "drums",
  "goal",
  "anthem",
];
function stadiumSoundscapeLevels(
  volume: number,
  density: number,
  drums: boolean,
  anthem: boolean,
  goal: boolean,
) {
  const master =
    normalizeAudioVolume(volume) * Math.sqrt(normalizeCrowdDensity(density));
  const bed = goal ? 0.24 : anthem ? 0.27 : 1;
  return {
    crowd: master * 0.48 * bed,
    drums: drums ? master * 0.22 * bed : 0,
    anthem: anthem ? master * 0.64 * (goal ? 0.1 : 1) : 0,
    goal: goal ? master * 0.64 : 0,
  };
}
function createStadiumSoundscape(
  sources: StadiumSoundscape,
  notify: (status: RecordingStatus) => void,
  notifyCue: (cue: SoundscapeCue, status: RecordingStatus) => void,
  spatialInitial: boolean,
): RecordingPlayer | null {
  const urls = SOUNDSCAPE_LAYERS.flatMap((name) => {
    const source = sources[name];
    const url = source ? recordingUrl(source, window.location.href) : null;
    return url ? [{ name, url }] : [];
  });
  if (!urls.some((layer) => layer.name === "crowd")) return null;
  function makeLayers() {
    return urls.map(({ name, url }) => {
      const media = new Audio();
      media.preload = "none";
      media.volume = 0;
      return { name, url, media, token: 0, playing: false, started: false };
    });
  }
  let layers = makeLayers();
  // The shared graph is created only inside the caller's explicit Play
  // gesture. If a graph cannot be constructed, fresh media elements avoid
  // a half-connected Web Audio source and retain normal browser playback.
  let graph = createStadiumAcousticGraph(layers.map((layer) => layer.media));
  if (!graph) layers = makeLayers();
  let wanted = false,
    disposed = false,
    volume = 0.55,
    density = 1,
    drumsEnabled = true,
    repeat = true,
    spatial = spatialInitial,
    perspective = FLAT_ACOUSTICS,
    anthemStarted = false;
  let pauseTimer: number | null = null;
  const find = (name: SoundscapeLayer) =>
    layers.find((layer) => layer.name === name);
  function applyMix(immediate = false) {
    const levels = stadiumSoundscapeLevels(
      volume,
      density,
      drumsEnabled,
      !!find("anthem")?.playing,
      !!find("goal")?.playing,
    );
    layers.forEach((layer, index) => {
      const level = wanted ? levels[layer.name] : 0;
      if (graph) {
        layer.media.volume = 1;
        graph.setLayerGain(index, level, immediate);
      } else layer.media.volume = level;
    });
    graph?.apply(spatial ? perspective : FLAT_ACOUSTICS);
  }
  function stop(immediate = false, report = true) {
    wanted = false;
    if (pauseTimer !== null) window.clearTimeout(pauseTimer);
    pauseTimer = null;
    for (const layer of layers) {
      layer.token++;
      layer.playing = false;
      if (!disposed && (layer.name === "goal" || layer.name === "anthem"))
        notifyCue(layer.name, "off");
    }
    applyMix(immediate);
    const pause = () => {
      for (const layer of layers) layer.media.pause();
      graph?.mute();
      pauseTimer = null;
    };
    if (immediate) pause();
    else pauseTimer = window.setTimeout(pause, 200);
    if (report) notify("off");
  }
  function playLayer(name: SoundscapeLayer, restart = false) {
    const layer = find(name);
    if (!layer || !wanted || disposed) return;
    const isCue = name === "anthem" || name === "goal";
    if (!layer.started) {
      layer.media.src = layer.url;
      layer.started = true;
    }
    if (restart)
      try {
        layer.media.currentTime = 0;
      } catch {
        // Some browsers defer seeking until metadata is available.
      }
    layer.media.loop = !isCue && repeat;
    const token = ++layer.token;
    layer.playing = true;
    if (isCue) notifyCue(name, "loading");
    applyMix();
    void layer.media
      .play()
      .then(() => {
        if (disposed || !wanted || token !== layer.token) {
          if (disposed || !wanted || !layer.playing) layer.media.pause();
          return;
        }
        if (name === "crowd") notify("on");
        if (isCue) notifyCue(name, "on");
      })
      .catch(() => {
        if (disposed || token !== layer.token) return;
        layer.playing = false;
        if (name === "crowd") {
          stop(true, false);
          notify("error");
        } else if (isCue) notifyCue(name, "error");
        applyMix();
      });
  }
  const listeners = layers.map((layer) => {
    const ended = () => {
      layer.playing = false;
      if (layer.name === "crowd") stop();
      else if (layer.name === "goal" || layer.name === "anthem")
        notifyCue(layer.name, "off");
      applyMix();
    };
    const error = () => {
      if (!wanted || disposed || !layer.playing) return;
      layer.playing = false;
      layer.token++;
      if (layer.name === "crowd") {
        stop(true, false);
        notify("error");
      } else if (layer.name === "goal" || layer.name === "anthem") {
        notifyCue(layer.name, "error");
      }
      applyMix();
    };
    layer.media.addEventListener("ended", ended);
    layer.media.addEventListener("error", error);
    return { layer, ended, error };
  });
  return {
    start(next) {
      if (disposed) return;
      if (pauseTimer !== null) {
        window.clearTimeout(pauseTimer);
        pauseTimer = null;
      }
      wanted = true;
      volume = normalizeAudioVolume(next);
      graph?.resume();
      notify("loading");
      playLayer("crowd");
      if (drumsEnabled) playLayer("drums");
      if (find("anthem") && !anthemStarted) {
        anthemStarted = true;
        playLayer("anthem", true);
      }
      applyMix();
    },
    stop,
    setVolume(next) {
      volume = normalizeAudioVolume(next);
      applyMix();
    },
    setLoop(next) {
      repeat = next;
      for (const name of ["crowd", "drums"] as const) {
        const layer = find(name);
        if (layer) layer.media.loop = repeat;
      }
    },
    setSpatial(next) {
      spatial = next;
      applyMix();
    },
    setPerspective(next) {
      perspective = next;
      graph?.apply(spatial ? perspective : FLAT_ACOUSTICS);
    },
    setDensity(next) {
      density = normalizeCrowdDensity(next);
      applyMix();
    },
    setDrums(next) {
      drumsEnabled = next;
      const drums = find("drums");
      if (drums && wanted) {
        if (next) playLayer("drums");
        else {
          drums.token++;
          drums.playing = false;
          drums.media.pause();
        }
      }
      applyMix();
    },
    playCue(name) {
      if (wanted) playLayer(name, true);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stop(true, false);
      for (const { layer, ended, error } of listeners) {
        layer.media.removeEventListener("ended", ended);
        layer.media.removeEventListener("error", error);
        layer.media.removeAttribute("src");
        layer.media.load();
      }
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
  coachAsset,
  onPlayerAssetStatusChange,
  initialEnvironment = "daylight",
  initialCrowdDensity = 0,
  initialMatchActivity = false,
  venue = "Spotify Camp Nou",
  accent = "#edbb00",
  audio = false,
  audioSrc,
  audioSoundscape,
  goalEventId,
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
  pitchside = false,
  experienceLink,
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
  const [drumsEnabled, setDrumsEnabled] = useState(true);
  const [cueStatuses, setCueStatuses] = useState<
    Record<SoundscapeCue, RecordingStatus>
  >({ anthem: "off", goal: "off" });
  const soundscapeMode = !recording && !audioSrc && !!audioSoundscape?.crowd;
  const crowdSource = audioSoundscape?.crowd,
    drumsSource = audioSoundscape?.drums,
    goalSource = audioSoundscape?.goal,
    anthemSource = audioSoundscape?.anthem;
  const recordingSource = recording?.url ?? audioSrc ?? crowdSource;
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
    (displayedAtmosphere.matchActivity ||
      inspectionView === "player-detail" ||
      inspectionView === "player-portrait")
      ? playerAsset
      : undefined;
  playerAssetRef.current = requestedPlayerAsset;
  const hostRef = useRef<HTMLDivElement>(null);
  const walkControlsRef = useRef<HTMLDivElement>(null);
  const [dugoutAccess, setDugoutAccess] =
    useState<DugoutAccess>(EMPTY_DUGOUT_ACCESS);
  const standButtonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (dugoutAccess.seat !== null && !dugoutAccess.busy)
      standButtonRef.current?.focus({ preventScroll: true });
  }, [dugoutAccess.seat, dugoutAccess.busy]);
  const seatMapRef = useRef<HTMLDivElement>(null);
  const focusSeatMap = useRef(false);
  const panelHeadingRef = useRef<HTMLHeadingElement>(null);
  const focusPanel = useRef(false);
  const cameraToolsRef = useRef<HTMLDetailsElement>(null);
  const atmosphereToolsRef = useRef<HTMLDetailsElement>(null);
  const engineRef = useRef<ArenaHandle | null>(null);
  const audioRef = useRef<RecordingPlayer | null>(null);
  const previousGoalEvent = useRef(goalEventId);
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
    if (pitchside) return;
    const value = { ring, section, row, seat };
    const id = seatInstanceId(value);
    if (reportedSeatId.current === id) return;
    reportedSeatId.current = id;
    selectionCallback.current?.(value);
  }, [ring, section, row, seat, pitchside]);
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
    setDugoutAccess(EMPTY_DUGOUT_ACCESS);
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
          pitchside && !inspectionView,
          (access) => {
            if (!cancelled) setDugoutAccess(access);
          },
          coachAsset,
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
  }, [
    staticMode,
    inspectionView,
    appearance,
    performanceDiagnostics,
    pitchside,
    coachAsset,
  ]);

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
    setCueStatuses({ anthem: "off", goal: "off" });
    return () => {
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, [
    recordingSource,
    audio,
    soundscapeMode,
    drumsSource,
    goalSource,
    anthemSource,
  ]);
  useEffect(
    () => audioRef.current?.setDensity?.(displayedAtmosphere.crowdDensity),
    [displayedAtmosphere.crowdDensity],
  );
  useEffect(() => audioRef.current?.setDrums?.(drumsEnabled), [drumsEnabled]);
  useEffect(() => {
    if (
      goalEventId !== undefined &&
      goalEventId !== previousGoalEvent.current
    ) {
      audioRef.current?.playCue?.("goal");
      engineRef.current?.previewStaffGoal();
    }
    previousGoalEvent.current = goalEventId;
  }, [goalEventId]);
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
      audioRef.current =
        soundscapeMode && audioSoundscape
          ? createStadiumSoundscape(
              audioSoundscape,
              setRecordingStatus,
              (cue, status) =>
                setCueStatuses((previous) => ({ ...previous, [cue]: status })),
              spatialRecording,
            )
          : createRecordingPlayer(
              recordingSource,
              setRecordingStatus,
              spatialRecording,
            );
    if (!audioRef.current) {
      setRecordingStatus("error");
      return;
    }
    audioRef.current.setLoop(loopRecording);
    audioRef.current.setDensity?.(displayedAtmosphere.crowdDensity);
    audioRef.current.setDrums?.(drumsEnabled);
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
          : pitchside
            ? `${venue} pitchside explorer`
            : `${venue} seat explorer`
      }
      style={{ "--st-accent": accent, ...style } as CSSProperties}
      data-scene={sceneName}
      data-pitchside={pitchside && !inspectionView ? "true" : undefined}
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
      data-audio-mode={soundscapeMode ? "soundscape" : "recording"}
      data-audio-anthem={cueStatuses.anthem}
      data-audio-goal={cueStatuses.goal}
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
        .dv-stadium .st-audio-cues{display:grid;grid-template-columns:repeat(auto-fit,minmax(96px,1fr));gap:6px}
        .dv-stadium .st-audio-panel{max-height:min(70vh,480px);overflow-y:auto;overscroll-behavior:contain}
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
        .dv-stadium[data-pitchside="true"] .st-layout{grid-template-columns:1fr;grid-template-rows:1fr}
        .dv-stadium[data-pitchside="true"] .st-panel,.dv-stadium[data-pitchside="true"] .st-caption{display:none}
        .dv-stadium[data-pitchside="true"] .st-heading{top:64px;left:16px;max-width:calc(100% - 32px);padding:12px 16px;background:#081423d9;border-radius:12px;color:white;text-shadow:none;pointer-events:none}
        .dv-stadium[data-pitchside="true"] .st-tools{max-width:calc(100% - 24px)}
        .dv-stadium[data-pitchside="true"][data-appearance="daylight"] .st-heading{background:#081423d9;color:white;text-shadow:none}
        .dv-stadium[data-pitchside="true"][data-appearance="daylight"] .st-kicker{color:var(--st-accent)}
        .dv-stadium[data-pitchside="true"] .st-heading h2{color:#fff;font-size:clamp(25px,3cqw,42px)}
        .dv-stadium .st-pitch-walk{position:absolute;bottom:16px;left:16px;z-index:3;max-width:calc(100% - 32px);display:flex;gap:16px;align-items:flex-end;padding:14px;background:rgba(7,14,27,.93);border:1px solid #ffffff24;border-radius:16px;color:#fff;box-shadow:0 8px 24px #0004}
        .dv-stadium .st-pitch-walk:focus-visible{outline:2px solid var(--st-accent);outline-offset:3px}
        .dv-stadium .st-pitch-walk p{font-size:12px;line-height:1.6;color:#d0d5df;max-width:230px}
        .dv-stadium .st-pitch-walk label{display:grid;gap:6px;font-size:12px;font-weight:600}
        .dv-stadium .st-pitch-walk select{padding:8px;color:white;background:#182638;border:1px solid #ffffff35;border-radius:8px;max-width:100%;font-size:13px}
        .dv-stadium .st-pitch-walk[data-dugout="true"]{display:grid;grid-template-columns:minmax(0,1fr) auto;max-width:min(480px,calc(100% - 32px));gap:10px}
        .dv-stadium .st-dugout-control{grid-column:1/-1;display:grid;gap:8px;padding-bottom:10px;border-bottom:1px solid #ffffff24}
        .dv-stadium .st-dugout-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
        .dv-stadium .st-dugout-head strong{font-size:14px;font-weight:600}
        .dv-stadium .st-dugout-action{border:1px solid #ffffff30;border-radius:8px;background:#25334a;color:#fff;cursor:pointer;font-size:12px;min-height:44px;padding:6px 10px}
        .dv-stadium .st-dugout-action{background:#233950;font-weight:600;white-space:nowrap}
        .dv-stadium .st-dugout-action:hover{background:#40556e}
        .dv-stadium .st-dugout-action:focus-visible,.dv-stadium .st-dugout-select select:focus-visible{outline:2px solid var(--st-accent);outline-offset:2px}
        .dv-stadium .st-dugout-action:disabled,.dv-stadium .st-pitch-pad button:disabled{opacity:.5;cursor:not-allowed}
        .dv-stadium .st-dugout-control .st-dugout-select{display:grid;grid-template-columns:minmax(0,1fr) minmax(108px,auto);align-items:center;gap:8px;color:#d0d5df;font-weight:400}.dv-stadium .st-dugout-select select{min-height:44px;width:100%}
        .dv-stadium .st-dugout-control p{max-width:none}
        .dv-stadium .st-dugout-control[data-seated="true"]{border-bottom:none;padding-bottom:0}
        .dv-stadium .st-pitch-walk[data-seated="true"]{grid-template-columns:minmax(0,1fr);width:min(340px,calc(100% - 32px))}
        .dv-stadium .st-pitch-pad{display:grid;grid-template-columns:repeat(3,44px);gap:5px;flex-shrink:0}
        .dv-stadium .st-pitch-pad button{height:44px;border:1px solid #ffffff30;border-radius:9px;background:#25334a;color:#fff;font-size:19px;touch-action:none;user-select:none;cursor:pointer}
        .dv-stadium .st-pitch-pad button:active{background:#55647c}
        .dv-stadium .st-pitch-pad button:focus-visible{outline:2px solid var(--st-accent)}
        .dv-stadium[data-pitchside="true"] .st-asset-status{top:145px;bottom:auto;left:16px;max-width:calc(100% - 32px)}
        .dv-stadium[data-pitchside="true"] .st-camera-tools{bottom:16px;right:16px;z-index:4}
        @container(max-width:560px){
          .dv-stadium .st-pitch-walk{bottom:60px;left:10px;right:10px;max-width:none;gap:10px;padding:10px;align-items:center}
          .dv-stadium .st-pitch-walk p{font-size:11px}
          .dv-stadium .st-pitch-walk[data-dugout="true"]{max-width:none;width:auto}

          .dv-stadium[data-pitchside="true"] .st-heading{top:58px;left:10px;padding:10px 12px}
          .dv-stadium[data-pitchside="true"] .st-asset-status{top:135px;left:10px}
        }
        @container(max-width:380px){
          .dv-stadium[data-pitchside="true"] .st-heading{top:88px}
          .dv-stadium[data-pitchside="true"] .st-asset-status{top:165px}
        }
        @media (prefers-reduced-motion: reduce){
          .dv-stadium .st-tool,.dv-stadium .st-chip-btn,.dv-stadium .st-tier,.dv-stadium .st-select,.dv-stadium .st-primary,.dv-stadium .st-secondary{transition:none}
        }
      `}</style>
      <div className="st-layout">
        <div className="st-stage">
          <div
            className="st-host"
            ref={hostRef}
            aria-hidden="true"
            onPointerDown={(event) => {
              if (pitchside) {
                event.preventDefault();
                walkControlsRef.current?.focus({ preventScroll: true });
              }
            }}
            onClick={() => {
              if (pitchside)
                walkControlsRef.current?.focus({ preventScroll: true });
            }}
          />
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
                  {pitchside
                    ? "Pitchside navigation requires WebGL. Return to the seat explorer or retry 3D."
                    : staticPreview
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
            <h2>{pitchside ? "Pitchside" : venue}</h2>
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
                        ? "GLB ready"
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
            {experienceLink && !inspectionView && (
              <a
                className="st-tool"
                style={{ textDecoration: "none" }}
                href={experienceLink.href}
              >
                {experienceLink.label}
              </a>
            )}
            {!pitchside && stage === "overview" && !staticMode && (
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
                    On-pitch &amp; technical-area activity
                  </label>
                  {pitchside && atmosphere.matchActivity && (
                    <button
                      type="button"
                      className="st-tool"
                      onClick={() => engineRef.current?.previewStaffGoal()}
                    >
                      Preview home goal reaction
                    </button>
                  )}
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
                    {recording?.name ??
                      (soundscapeMode ? "Matchday soundscape" : audioLabel)}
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
                  {soundscapeMode && (
                    <>
                      {drumsSource && (
                        <label className="st-match-toggle">
                          <input
                            type="checkbox"
                            checked={drumsEnabled}
                            onChange={(event) =>
                              setDrumsEnabled(event.target.checked)
                            }
                          />
                          Supporter drums
                        </label>
                      )}
                      <div className="st-audio-cues">
                        {anthemSource && (
                          <button
                            type="button"
                            disabled={!soundOn}
                            onClick={() =>
                              audioRef.current?.playCue?.("anthem")
                            }
                          >
                            {cueStatuses.anthem === "on"
                              ? "Replay anthem"
                              : "Play anthem"}
                          </button>
                        )}
                        {goalSource && (
                          <button
                            type="button"
                            disabled={!soundOn}
                            onClick={() => {
                              audioRef.current?.playCue?.("goal");
                              engineRef.current?.previewStaffGoal();
                            }}
                          >
                            {cueStatuses.goal === "on"
                              ? "Replay goal"
                              : "Goal reaction"}
                          </button>
                        )}
                      </div>
                      {(cueStatuses.anthem === "error" ||
                        cueStatuses.goal === "error") && (
                        <p className="st-audio-error">
                          A sound cue could not play. Try again.
                        </p>
                      )}
                    </>
                  )}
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
                        ? soundscapeMode
                          ? "Matchday sound on"
                          : "Playing recording"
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
          {pitchside && !staticMode && !inspectionView && (
            <div
              className="st-pitch-walk"
              ref={walkControlsRef}
              tabIndex={0}
              role="group"
              aria-label="Pitchside navigation"
              data-dugout={dugoutAccess.team !== null}
              data-seated={dugoutAccess.seat !== null}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget))
                  engineRef.current?.stopWalking();
              }}
              onKeyDown={(event) => {
                if (event.target instanceof HTMLSelectElement) return;
                if (event.key === "Escape" && dugoutAccess.seat !== null) {
                  event.preventDefault();
                  engineRef.current?.standDugout();
                  return;
                }
                const directions: Record<string, PitchsideDirection> = {
                  w: "forward",
                  s: "back",
                  a: "left",
                  d: "right",
                };
                const direction = directions[event.key.toLowerCase()];
                if (direction) {
                  event.preventDefault();
                  if (!event.repeat) engineRef.current?.walk(direction);
                  engineRef.current?.walk(direction, true);
                }
                const look: Record<string, CameraAction> = {
                  ArrowUp: "up",
                  ArrowDown: "down",
                  ArrowLeft: "left",
                  ArrowRight: "right",
                };
                if (look[event.key]) {
                  event.preventDefault();
                  engineRef.current?.adjustCamera(look[event.key]!);
                }
              }}
              onKeyUp={(event) => {
                const direction = (
                  { w: "forward", s: "back", a: "left", d: "right" } as Record<
                    string,
                    PitchsideDirection
                  >
                )[event.key.toLowerCase()];
                if (direction) engineRef.current?.walk(direction, false);
              }}
            >
              {dugoutAccess.team !== null && (
                <div
                  className="st-dugout-control"
                  data-seated={dugoutAccess.seat !== null}
                >
                  <div className="st-dugout-head">
                    <strong aria-live="polite">
                      {dugoutAccess.team === 0 ? "Home" : "Away"} dugout
                      {dugoutAccess.seat !== null
                        ? ` · Seat ${String(dugoutAccess.seat + 1).padStart(2, "0")}`
                        : ""}
                    </strong>
                    {dugoutAccess.seat !== null ? (
                      <button
                        ref={standButtonRef}
                        type="button"
                        className="st-dugout-action"
                        disabled={dugoutAccess.busy}
                        onClick={() => {
                          engineRef.current?.standDugout();
                          walkControlsRef.current?.focus({
                            preventScroll: true,
                          });
                        }}
                      >
                        Stand up
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="st-dugout-action"
                        disabled={dugoutAccess.busy}
                        onClick={() => {
                          engineRef.current?.exitDugout();
                          walkControlsRef.current?.focus({
                            preventScroll: true,
                          });
                        }}
                      >
                        Exit dugout
                      </button>
                    )}
                  </div>
                  {dugoutAccess.seat === null ? (
                    <>
                      <label className="st-dugout-select">
                        <span>
                          {displayedAtmosphere.matchActivity
                            ? "Choose an open seat or tap a chair"
                            : "Choose a seat or tap a chair"}
                        </span>
                        <select
                          defaultValue=""
                          aria-label="Choose a dugout seat"
                          disabled={dugoutAccess.busy}
                          onChange={(event) => {
                            if (event.target.value !== "")
                              engineRef.current?.sitDugout(
                                Number(event.target.value),
                              );
                            event.currentTarget.value = "";
                          }}
                        >
                          <option value="" disabled>
                            Select seat
                          </option>
                          {Array.from(
                            { length: DUGOUT_LAYOUT.seats },
                            (_, i) => (
                              <option
                                key={i}
                                value={i}
                                disabled={staffSeatTaken(
                                  i,
                                  displayedAtmosphere.matchActivity,
                                )}
                              >
                                Seat {String(i + 1).padStart(2, "0")}
                                {staffSeatTaken(
                                  i,
                                  displayedAtmosphere.matchActivity,
                                )
                                  ? " · Occupied"
                                  : ""}
                              </option>
                            ),
                          )}
                        </select>
                      </label>
                    </>
                  ) : (
                    <p>
                      {dugoutAccess.busy
                        ? "Taking your seat…"
                        : "Drag to look around. Stand up to walk again."}
                    </p>
                  )}
                </div>
              )}
              <div style={{ display: "grid", gap: 8 }}>
                <label>
                  Viewpoint
                  <select
                    defaultValue=""
                    onChange={(event) => {
                      if (event.target.value)
                        engineRef.current?.goPitchside(
                          event.target.value as PitchsideStop,
                        );
                      event.currentTarget.value = "";
                    }}
                  >
                    <option value="" disabled>
                      Jump to location
                    </option>
                    <option value="halfway">Halfway line</option>
                    <option value="home">Home dugout</option>
                    <option value="away">Away dugout</option>
                    {appearance === "daylight" &&
                      displayedAtmosphere.matchActivity && (
                        <>
                          <option value="broadcast-detail">
                            Broadcast camera close-up
                          </option>
                          <option value="broadcast-opposite">
                            Opposite broadcast camera
                          </option>
                          <option value="photographer-detail">
                            Sports photographers close-up
                          </option>
                          <option value="photographer-opposite">
                            Opposite photographer area
                          </option>
                        </>
                      )}
                    <option value="coach-detail">Home coach close-up</option>
                    {coachAsset &&
                      displayedAtmosphere.matchActivity &&
                      appearance === "daylight" && (
                        <>
                          <option value="coach-portrait">
                            Home coach portrait
                          </option>
                          <option value="away-coach-portrait">
                            Away coach portrait
                          </option>
                          <option value="home-assistant">
                            Home assistant coach
                          </option>
                          <option value="away-assistant">
                            Away assistant coach
                          </option>
                        </>
                      )}
                    <option value="home-detail">Home bench close-up</option>
                    <option value="away-detail">Away bench close-up</option>
                    {appearance === "daylight" && (
                      <>
                        <option value="home-inside">Enter home dugout</option>
                        <option value="away-inside">Enter away dugout</option>
                      </>
                    )}
                    <option value="led-detail">LED boards close-up</option>
                    <option value="opposite">Opposite touchline</option>
                    <option value="end">Near corner</option>
                  </select>
                </label>
                {dugoutAccess.seat === null && (
                  <p>
                    {dugoutAccess.team !== null
                      ? "Walk along the front aisle or choose a seat."
                      : "Drag to look around. Click the view for WASD and arrow keys, or hold the movement buttons."}
                  </p>
                )}
              </div>
              {dugoutAccess.seat === null && (
                <div className="st-pitch-pad">
                  {(
                    [
                      ["forward", "↑", "Move forward", 2],
                      ["left", "←", "Strafe left", 1],
                      ["back", "↓", "Move backward", 2],
                      ["right", "→", "Strafe right", 3],
                    ] as const
                  ).map(([direction, symbol, label, column]) => (
                    <button
                      key={direction}
                      type="button"
                      aria-label={label}
                      disabled={dugoutAccess.busy}
                      style={{ gridColumn: column }}
                      onPointerDown={(event) => {
                        if (event.button !== 0) return;
                        event.currentTarget.setPointerCapture(event.pointerId);
                        engineRef.current?.walk(direction);
                        engineRef.current?.walk(direction, true);
                      }}
                      onPointerUp={() =>
                        engineRef.current?.walk(direction, false)
                      }
                      onPointerCancel={() =>
                        engineRef.current?.walk(direction, false)
                      }
                      onLostPointerCapture={() =>
                        engineRef.current?.walk(direction, false)
                      }
                      onClick={(event) => {
                        if (event.detail === 0)
                          engineRef.current?.walk(direction);
                      }}
                    >
                      {symbol}
                    </button>
                  ))}
                </div>
              )}
            </div>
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
                  {pitchside
                    ? "Look in any direction or reset to halfway"
                    : `${stage === "view" ? "Drag to look around" : "Drag to orbit"} · Scroll or pinch to zoom`}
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
                  )
                    .filter(
                      ([action]) => !pitchside || !action.startsWith("zoom"),
                    )
                    .map(([action, symbol, label]) => (
                      <button
                        key={action}
                        type="button"
                        aria-label={label}
                        title={label}
                        className={
                          action === "reset" ? "st-camera-reset" : undefined
                        }
                        style={
                          action === "down" ? { gridColumn: 2 } : undefined
                        }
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
        {!pitchside && (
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
                      {(STAND_SECTIONS[standIndex] ?? []).map(
                        (sectionNumber) => (
                          <option key={sectionNumber} value={sectionNumber}>
                            Section {sectionIdFor(ring, sectionNumber)}
                          </option>
                        ),
                      )}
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
                              onClick={() =>
                                updateSelection({ row: r, seat: c })
                              }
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
        )}
      </div>
      <p className="st-sr" aria-live="polite">
        {inspectionView
          ? `Fixed camera: ${inspectionView}`
          : pitchside
            ? "Pitchside navigation. Illustrative stadium model."
            : liveText}
      </p>
    </section>
  );
}
