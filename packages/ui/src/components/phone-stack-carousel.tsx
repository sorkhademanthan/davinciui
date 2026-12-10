"use client";

/**
 * PhoneStackCarousel
 * -----------------------------------------------------------------------------
 * A centred smartphone surrounded by a continuously stacked ring of media
 * cards. The phone never moves: only the media inside its display and the
 * cards behind it travel along one continuous virtual position (`progress`).
 * Each card's transform, scale, opacity, brightness, and stacking order are
 * derived from its signed distance to that position every frame, so drag,
 * wheel, keyboard, click, and autoplay all share one animation engine.
 *
 * Geometry is calibrated against the reference composition in container
 * units: `--u` fits the stage, the phone is 40.0168u x 82u, side
 * cards are 32.0128u x 65.6u scaled by `1 - cardDepth * |d|`, the first
 * neighbour step is wider than the outer steps, and cards fade out between
 * depth 3 and 4 behind an 11% edge mask.
 *
 * The phone screen crossfades between the two slides bracketing the
 * position. The incoming layer shrinks from a 1.22x zoom while a wavy
 * liquid clip-path polygon expands from its entry edge; the outgoing layer
 * settles at 0.93x. `transition="fade"` (and reduced motion) swaps the
 * liquid reveal for a plain crossfade.
 *
 * Usage
 *   <PhoneStackCarousel slides={slides} />
 *   Drag, swipe, wheel, arrow keys, or click a side card to navigate.
 *   Clicking the phone opens the active slide's `href`, when set.
 */

import * as React from "react";
import {
  animate,
  useMotionValue,
  useMotionValueEvent,
  type AnimationPlaybackControls,
} from "framer-motion";

/* =============================================================================
 * 1. TYPES
 * ===========================================================================*/

export type PhoneFinish = "obsidian" | "graphite" | "ink" | "silver";

export type PhoneStackTransition = "liquid" | "fade";

export type PhoneStackSideVideoMode = "play" | "paused" | "poster";

export interface PhoneStackSlide {
  id: string;
  type: "image" | "video";
  src: string;
  alt?: string;
  poster?: string;
  href?: string;
  openInNewTab?: boolean;
  objectFit?: "cover" | "contain";
  objectPosition?: string;
}

export interface PhoneStackCarouselProps {
  slides: PhoneStackSlide[];
  className?: string;
  ariaLabel?: string;
  /** Slide that starts inside the phone. Clamped into range. */
  initialIndex?: number;

  /** Metallic frame finish. `graphite` matches the reference frame. */
  phoneFinish?: PhoneFinish;
  /** Explicit phone width in px. Overrides the container-fitted size. */
  phoneWidth?: number;
  /** Explicit phone height in px. Overrides the container-fitted size. */
  phoneHeight?: number;

  /** Side card width in px at the fitted scale. Defaults to 32.0128u. */
  cardWidth?: number;
  /** Side card height in px at the fitted scale. Defaults to 65.6u. */
  cardHeight?: number;
  /**
   * Multiplier applied to the side card size (both width and height).
   * `1` matches the reference composition. Default 1.
   */
  cardScale?: number;
  /**
   * Fraction of each card overlapped by its nearer neighbour, 0..0.9.
   * The outer step is `cardWidth * (1 - cardOverlap)`. Default 0.2325.
   */
  cardOverlap?: number;
  /** Scale lost per depth level. Default 0.08 (1, 0.92, 0.84, ...). */
  cardDepth?: number;
  /** Card corner radius in px at the reference scale. Default 22. */
  cardRadius?: number;
  /** Fully-visible cards per side before the edge fade. Default 3. */
  visibleSideCards?: number;
  /** Brightness of side cards relative to the phone media. Default 1. */
  sideCardBrightness?: number;

  /** Automatic playback. Defaults to true (off under reduced motion). */
  autoplay?: boolean;
  /** Milliseconds between automatic steps. Default 3500. */
  autoplayInterval?: number;
  pauseOnHover?: boolean;

  draggable?: boolean;
  swipeable?: boolean;
  /** Consume wheel/trackpad deltas over the stage. Default true. */
  wheelNavigation?: boolean;
  keyboardNavigation?: boolean;

  /** Wrap around at both ends. When false, ends resist and clamp. */
  loop?: boolean;

  transition?: PhoneStackTransition;
  /**
   * When set, navigation uses a tween of this many milliseconds instead of
   * the spring, for callers that prefer a fixed duration.
   */
  transitionDuration?: number;
  springStiffness?: number;
  springDamping?: number;
  springMass?: number;

  /**
   * `play` plays visible side videos, `paused` shows their first frame,
   * `poster` shows the poster image. The phone video always plays.
   */
  sideVideoMode?: PhoneStackSideVideoMode;

  /** Stage background. Defaults to transparent. */
  backgroundColor?: string;
  showDotGrid?: boolean;
  /** Dot diameter in px. Default 2 (1px radius at the reference scale). */
  dotGridSize?: number;
  /** Dot spacing in px. Default 22. */
  dotGridSpacing?: number;
  /** Dot opacity, 0..1. Default 0.07. */
  dotGridOpacity?: number;
  showHalo?: boolean;
  haloColor?: string;
  /** Halo peak opacity, 0..1. Default 0.14. */
  haloIntensity?: number;
  edgeFade?: boolean;
  /** Edge fade width as a percentage of the stage width. Default 11. */
  edgeFadeWidth?: number;

  /** Global shadow strength multiplier, 0..2. Default 1. */
  shadowIntensity?: number;

  introAnimation?: boolean;
  respectReducedMotion?: boolean;

  onSlideChange?: (index: number) => void;
}

/* =============================================================================
 * 2. CONSTANTS (container units, calibrated against the reference)
 * ===========================================================================*/

export const PHONE_WIDTH_U = 40.0168;
export const PHONE_HEIGHT_U = 85;
export const PHONE_RADIUS_U = 6.8828;
export const CARD_WIDTH_U = 32.0128;
export const CARD_HEIGHT_U = 65.6;
const CARD_RADIUS_U = 22 / 9; // 22px at the u=9px reference viewport
const DISPLAY_ASPECT = (PHONE_WIDTH_U - 4.0016) / (PHONE_HEIGHT_U - 4.0016);

const DEFAULT_CARD_OVERLAP = 0.2325; // outer step 24.57u at the default size
const DEFAULT_CARD_DEPTH = 0.08;
const FIRST_OVERLAP_U = 5.13; // first-step inset behind the phone, at cardW 32.0128u
const DRAG_SLOP_PX = 6;
const RELEASE_VELOCITY_MS = 100;
const WHEEL_SNAP_MS = 140;
const AUTOPLAY_PAUSE_MS = 2000;
const MAX_DOM_SLOTS = 96;

interface FinishSpec {
  shell: string;
  edge: string;
  button: string;
  bezelOuter: string;
  bezelInner: string;
  slit: string;
}

const FINISHES: Record<PhoneFinish, FinishSpec> = {
  obsidian: {
    shell:
      "linear-gradient(142deg, #060607 0%, #26282c 14%, #0c0d10 34%, #1d1f24 58%, #08090b 80%, #030304 100%)",
    edge: "rgba(255,255,255,0.18)",
    button: "linear-gradient(90deg, #0a0a0c, #2c2f36 45%, #101216)",
    bezelOuter: "#050506",
    bezelInner: "linear-gradient(180deg, #0a0a0c, #020203)",
    slit: "rgba(0,0,0,0.5)",
  },
  graphite: {
    shell:
      "linear-gradient(142deg, #0f131c 0%, #4a5568 14%, #1d2331 34%, #3a4459 58%, #171c28 80%, #080a0f 100%)",
    edge: "rgba(255,255,255,0.26)",
    button: "linear-gradient(90deg, #181d29, #465067 45%, #20263a)",
    bezelOuter: "#05070a",
    bezelInner: "linear-gradient(180deg, #0a0a0c, #020203)",
    slit: "rgba(0,0,0,0.38)",
  },
  ink: {
    shell:
      "linear-gradient(142deg, #050b18 0%, #16294d 14%, #081226 34%, #12223f 58%, #050a16 80%, #02040a 100%)",
    edge: "rgba(160,190,255,0.22)",
    button: "linear-gradient(90deg, #071224, #1d3a66 45%, #0a1830)",
    bezelOuter: "#04070d",
    bezelInner: "linear-gradient(180deg, #070b14, #02040a)",
    slit: "rgba(0,0,0,0.45)",
  },
  silver: {
    shell:
      "linear-gradient(142deg, #9aa0a8 0%, #e8eaed 14%, #b9bec6 34%, #dfe3e8 58%, #9aa0a8 80%, #6f757e 100%)",
    edge: "rgba(255,255,255,0.65)",
    button: "linear-gradient(90deg, #8b9099, #d7dbe0 45%, #7d838d)",
    bezelOuter: "#0a0a0c",
    bezelInner: "linear-gradient(180deg, #0a0a0c, #020203)",
    slit: "rgba(0,0,0,0.3)",
  },
};

/* =============================================================================
 * 3. MATH (exported pure helpers)
 * ===========================================================================*/

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const numberOr = (value: unknown, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export function wrapSignedDistance(value: number, period: number): number {
  if (!Number.isFinite(value) || period <= 0) return 0;
  let wrapped = ((value % period) + period) % period;
  if (wrapped >= period / 2) wrapped -= period;
  return wrapped;
}

export interface PhoneStackLayoutParams {
  phoneWidthU: number;
  cardWidthU: number;
  cardOverlap: number;
  cardDepth: number;
  visibleSideCards: number;
  sideCardBrightness: number;
}

export interface PhoneStackLayoutResult {
  xU: number;
  scale: number;
  opacity: number;
  brightness: number;
  zIndex: number;
}

export function computePhoneStackLayout(
  d: number,
  p: PhoneStackLayoutParams,
): PhoneStackLayoutResult {
  const a = Math.abs(d);
  const s = d < 0 ? -1 : 1;
  const scaleAt1 = Math.max(0.35, 1 - p.cardDepth);
  const firstStepU =
    p.phoneWidthU / 2 +
    (p.cardWidthU * scaleAt1) / 2 -
    FIRST_OVERLAP_U * (p.cardWidthU / CARD_WIDTH_U);
  const stepU = p.cardWidthU * (1 - clamp(p.cardOverlap, 0, 0.9));
  const xU = s * (a < 1 ? a * firstStepU : firstStepU + (a - 1) * stepU);
  const scale = clamp(1 - p.cardDepth * a, 0.35, 1);
  const fadeStart = Math.max(0, p.visibleSideCards);
  const opacity = clamp(fadeStart + 1 - a, 0, 1);
  const brightness =
    1 + (p.sideCardBrightness - 1) * Math.min(a, 1);
  return {
    xU,
    scale,
    opacity,
    brightness,
    zIndex: 300 - Math.round(a * 10),
  };
}

/** Phone-layer zoom for a slide at signed distance `d` (|d| <= 1). */
export function phoneLayerScale(d: number): number {
  const c = clamp(d, -1, 1);
  return c < 0 ? 1 + 0.07 * c : 1 + 0.22 * c;
}

/**
 * Wavy circular clip-path polygon for the liquid reveal. `t` runs 0 (nothing
 * revealed) to 1 (fully revealed); the blob grows from the entry edge.
 */
export function liquidClipPath(
  t: number,
  side: "left" | "right",
  phase = 0,
): string {
  const te = clamp(t, 0, 1);
  const eased = Math.pow(te, 0.7);
  const cx = side === "right" ? 108 : -8;
  const cy = 50;
  const rx = 190 * eased;
  const ry = rx * DISPLAY_ASPECT;
  const points: string[] = [];
  const steps = 26;
  for (let i = 0; i < steps; i += 1) {
    const angle = (i / steps) * Math.PI * 2;
    const wobble =
      1 +
      0.045 * Math.sin(3 * angle + phase) +
      0.025 * Math.sin(7 * angle + phase * 2.3);
    const x = cx + Math.cos(angle) * rx * wobble;
    const y = cy + Math.sin(angle) * ry * wobble;
    points.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`);
  }
  return `polygon(${points.join(", ")})`;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = React.useState(
    () =>
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  React.useEffect(() => {
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia !== "function" ||
      typeof window === "undefined"
    )
      return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = (): void => setReduced(query.matches);
    apply();
    query.addEventListener?.("change", apply);
    return () => query.removeEventListener?.("change", apply);
  }, []);

  return reduced;
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

const slidesKey = (slides: PhoneStackSlide[] | undefined): string =>
  (slides ?? [])
    .map(
      (s) =>
        `${s.id}:${s.type}:${s.src}:${s.poster ?? ""}:${s.href ?? ""}:${s.alt ?? ""}`,
    )
    .join("|");

const placeholderGradient = (index: number): string => {
  const hue = (index * 47 + 210) % 360;
  return `linear-gradient(135deg, hsl(${hue} 45% 62%), hsl(${(hue + 40) % 360} 50% 30%))`;
};

/** Default demo slides, also used by the docs preview. */
export const PHONE_STACK_DEFAULT_SLIDES: PhoneStackSlide[] = [
  { id: "prism", type: "image", src: "/images/spiral-3d-slider/prism-portrait.webp", alt: "Prism portrait" },
  { id: "visor", type: "image", src: "/images/spiral-3d-slider/visor-portrait.webp", alt: "Visor portrait" },
  { id: "blue-profile", type: "image", src: "/images/spiral-3d-slider/blue-profile.webp", alt: "Blue profile portrait" },
  { id: "red-echo", type: "image", src: "/images/spiral-3d-slider/red-echo.webp", alt: "Red echo portrait" },
  { id: "orange-haze", type: "image", src: "/images/spiral-3d-slider/orange-haze.webp", alt: "Orange haze" },
  { id: "teal-echo", type: "image", src: "/images/spiral-3d-slider/teal-echo.webp", alt: "Teal echo portrait" },
  { id: "crimson", type: "image", src: "/images/spiral-3d-slider/crimson-profile.webp", alt: "Crimson profile" },
  { id: "camera", type: "image", src: "/images/spiral-3d-slider/camera-reflection.webp", alt: "Camera reflection" },
];

/* =============================================================================
 * 4. COMPONENT
 * ===========================================================================*/

export function PhoneStackCarousel(rawProps: PhoneStackCarouselProps) {
  const props = rawProps;
  const propsRef = React.useRef(props);
  React.useEffect(() => {
    propsRef.current = props;
  });

  const osReduced = usePrefersReducedMotion();
  const reducedMotion = osReduced && props.respectReducedMotion !== false;
  const reduceRef = React.useRef(reducedMotion);
  reduceRef.current = reducedMotion;

  const key = React.useMemo(() => slidesKey(props.slides), [props.slides]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const slides = React.useMemo(() => props.slides ?? [], [key]);
  const n = slides.length;
  const loop = props.loop !== false && n > 1;

  const visibleSide = clamp(
    Math.round(numberOr(props.visibleSideCards, 3)),
    0,
    6,
  );
  // DOM slot count: one copy per slide, repeated only when the ring is
  // shorter than the visible window so neighbours always fill the stack.
  const slotCount = React.useMemo(() => {
    if (n === 0) return 0;
    const need = visibleSide * 2 + 1;
    if (n >= need) return Math.min(n, MAX_DOM_SLOTS);
    const copies = Math.ceil(need / n);
    return Math.min(n * copies, MAX_DOM_SLOTS);
  }, [n, visibleSide]);

  const initial = n === 0 ? 0 : clamp(Math.round(numberOr(props.initialIndex, 0)), 0, n - 1);

  const rootRef = React.useRef<HTMLDivElement>(null);
  const innerRef = React.useRef<HTMLDivElement>(null);
  const phoneRef = React.useRef<HTMLDivElement>(null);
  const dragLayerRef = React.useRef<HTMLDivElement>(null);
  const cardRefs = React.useRef<Array<HTMLDivElement | null>>([]);
  const cardMediaRefs = React.useRef<Array<HTMLElement | null>>([]);
  const phoneLayerRefs = React.useRef(new Map<number, HTMLDivElement>());
  const phoneMediaRefs = React.useRef(new Map<number, HTMLElement>());
  const uPxRef = React.useRef(9);
  const [uPx, setUPx] = React.useState(9);
  const slidesRef = React.useRef(slides);
  slidesRef.current = slides;
  const slidesRefCount = React.useRef(n);
  slidesRefCount.current = n;
  const loopRef = React.useRef(loop);
  loopRef.current = loop;
  const slotCountRef = React.useRef(slotCount);
  slotCountRef.current = slotCount;
  const inViewRef = React.useRef(true);
  const hoveredRef = React.useRef(false);
  const draggingRef = React.useRef(false);
  const interactionUntilRef = React.useRef(0);
  const wheelSnapRef = React.useRef<number | null>(null);
  const animationRef = React.useRef<AnimationPlaybackControls | null>(null);
  const introControlsRef = React.useRef<AnimationPlaybackControls | null>(null);
  const dragState = React.useRef<{
    pointerId: number;
    downX: number;
    downY: number;
    lastX: number;
    lastTime: number;
    samples: Array<{ t: number; x: number }>;
  } | null>(null);

  const progress = useMotionValue(initial);
  const intro = useMotionValue(reducedMotion || props.introAnimation === false ? 1 : 0);
  const [activeIndex, setActiveIndex] = React.useState(initial);
  const activeRef = React.useRef(initial);
  const notifiedRef = React.useRef(-1);
  const [userPaused, setUserPaused] = React.useState(false);
  const userPausedRef = React.useRef(false);
  userPausedRef.current = userPaused;

  const noteInteraction = (): void => {
    interactionUntilRef.current = performance.now() + AUTOPLAY_PAUSE_MS;
  };

  const stopAnimation = (): void => {
    animationRef.current?.stop();
  };

  /** Container-unit params derived from the current props and fitted unit. */
  const layoutParams = React.useCallback((): PhoneStackLayoutParams => {
    const cfg = propsRef.current;
    const u = Math.max(0.1, uPxRef.current);
    const cardScale = clamp(numberOr(cfg.cardScale, 1), 0.5, 2);
    const phoneWidthU =
      cfg.phoneWidth !== undefined && cfg.phoneHeight !== undefined
        ? cfg.phoneWidth / (cfg.phoneHeight / PHONE_HEIGHT_U)
        : PHONE_WIDTH_U;
    return {
      phoneWidthU,
      cardWidthU:
        cfg.cardWidth !== undefined
          ? cfg.cardWidth / u
          : CARD_WIDTH_U * cardScale,
      cardOverlap: clamp(numberOr(cfg.cardOverlap, DEFAULT_CARD_OVERLAP), 0, 0.9),
      cardDepth: clamp(numberOr(cfg.cardDepth, DEFAULT_CARD_DEPTH), 0, 0.5),
      visibleSideCards: clamp(
        Math.round(numberOr(cfg.visibleSideCards, 3)),
        0,
        6,
      ),
      sideCardBrightness: clamp(
        numberOr(cfg.sideCardBrightness, 1),
        0.2,
        1.5,
      ),
    };
  }, []);

  const fitU = React.useCallback((): number => {
    const root = rootRef.current;
    if (!root) return uPxRef.current;
    const rect = root.getBoundingClientRect();
    const cfg = propsRef.current;
    if (cfg.phoneHeight !== undefined && cfg.phoneHeight > 0)
      return cfg.phoneHeight / PHONE_HEIGHT_U;
    if (cfg.phoneWidth !== undefined && cfg.phoneWidth > 0)
      return cfg.phoneWidth / PHONE_WIDTH_U;
    return Math.max(
      0.1,
      // Keep the portrait fit. On wide stages the default 182u stack
      // spans 93.5% of the width, with room above and below the phone.
      Math.min(rect.height / 100, rect.width * 0.0195),
      Math.min(rect.height * 0.01164, rect.width * 0.00515),
    );
  }, []);

  const firstStepPx = React.useCallback((): number => {
    const p = layoutParams();
    const scaleAt1 = Math.max(0.35, 1 - p.cardDepth);
    const firstU =
      p.phoneWidthU / 2 +
      (p.cardWidthU * scaleAt1) / 2 -
      FIRST_OVERLAP_U * (p.cardWidthU / CARD_WIDTH_U);
    return Math.max(1, firstU * uPxRef.current);
  }, [layoutParams]);

  const slideOf = React.useCallback(
    (virtualIndex: number): number => {
      if (n === 0) return 0;
      return ((virtualIndex % n) + n) % n;
    },
    [n],
  );

  const applyPhone = React.useCallback(
    (value: number): void => {
      const cfg = propsRef.current;
      const count = slidesRefCount.current;
      if (count === 0) return;
      const reduced = reduceRef.current;
      const fade = reduced || cfg.transition === "fade";
      let vFloor = Math.floor(value);
      let vCeil = Math.ceil(value);
      if (!loopRef.current) {
        vFloor = clamp(vFloor, 0, count - 1);
        vCeil = clamp(vCeil, 0, count - 1);
      }
      const incomingV = incomingVirtual(value, count, loopRef.current);
      const entries =
        vFloor === vCeil
          ? [{ v: vFloor, d: vFloor - value }]
          : [
              { v: vFloor, d: vFloor - value },
              { v: vCeil, d: vCeil - value },
            ];
      const pairSlides = new Set(entries.map((e) => slideOf(e.v)));
      for (const [idx, el] of phoneLayerRefs.current) {
        if (!pairSlides.has(idx)) el.style.opacity = "0";
      }
      for (const { v, d } of entries) {
        const slideIndex = slideOf(v);
        const layer = phoneLayerRefs.current.get(slideIndex);
        if (!layer) continue;
        const isIncoming = v === incomingV;
        const scale = fade ? 1 : phoneLayerScale(d);
        layer.style.transform = `scale(${scale.toFixed(4)})`;
        layer.style.opacity = fade
          ? String(clamp(1 - Math.abs(d), 0, 1))
          : "1";
        layer.style.zIndex = isIncoming ? "2" : "1";
        if (!fade && isIncoming && Math.abs(d) > 0.001) {
          layer.style.clipPath = liquidClipPath(
            1 - Math.abs(d),
            d > 0 ? "right" : "left",
            slideIndex * 1.7,
          );
        } else {
          layer.style.clipPath = "";
        }
        const media = phoneMediaRefs.current.get(slideIndex);
        if (media && media.tagName === "VIDEO") {
          const want =
            inViewRef.current &&
            !document.hidden &&
            (isIncoming || Math.abs(d) < 1);
          syncVideo(media as HTMLVideoElement, want);
        }
      }
    },
    [slideOf],
  );

  const applyLayout = React.useCallback(
    (value: number): void => {
      const cfg = propsRef.current;
      const p = layoutParams();
      const u = Math.max(0.1, uPxRef.current);
      const cardWU = p.cardWidthU;
      const cardScale = clamp(numberOr(cfg.cardScale, 1), 0.5, 2);
      const cardHU =
        cfg.cardHeight !== undefined
          ? cfg.cardHeight / u
          : CARD_HEIGHT_U * cardScale;
      const radiusU =
        cfg.cardRadius !== undefined
          ? cfg.cardRadius / u
          : CARD_RADIUS_U * (cardWU / CARD_WIDTH_U);
      const shadowI = clamp(numberOr(cfg.shadowIntensity, 1), 0, 2);
      const introT = intro.get();
      const count = cardRefs.current.length;
      const period = loopRef.current ? count : 0;

      for (let i = 0; i < count; i += 1) {
        const el = cardRefs.current[i];
        if (!el) continue;
        const d = period > 0 ? wrapSignedDistance(i - value, period) : i - value;
        const a = Math.abs(d);
        const layout = computePhoneStackLayout(d, p);
        const visible = a <= p.visibleSideCards + 1.05;
        el.style.visibility = visible ? "visible" : "hidden";
        el.style.width = `calc(var(--u) * ${cardWU.toFixed(4)})`;
        el.style.height = `calc(var(--u) * ${cardHU.toFixed(4)})`;
        el.style.marginLeft = `calc(var(--u) * ${(-cardWU / 2).toFixed(4)})`;
        el.style.marginTop = `calc(var(--u) * ${(-cardHU / 2).toFixed(4)})`;
        const yU = (1 - introT) * 3;
        el.style.transform = `translate3d(calc(var(--u) * ${layout.xU.toFixed(4)}), calc(var(--u) * ${yU.toFixed(4)}), 0) scale(${(
          layout.scale *
          (0.94 + 0.06 * introT)
        ).toFixed(4)})`;
        el.style.opacity = String(
          clamp(layout.opacity * introT, 0, 1),
        );
        el.style.zIndex = String(layout.zIndex);
        el.style.setProperty("--psc-radius", `calc(var(--u) * ${radiusU.toFixed(4)})`);
        const alpha = (1 - Math.min(a, 4) / 5) * shadowI;
        el.style.boxShadow = `0 calc(var(--u) * 2) calc(var(--u) * 5) rgb(0 0 0 / ${(
          0.5 * alpha
        ).toFixed(3)}), 0 calc(var(--u) * 4) calc(var(--u) * 9) rgb(0 0 0 / ${(
          0.28 * alpha
        ).toFixed(3)})`;
        const media = cardMediaRefs.current[i];
        if (media) {
          media.style.filter =
            Math.abs(layout.brightness - 1) > 0.001
              ? `brightness(${layout.brightness.toFixed(3)})`
              : "";
          if (media.tagName === "VIDEO") {
            const mode = cfg.sideVideoMode ?? "play";
            const want =
              mode === "play" &&
              !reduceRef.current &&
              a <= p.visibleSideCards &&
              inViewRef.current &&
              !document.hidden;
            syncVideo(media as HTMLVideoElement, want);
          }
        }
        if (a <= 0.5) el.removeAttribute("aria-hidden");
        else el.setAttribute("aria-hidden", "true");
      }

      // Phone intro drift (the phone itself never translates with slides).
      const phone = phoneRef.current;
      if (phone) {
        phone.style.opacity = String(introT);
        const yU = reducedIntroY(introT);
        phone.style.transform = `translate(-50%, -50%) translateY(calc(var(--u) * ${yU.toFixed(4)}))`;
      }

      applyPhone(value);

      // Settled-active tracking for aria, links, and the change callback.
      const slideCount = slidesRefCount.current;
      if (slideCount > 0) {
        const rounded = Math.round(value);
        const idx = slideOf(rounded);
        if (idx !== activeRef.current) {
          activeRef.current = idx;
          setActiveIndex(idx);
        }
        if (!draggingRef.current && notifiedRef.current !== idx) {
          notifiedRef.current = idx;
          propsRef.current.onSlideChange?.(idx);
        }
      }
    },
    [applyPhone, intro, layoutParams, slideOf],
  );

  useMotionValueEvent(progress, "change", applyLayout);
  useMotionValueEvent(intro, "change", () => applyLayout(progress.get()));

  useIsomorphicLayoutEffect(() => {
    applyLayout(progress.get());
  });

  const springTo = React.useCallback(
    (target: number): void => {
      const cfg = propsRef.current;
      const count = slidesRefCount.current;
      if (count === 0) return;
      let t = target;
      if (!loopRef.current) t = clamp(t, 0, count - 1);
      stopAnimation();
      if (reduceRef.current) {
        animationRef.current = animate(progress, t, {
          type: "tween",
          duration: 0.2,
          ease: "easeOut",
        });
        return;
      }
      if (cfg.transitionDuration !== undefined) {
        animationRef.current = animate(progress, t, {
          type: "tween",
          duration: clamp(cfg.transitionDuration, 50, 3000) / 1000,
          ease: [0.22, 1, 0.36, 1],
        });
        return;
      }
      animationRef.current = animate(progress, t, {
        type: "spring",
        stiffness: clamp(numberOr(cfg.springStiffness, 190), 40, 400),
        damping: clamp(numberOr(cfg.springDamping, 28), 4, 80),
        mass: clamp(numberOr(cfg.springMass, 1), 0.2, 4),
      });
    },
    [progress],
  );

  const goToSlide = React.useCallback(
    (slideIndex: number): void => {
      const count = slidesRefCount.current;
      if (count === 0) return;
      const target = clamp(Math.round(slideIndex), 0, count - 1);
      if (!loopRef.current) {
        springTo(target);
        return;
      }
      const current = Math.round(progress.get());
      const delta = wrapSignedDistance(target - slideOf(current), count);
      springTo(current + delta);
    },
    [progress, slideOf, springTo],
  );

  const stepBy = React.useCallback(
    (delta: number): void => {
      springTo(Math.round(progress.get()) + delta);
    },
    [progress, springTo],
  );

  /* ------------------------------ fit / resize ----------------------------- */

  React.useEffect(() => {
    const root = rootRef.current;
    const inner = innerRef.current;
    if (!root || !inner) return;
    const apply = (): void => {
      const u = fitU();
      uPxRef.current = u;
      inner.style.setProperty("--u", `${u.toFixed(3)}px`);
      if (Math.abs(u - uPx) > 0.25) setUPx(u);
      const params = layoutParams();
      const outer = computePhoneStackLayout(params.visibleSideCards, params);
      const extent = outer.xU + (params.cardWidthU * outer.scale) / 2;
      inner.style.setProperty("--stack-half", `${extent * u}px`);
      applyLayout(progress.get());
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(root);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    fitU, applyLayout, layoutParams, props.phoneWidth, props.phoneHeight,
    props.cardWidth, props.cardOverlap, props.cardDepth, props.visibleSideCards,
  ]);

  /* ------------------------------- visibility ------------------------------ */

  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        inViewRef.current = entries[0]?.isIntersecting ?? true;
        applyLayout(progress.get());
      },
      { threshold: 0.12 },
    );
    io.observe(root);
    const onVis = (): void => applyLayout(progress.get());
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [applyLayout, progress]);

  /* --------------------------------- intro --------------------------------- */

  React.useEffect(() => {
    if (reduceRef.current || propsRef.current.introAnimation === false) {
      intro.set(1);
      return;
    }
    introControlsRef.current = animate(intro, 1, {
      duration: 1,
      ease: [0.22, 1, 0.36, 1],
    });
    return () => {
      introControlsRef.current?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* --------------------------------- preload -------------------------------- */

  React.useEffect(() => {
    for (const slide of slides) {
      if (slide.type !== "image") continue;
      const image = new Image();
      image.src = slide.src;
      void image.decode?.().catch(() => {
        // Failures fall back to the gradient placeholder beneath.
      });
    }
  }, [slides]);

  /* ---------------------------------- wheel --------------------------------- */

  const onWheel = React.useCallback(
    (event: WheelEvent): void => {
      const cfg = propsRef.current;
      if (cfg.wheelNavigation === false) return;
      if (slidesRefCount.current <= 1) return;
      let delta =
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY;
      if (event.deltaMode === 1) delta *= 16;
      else if (event.deltaMode === 2)
        delta *= rootRef.current?.clientHeight ?? 800;
      if (!delta) return;
      event.preventDefault();
      stopAnimation();
      const raw = progress.get() - delta / firstStepPx();
      progress.set(loopRef.current ? raw : resist(raw, slidesRefCount.current));
      noteInteraction();
      if (wheelSnapRef.current !== null) window.clearTimeout(wheelSnapRef.current);
      wheelSnapRef.current = window.setTimeout(() => {
        wheelSnapRef.current = null;
        springTo(Math.round(progress.get()));
      }, WHEEL_SNAP_MS);
    },
    [firstStepPx, progress, springTo],
  );

  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root.addEventListener("wheel", onWheel, { passive: false });
    return () => root.removeEventListener("wheel", onWheel);
  }, [onWheel]);

  /* ------------------------------- drag / tap ------------------------------- */

  const openSlide = React.useCallback((slideIndex: number): void => {
    const slide = slidesRef.current[slideIndex];
    if (!slide?.href) return;
    if (slide.openInNewTab)
      window.open(slide.href, "_blank", "noopener,noreferrer");
    else window.location.assign(slide.href);
  }, []);

  const handleTap = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>): void => {
      const root = rootRef.current;
      const count = slidesRefCount.current;
      if (!root || count === 0) return;
      const rect = root.getBoundingClientRect();
      const u = Math.max(0.1, uPxRef.current);
      const p = layoutParams();
      const pointerX = event.clientX - (rect.left + rect.width / 2);
      const pointerY = event.clientY - (rect.top + rect.height / 2);
      const phoneHalfW = (p.phoneWidthU * u) / 2;
      const phoneHalfH = (PHONE_HEIGHT_U * u) / 2;
      const onPhone =
        Math.abs(pointerX) <= phoneHalfW && Math.abs(pointerY) <= phoneHalfH;
      if (onPhone) {
        openSlide(slideOf(Math.round(progress.get())));
        return;
      }
      const current = progress.get();
      let bestSlot = -1;
      let bestDistance = Number.POSITIVE_INFINITY;
      let bestD = 0;
      const period = loopRef.current ? slotCountRef.current : 0;
      for (let i = 0; i < cardRefs.current.length; i += 1) {
        const d = period > 0 ? wrapSignedDistance(i - current, period) : i - current;
        const { xU } = computePhoneStackLayout(d, p);
        const distance = Math.abs(pointerX - xU * u);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestSlot = i;
          bestD = d;
        }
      }
      if (bestSlot < 0) return;
      const slideIndex = slideOf(bestSlot);
      if (Math.abs(bestD) <= 0.5) openSlide(slideIndex);
      else goToSlide(slideIndex);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [goToSlide, layoutParams, openSlide, slideOf],
  );

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (!event.isPrimary) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const cfg = propsRef.current;
    if (event.pointerType === "mouse" && cfg.draggable === false) return;
    if (event.pointerType !== "mouse" && cfg.swipeable === false) return;
    const layer = dragLayerRef.current;
    if (!layer || slidesRefCount.current <= 1) return;
    try {
      layer.setPointerCapture(event.pointerId);
    } catch {
      // Capture can fail for synthetic events; dragging still works.
    }
    stopAnimation();
    if (wheelSnapRef.current !== null) {
      window.clearTimeout(wheelSnapRef.current);
      wheelSnapRef.current = null;
    }
    draggingRef.current = true;
    const now = performance.now();
    dragState.current = {
      pointerId: event.pointerId,
      downX: event.clientX,
      downY: event.clientY,
      lastX: event.clientX,
      lastTime: now,
      samples: [{ t: now, x: event.clientX }],
    };
    noteInteraction();
    layer.style.cursor = "grabbing";
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>): void => {
    const drag = dragState.current;
    if (!draggingRef.current || !drag || event.pointerId !== drag.pointerId)
      return;
    const now = performance.now();
    const dx = event.clientX - drag.lastX;
    const raw = progress.get() - dx / firstStepPx();
    progress.set(loopRef.current ? raw : resist(raw, slidesRefCount.current));
    drag.samples.push({ t: now, x: event.clientX });
    while (
      drag.samples.length > 2 &&
      drag.samples[0]!.t < now - RELEASE_VELOCITY_MS
    ) {
      drag.samples.shift();
    }
    drag.lastX = event.clientX;
    drag.lastTime = now;
    noteInteraction();
  };

  const finishDrag = (
    event: React.PointerEvent<HTMLDivElement>,
    cancelled: boolean,
  ): void => {
    const drag = dragState.current;
    if (!draggingRef.current || !drag || event.pointerId !== drag.pointerId)
      return;
    const layer = dragLayerRef.current;
    try {
      if (layer?.hasPointerCapture(event.pointerId))
        layer.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore capture edge cases.
    }
    draggingRef.current = false;
    dragState.current = null;
    if (layer) layer.style.cursor = "grab";
    noteInteraction();

    const wasTap =
      !cancelled &&
      Math.hypot(event.clientX - drag.downX, event.clientY - drag.downY) <
        DRAG_SLOP_PX;
    if (wasTap) {
      handleTap(event);
      return;
    }
    if (cancelled) {
      springTo(Math.round(progress.get()));
      return;
    }
    const samples = drag.samples;
    let velocitySlots = 0;
    if (samples.length >= 2) {
      const first = samples[0]!;
      const last = samples[samples.length - 1]!;
      const elapsed = Math.max(0.001, (last.t - first.t) / 1000);
      velocitySlots = (last.x - first.x) / elapsed / firstStepPx();
    }
    if (performance.now() - drag.lastTime > RELEASE_VELOCITY_MS)
      velocitySlots = 0;
    const current = progress.get();
    const target = clamp(
      Math.round(current - velocitySlots * 0.18),
      current - 6,
      current + 6,
    );
    springTo(target);
  };

  /* -------------------------------- keyboard -------------------------------- */

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const cfg = propsRef.current;
    if (cfg.keyboardNavigation === false) return;
    if (slidesRefCount.current === 0) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      stepBy(1);
      noteInteraction();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepBy(-1);
      noteInteraction();
    } else if (event.key === "Home") {
      event.preventDefault();
      goToSlide(0);
      noteInteraction();
    } else if (event.key === "End") {
      event.preventDefault();
      goToSlide(slidesRefCount.current - 1);
      noteInteraction();
    } else if (event.key === "Enter") {
      openSlide(activeRef.current);
    }
  };

  /* -------------------------------- autoplay -------------------------------- */

  React.useEffect(() => {
    if (props.autoplay === false || reducedMotion || n <= 1) return;
    const intervalMs = clamp(
      numberOr(props.autoplayInterval, 3500),
      1200,
      20000,
    );
    const id = window.setInterval(() => {
      if (userPausedRef.current || draggingRef.current) return;
      if (propsRef.current.pauseOnHover !== false && hoveredRef.current) return;
      if (document.hidden || !inViewRef.current) return;
      if (performance.now() < interactionUntilRef.current) return;
      if (!loopRef.current) {
        const current = Math.round(progress.get());
        if (current >= slidesRefCount.current - 1) {
          springTo(0);
          return;
        }
      }
      stepBy(1);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [props.autoplay, props.autoplayInterval, reducedMotion, n, progress, springTo, stepBy]);

  /* --------------------------------- cleanup -------------------------------- */

  React.useEffect(
    () => () => {
      animationRef.current?.stop();
      introControlsRef.current?.stop();
      if (wheelSnapRef.current !== null)
        window.clearTimeout(wheelSnapRef.current);
    },
    [],
  );

  /* ---------------------------------- render -------------------------------- */

  const finish = FINISHES[props.phoneFinish ?? "graphite"];
  const cardScaleFactor = clamp(numberOr(props.cardScale, 1), 0.5, 2);
  const cardWU =
    props.cardWidth !== undefined
      ? props.cardWidth / Math.max(0.1, uPx)
      : CARD_WIDTH_U * cardScaleFactor;
  const cardHU =
    props.cardHeight !== undefined
      ? props.cardHeight / Math.max(0.1, uPx)
      : CARD_HEIGHT_U * cardScaleFactor;
  const radiusU =
    props.cardRadius !== undefined
      ? props.cardRadius / Math.max(0.1, uPx)
      : CARD_RADIUS_U * (cardWU / CARD_WIDTH_U);
  const phoneWU =
    props.phoneWidth !== undefined && props.phoneHeight !== undefined
      ? props.phoneWidth / (props.phoneHeight / PHONE_HEIGHT_U)
      : PHONE_WIDTH_U;
  const dotOpacity = clamp(numberOr(props.dotGridOpacity, 0.07), 0, 1);
  const dotSize = Math.max(0.5, numberOr(props.dotGridSize, 2));
  const dotSpacing = Math.max(4, numberOr(props.dotGridSpacing, 22));
  const haloIntensity = clamp(numberOr(props.haloIntensity, 0.14), 0, 1);
  const edgeW = clamp(numberOr(props.edgeFadeWidth, 11), 0, 40);
  // Leave 25% opacity at the outer card edge. When the stack extends
  // beyond the viewport, fade at the visible boundary instead.
  const inset = `max(0px, calc(50% - var(--stack-half, 50%) - ${edgeW / 4}%))`;
  const edgeMask = props.edgeFade === false || !edgeW
    ? undefined
    : `linear-gradient(90deg, transparent ${inset}, #000 min(50%, calc(${inset} + ${edgeW}%)), #000 max(50%, calc(100% - ${inset} - ${edgeW}%)), transparent calc(100% - ${inset}))`;
  const shadowI = clamp(numberOr(props.shadowIntensity, 1), 0, 2);
  const activeSlide = n > 0 ? slides[activeIndex] : undefined;

  // Phone layers for the slides bracketing the current position. The set is
  // recomputed from stateful activeIndex neighbours so React mounts a layer
  // before the spring carries the position into it. Two extra layers cover
  // the incoming slide on either side.
  const phoneSlideIndexes = React.useMemo(() => {
    if (n === 0) return [] as number[];
    const set = new Set<number>();
    for (const offset of [-1, 0, 1]) set.add(slideOf(activeIndex + offset));
    if (n === 1) return [0];
    return [...set];
  }, [n, activeIndex, slideOf]);

  return (
    <div
      ref={rootRef}
      data-phone-stack-carousel=""
      role="region"
      aria-roledescription="carousel"
      aria-label={props.ariaLabel ?? "Media carousel"}
      tabIndex={props.keyboardNavigation === false ? undefined : 0}
      onKeyDown={onKeyDown}
      onPointerEnter={() => {
        hoveredRef.current = true;
      }}
      onPointerLeave={() => {
        hoveredRef.current = false;
      }}
      className={`relative h-full w-full overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset ${props.className ?? ""}`}
      style={{
        backgroundColor: props.backgroundColor,
        containerType: "size",
        touchAction: "pan-y",
        userSelect: "none",
        cursor: "grab",
      }}
    >
      <div
        ref={innerRef}
        style={
          {
            position: "absolute",
            inset: 0,
            "--u": "max(min(1cqh, 1.95cqw), min(1.164cqh, 0.515cqw))",
          } as React.CSSProperties
        }
      >
        {props.showDotGrid !== false ? (
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              backgroundImage: `radial-gradient(rgb(127 127 127 / ${dotOpacity.toFixed(3)}) ${(dotSize / 2).toFixed(2)}px, transparent ${(dotSize / 2 + 0.4).toFixed(2)}px)`,
              backgroundSize: `${dotSpacing}px ${dotSpacing}px`,
              backgroundPosition: "center",
              pointerEvents: "none",
            }}
          />
        ) : null}

        {props.showHalo !== false ? (
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              width: "calc(var(--u) * 92.0368)",
              height: "calc(var(--u) * 77.9)",
              transform: "translate(-50%, -50%)",
              background: `radial-gradient(closest-side, color-mix(in srgb, ${props.haloColor ?? "#aab4d2"} ${(haloIntensity * 100).toFixed(1)}%, transparent), transparent)`,
              pointerEvents: "none",
            }}
          />
        ) : null}

        <div
          style={{
            position: "absolute",
            inset: 0,
            WebkitMaskImage: edgeMask,
            maskImage: edgeMask,
          }}
        >
          {Array.from({ length: slotCount }, (_, i) => {
            const slide = slides[slideOf(i)];
            if (!slide) return null;
            return (
              <div
                key={i}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
                data-slide-index={slideOf(i)}
                style={{
                  position: "absolute",
                  left: "50%",
                  top: "50%",
                  width: `calc(var(--u) * ${cardWU.toFixed(4)})`,
                  height: `calc(var(--u) * ${cardHU.toFixed(4)})`,
                  marginLeft: `calc(var(--u) * ${(-cardWU / 2).toFixed(4)})`,
                  marginTop: `calc(var(--u) * ${(-cardHU / 2).toFixed(4)})`,
                  borderRadius: `calc(var(--u) * ${radiusU.toFixed(4)})`,
                  overflow: "hidden",
                  background: placeholderGradient(slideOf(i)),
                  willChange: "transform, opacity",
                }}
              >
                <SideMedia
                  slide={slide}
                  mode={props.sideVideoMode ?? "play"}
                  registerRef={(el) => {
                    cardMediaRefs.current[i] = el;
                  }}
                />
                <div
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    inset: 0,
                    borderRadius: "inherit",
                    boxShadow: `inset 0 0 0 1px rgb(255 255 255 / 0.06)`,
                    pointerEvents: "none",
                  }}
                />
              </div>
            );
          })}
        </div>

        {/* Phone frame (stationary) */}
        <div
          ref={phoneRef}
          aria-hidden={n === 0 ? true : undefined}
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: `calc(var(--u) * ${phoneWU.toFixed(4)})`,
            height: `calc(var(--u) * ${PHONE_HEIGHT_U})`,
            transform: "translate(-50%, -50%)",
            borderRadius: `calc(var(--u) * ${PHONE_RADIUS_U})`,
            zIndex: 400,
            boxShadow: `0 calc(var(--u) * 4) calc(var(--u) * 9) rgb(0 0 0 / ${(0.6 * shadowI).toFixed(3)}), 0 calc(var(--u) * 1.2) calc(var(--u) * 2.4) rgb(0 0 0 / ${(0.55 * shadowI).toFixed(3)}), 0 calc(var(--u) * 10) calc(var(--u) * 28) rgb(0 0 0 / ${(0.22 * shadowI).toFixed(3)})`,
          }}
        >
          <FrameButton finish={finish} side="left" topU={15.58} heightU={3.116} />
          <FrameButton finish={finish} side="left" topU={21.484} heightU={5.904} />
          <FrameButton finish={finish} side="left" topU={28.864} heightU={5.904} />
          <FrameButton finish={finish} side="right" topU={23.78} heightU={8.856} />

          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: "inherit",
              background: finish.shell,
              boxShadow: `inset 0 0 0 calc(var(--u) * 0.11) ${finish.edge}, inset 0 0 calc(var(--u) * 0.5) calc(var(--u) * 0.18) rgb(0 0 0 / 0.45)`,
            }}
          />
          <Slit finish={finish} style={{ left: 0, top: "calc(var(--u) * 6.5386)" }} />
          <Slit finish={finish} style={{ right: 0, top: "calc(var(--u) * 6.5386)" }} />
          <Slit finish={finish} style={{ left: 0, top: "calc(100% - var(--u) * 6.5386)" }} />
          <Slit finish={finish} style={{ right: 0, top: "calc(100% - var(--u) * 6.5386)" }} />

          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: "calc(var(--u) * 0.8403)",
              borderRadius: "calc(var(--u) * 6.0424)",
              background: finish.bezelOuter,
              boxShadow:
                "inset 0 calc(var(--u) * 0.12) calc(var(--u) * 0.2) rgb(255 255 255 / 0.14)",
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: "calc(var(--u) * 1.0804)",
              borderRadius: "calc(var(--u) * 5.8023)",
              background: finish.bezelInner,
              boxShadow:
                "inset 0 0 0 calc(var(--u) * 0.1) rgb(255 255 255 / 0.06)",
            }}
          />

          <div
            data-phone-display=""
            style={{
              position: "absolute",
              inset: "calc(var(--u) * 2.0008)",
              borderRadius: "calc(var(--u) * 5.082)",
              overflow: "hidden",
              background: "rgb(5 5 6)",
              isolation: "isolate",
            }}
          >
            {phoneSlideIndexes.map((slideIndex) => {
              const slide = slides[slideIndex];
              if (!slide) return null;
              return (
                <div
                  key={slide.id}
                  ref={(el) => {
                    if (el) phoneLayerRefs.current.set(slideIndex, el);
                    else phoneLayerRefs.current.delete(slideIndex);
                  }}
                  style={{
                    position: "absolute",
                    inset: 0,
                    willChange: "transform, clip-path, opacity",
                    background: placeholderGradient(slideIndex),
                  }}
                >
                  <PhoneMedia
                    slide={slide}
                    registerRef={(el) => {
                      if (el) phoneMediaRefs.current.set(slideIndex, el);
                      else phoneMediaRefs.current.delete(slideIndex);
                    }}
                  />
                </div>
              );
            })}

            {/* Dynamic Island */}
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                left: "50%",
                top: "calc(var(--u) * 1.3605)",
                width: "calc(var(--u) * 12.2449)",
                height: "calc(var(--u) * 3.6815)",
                transform: "translateX(-50%)",
                borderRadius: "calc(var(--u) * 2.0008)",
                background: "#000",
                zIndex: 6,
              }}
            >
              <div
                style={{
                  position: "absolute",
                  right: "calc(var(--u) * 1.0404)",
                  top: "50%",
                  width: "calc(var(--u) * 1.6807)",
                  height: "calc(var(--u) * 1.6807)",
                  transform: "translateY(-50%)",
                  borderRadius: "50%",
                  background:
                    "radial-gradient(circle at 38% 34%, rgb(120 150 255 / 0.55) 0 14%, rgb(30 40 80 / 0.9) 32%, #07080c 62%)",
                  boxShadow: "0 0 0 calc(var(--u) * 0.12) rgb(255 255 255 / 0.05)",
                }}
              />
            </div>

            {/* Home indicator */}
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                left: "50%",
                bottom: "calc(var(--u) * 0.8804)",
                width: "calc(var(--u) * 12.9652)",
                height: "calc(var(--u) * 0.5202)",
                transform: "translateX(-50%)",
                borderRadius: "calc(var(--u) * 0.4002)",
                background: "rgb(255 255 255 / 0.88)",
                zIndex: 5,
                pointerEvents: "none",
              }}
            />
          </div>

          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: "inherit",
              boxShadow:
                "inset 0 calc(var(--u) * 0.15) calc(var(--u) * 0.2) rgb(255 255 255 / 0.21), inset 0 calc(var(--u) * -0.15) calc(var(--u) * 0.25) rgb(0 0 0 / 0.4)",
              pointerEvents: "none",
            }}
          />
        </div>

        <div
          ref={dragLayerRef}
          data-phone-stack-drag=""
          aria-hidden="true"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(e) => finishDrag(e, false)}
          onPointerCancel={(e) => finishDrag(e, true)}
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 500,
            cursor: "grab",
            touchAction: "pan-y",
          }}
        />

        {props.autoplay !== false && !reducedMotion && n > 1 ? (
          <button
            type="button"
            aria-label={userPaused ? "Play carousel" : "Pause carousel"}
            aria-pressed={userPaused}
            onClick={() => {
              setUserPaused((v) => !v);
              noteInteraction();
            }}
            style={{
              position: "absolute",
              right: "calc(var(--u) * 1.6)",
              bottom: "calc(var(--u) * 1.6)",
              zIndex: 600,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "calc(var(--u) * 3.4)",
              height: "calc(var(--u) * 3.4)",
              minWidth: 28,
              minHeight: 28,
              borderRadius: "9999px",
              border: "1px solid rgb(127 127 127 / 0.35)",
              background: "rgb(127 127 127 / 0.14)",
              color: "inherit",
              cursor: "pointer",
              backdropFilter: "blur(6px)",
            }}
          >
            {userPaused ? (
              <svg width="11" height="12" viewBox="0 0 11 12" aria-hidden="true">
                <path d="M1 1l9 5-9 5z" fill="currentColor" />
              </svg>
            ) : (
              <svg width="11" height="12" viewBox="0 0 11 12" aria-hidden="true">
                <rect x="1" y="1" width="3" height="10" fill="currentColor" />
                <rect x="7" y="1" width="3" height="10" fill="currentColor" />
              </svg>
            )}
          </button>
        ) : null}

        <span
          aria-live="polite"
          style={{
            position: "absolute",
            width: 1,
            height: 1,
            overflow: "hidden",
            clipPath: "inset(50%)",
            whiteSpace: "nowrap",
          }}
        >
          {activeSlide?.alt
            ? `${activeIndex + 1} of ${n}: ${activeSlide.alt}`
            : n > 0
              ? `${activeIndex + 1} of ${n}`
              : ""}
        </span>
      </div>
    </div>
  );
}

/* =============================================================================
 * 5. SUB-RENDERERS
 * ===========================================================================*/

function reducedIntroY(introT: number): number {
  return (1 - introT) * 2.4;
}

function incomingVirtual(value: number, count: number, loop: boolean): number {
  const rounded = Math.round(value);
  return loop ? rounded : clamp(rounded, 0, count - 1);
}

function resist(raw: number, count: number): number {
  if (count <= 1) return 0;
  if (raw < 0) return raw * 0.35;
  if (raw > count - 1) return count - 1 + (raw - (count - 1)) * 0.35;
  return raw;
}

function syncVideo(media: HTMLMediaElement, want: boolean): void {
  const playing = media.dataset.pscPlaying === "1";
  if (want && !playing) {
    media.dataset.pscPlaying = "1";
    void media.play?.().catch(() => {
      media.dataset.pscPlaying = "0";
    });
  } else if (!want && playing) {
    media.dataset.pscPlaying = "0";
    media.pause?.();
  }
}

function FrameButton({
  finish,
  side,
  topU,
  heightU,
}: {
  finish: FinishSpec;
  side: "left" | "right";
  topU: number;
  heightU: number;
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        [side === "left" ? "left" : "right"]: "calc(var(--u) * -0.4266)",
        top: `calc(var(--u) * ${topU})`,
        height: `calc(var(--u) * ${heightU})`,
        width: "calc(var(--u) * 0.5202)",
        borderRadius: "calc(var(--u) * 0.5202)",
        background: finish.button,
        boxShadow:
          "inset 0 0 0 calc(var(--u) * 0.08) rgb(255 255 255 / 0.13), 0 0 calc(var(--u) * 0.3) rgb(0 0 0 / 0.5)",
        zIndex: 1,
      } as React.CSSProperties}
    />
  );
}

function Slit({
  finish,
  style,
}: {
  finish: FinishSpec;
  style: React.CSSProperties;
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        width: "calc(var(--u) * 0.8403)",
        height: "calc(var(--u) * 0.4402)",
        background: finish.slit,
        ...style,
      }}
    />
  );
}

function hideOnError(event: React.SyntheticEvent<HTMLElement>): void {
  event.currentTarget.style.opacity = "0";
}

function SideMedia({
  slide,
  mode,
  registerRef,
}: {
  slide: PhoneStackSlide;
  mode: PhoneStackSideVideoMode;
  registerRef: (el: HTMLElement | null) => void;
}) {
  const shared = {
    draggable: false,
    style: {
      position: "absolute" as const,
      inset: 0,
      width: "100%",
      height: "100%",
      objectFit: slide.objectFit ?? ("cover" as const),
      objectPosition: slide.objectPosition ?? "center",
      display: "block",
      pointerEvents: "none" as const,
    },
  };
  if (slide.type === "video") {
    if (mode === "poster" && slide.poster) {
      return (
        <img
          {...shared}
          src={slide.poster}
          alt=""
          loading="lazy"
          decoding="async"
          onError={hideOnError}
          ref={(el) => registerRef(el)}
        />
      );
    }
    return (
      <video
        {...shared}
        ref={(el) => registerRef(el)}
        src={slide.src}
        poster={slide.poster}
        muted
        loop
        playsInline
        preload={mode === "paused" ? "metadata" : "auto"}
        onError={hideOnError}
      />
    );
  }
  return (
    <img
      {...shared}
      ref={(el) => registerRef(el)}
      src={slide.src}
      alt=""
      loading="lazy"
      decoding="async"
      onError={hideOnError}
    />
  );
}

function PhoneMedia({
  slide,
  registerRef,
}: {
  slide: PhoneStackSlide;
  registerRef: (el: HTMLElement | null) => void;
}) {
  const shared = {
    draggable: false,
    style: {
      position: "absolute" as const,
      inset: 0,
      width: "100%",
      height: "100%",
      objectFit: slide.objectFit ?? ("cover" as const),
      objectPosition: slide.objectPosition ?? "center",
      display: "block",
      pointerEvents: "none" as const,
    },
  };
  if (slide.type === "video") {
    return (
      <video
        {...shared}
        ref={(el) => registerRef(el)}
        src={slide.src}
        poster={slide.poster}
        muted
        loop
        playsInline
        preload="auto"
        onError={hideOnError}
      />
    );
  }
  return (
    <img
      {...shared}
      ref={(el) => registerRef(el)}
      src={slide.src}
      alt=""
      decoding="async"
      onError={hideOnError}
    />
  );
}
