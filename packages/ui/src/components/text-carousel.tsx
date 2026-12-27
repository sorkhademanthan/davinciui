"use client";

import * as React from "react";
import { cn } from "@workspace/ui/lib/utils";

export interface TextCarouselWordChip {
  kind: "word";
  word: string;
  fill: string;
  ink: string;
  href?: string;
}

export interface TextCarouselPortraitChip {
  kind: "portrait";
  imageUrl?: string;
  imageAlt?: string;
  imageSrcSet?: string;
  href?: string;
}

export type TextCarouselChip = TextCarouselWordChip | TextCarouselPortraitChip;

export type TextCarouselDirection = "left" | "right";
export type TextCarouselHoverMode = "none" | "slow" | "pause";

export interface TextCarouselProps {
  /** Repeating chips. Empty or omitted falls back to the built-in eighteen-chip sequence. */
  chips?: TextCarouselChip[];
  /** Number of horizontal rows. @default 5 */
  rows?: number;
  /** Chips per repeated copy of each row. @default 6 */
  perRow?: number;
  /** How far each row starts further along the chip list. @default 5 */
  rowShift?: number;
  /** Initial horizontal offset added per row, in px. @default 90 */
  stagger?: number;
  /** Base scroll speed, in px per second. @default 38 */
  speed?: number;
  /** Row-to-row speed variety, as a percentage. @default 25 */
  speedSpread?: number;
  /** Base scroll direction. @default "left" */
  direction?: TextCarouselDirection;
  /** Send odd rows in the opposite direction. @default true */
  alternate?: boolean;
  /** Hover behaviour for the marquee tracks. @default "slow" */
  hoverMode?: TextCarouselHoverMode;
  /** Speed percentage retained while hovering in "slow" mode. @default 25 */
  slowTo?: number;
  /** Exponential easing rate for reaching the hover speed target. @default 5 */
  easeRate?: number;
  /** Chip hover scale, as a percentage. @default 106 */
  hoverScale?: number;
  /** Chip hover rotation, in degrees. @default 0 */
  hoverTilt?: number;
  /** Chip hover transition duration, in seconds. @default 0.45 */
  hoverDuration?: number;
  /** Height of every word and portrait chip, in px. @default 89 */
  chipHeight?: number;
  /** Gap between chips and between copies, in px. @default 14 */
  chipGap?: number;
  /** Vertical gap between rows, in px. @default 28 */
  rowGap?: number;
  /** Horizontal padding inside word pills, in px. @default 30 */
  chipPadX?: number;
  /** Corner radius of word pills, in px. @default 999 */
  chipRadius?: number;
  /** Word font family. @default '"Geist Mono", "JetBrains Mono", ui-monospace, Menlo, monospace' */
  fontFamily?: string;
  /** Word font size. Numbers become px; strings pass through. @default 50 */
  fontSize?: number | string;
  /** Word font weight. @default 500 */
  fontWeight?: number | string;
  /** Word font style. @default "normal" */
  fontStyle?: React.CSSProperties["fontStyle"];
  /** Word tracking. Numbers become px; strings pass through. @default "0em" */
  letterSpacing?: number | string;
  /** Word line height. Numbers stay unitless; strings pass through. @default "1em" */
  lineHeight?: number | string;
  /** Border width around portrait chips, in px. @default 0 */
  portraitBorder?: number;
  /** Portrait border color. @default "#FFFFFF" */
  portraitBorderColor?: string;
  /** Circle fill shown while a portrait loads or when no image is set. @default "#D6D2CB" */
  portraitFallback?: string;
  /** Container background. @default "var(--background, #FFFFFF)" */
  background?: string;
  /** Outer stage corner radius, in px. @default 0 */
  frameRadius?: number;
  /** Fade both horizontal edges with a CSS mask. @default false */
  edgeFade?: boolean;
  /** Width of each faded edge, as a percentage of the stage. @default 16 */
  fadeSize?: number;
  /** Open linked chips in a new tab. @default true */
  newTab?: boolean;
  /** Accessible name for the carousel region. Pass "" for a decorative instance. @default "Text carousel" */
  ariaLabel?: string;
  /** Additional classes for the outer stage. */
  className?: string;
  /** Additional inline styles for the outer stage. */
  style?: React.CSSProperties;
}

export const DEFAULT_TEXT_CAROUSEL_CHIPS: TextCarouselChip[] = [
  { kind: "word", word: "hello!", fill: "#FFD6A8", ink: "#8A3B00" },
  {
    kind: "portrait",
    imageUrl: "/images/text-carousel/portrait-prism.webp",
    imageAlt: "Prismatic portrait with a glowing edge",
  },
  { kind: "word", word: "motion!", fill: "#BDEFD6", ink: "#0E5C3B" },
  { kind: "word", word: "shadcn", fill: "#FFC4D9", ink: "#8A1D4D" },
  {
    kind: "portrait",
    imageUrl: "/images/text-carousel/portrait-green.webp",
    imageAlt: "Portrait washed in emerald light",
  },
  { kind: "word", word: "animate!", fill: "#5B63F5", ink: "#FFFFFF" },
  {
    kind: "portrait",
    imageUrl: "/images/text-carousel/portrait-crimson.webp",
    imageAlt: "Portrait lit by a crimson glow",
  },
  { kind: "word", word: "react!", fill: "#E4D7FF", ink: "#43278B" },
  { kind: "word", word: "davinci", fill: "#BCE4FF", ink: "#0B4E7A" },
  {
    kind: "portrait",
    imageUrl: "/images/text-carousel/portrait-visor.webp",
    imageAlt: "Portrait wearing reflective visor glasses",
  },
  { kind: "word", word: "build!", fill: "#FFE58F", ink: "#6F4F00" },
  { kind: "word", word: "ship it!", fill: "#FF7A59", ink: "#4A1300" },
  {
    kind: "portrait",
    imageUrl: "/images/text-carousel/portrait-jade.webp",
    imageAlt: "Portrait surrounded by folded jade light",
  },
  { kind: "word", word: "smooth!", fill: "#D2F4B8", ink: "#2C650F" },
  {
    kind: "portrait",
    imageUrl: "/images/text-carousel/portrait-saffron.webp",
    imageAlt: "Portrait in warm saffron light",
  },
  { kind: "word", word: "wow!", fill: "#B5EAF0", ink: "#075866" },
  { kind: "word", word: "crafted!", fill: "#252A52", ink: "#F4EFE2" },
  {
    kind: "portrait",
    imageUrl: "/images/text-carousel/portrait-vermilion.webp",
    imageAlt: "Portrait framed by vermilion light",
  },
];

export const TEXT_CAROUSEL_DEFAULTS = {
  rows: 5,
  perRow: 6,
  rowShift: 5,
  stagger: 90,
  speed: 38,
  speedSpread: 25,
  direction: "left" as TextCarouselDirection,
  alternate: true,
  hoverMode: "slow" as TextCarouselHoverMode,
  slowTo: 25,
  easeRate: 5,
  hoverScale: 106,
  hoverTilt: 0,
  hoverDuration: 0.45,
  chipHeight: 89,
  chipGap: 14,
  rowGap: 28,
  chipPadX: 30,
  chipRadius: 999,
  fontFamily: '"Geist Mono", "JetBrains Mono", ui-monospace, Menlo, monospace',
  fontSize: 50,
  fontWeight: 500,
  fontStyle: "normal" as React.CSSProperties["fontStyle"],
  letterSpacing: "0em",
  lineHeight: "1em",
  portraitBorder: 0,
  portraitBorderColor: "#FFFFFF",
  portraitFallback: "#D6D2CB",
  background: "var(--background, #FFFFFF)",
  frameRadius: 0,
  edgeFade: false,
  fadeSize: 16,
  newTab: true,
  ariaLabel: "Text carousel",
} as const;

function finiteNumber(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function rowDirection(
  rowIndex: number,
  direction: TextCarouselDirection,
  alternate: boolean,
): number {
  const base = direction === "left" ? 1 : -1;
  return alternate && rowIndex % 2 === 1 ? -base : base;
}

function rowSpeedFactor(rowIndex: number, speedSpread: number): number {
  return 1 + ((((rowIndex * 0.6180339) % 1) * 2 - 1) * speedSpread) / 100;
}

function selectRowChips(
  chips: TextCarouselChip[],
  rowIndex: number,
  perRow: number,
  rowShift: number,
): TextCarouselChip[] {
  const total = chips.length;
  if (total === 0) return [];
  const start = (((rowIndex * rowShift) % total) + total) % total;
  const selected: TextCarouselChip[] = [];
  for (let index = 0; index < perRow; index += 1) {
    const chip = chips[(start + index) % total];
    if (chip) selected.push(chip);
  }
  return selected;
}

function edgeMask(edgeFade: boolean, fadeSize: number): string | undefined {
  if (!edgeFade) return undefined;
  const size = clamp(fadeSize, 0, 50);
  return `linear-gradient(to right, transparent 0%, #000 ${size}%, #000 ${100 - size}%, transparent 100%)`;
}

function usePrefersReducedMotion(): boolean {
  const [reducedMotion, setReducedMotion] = React.useState(false);

  React.useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", update);
      return () => query.removeEventListener("change", update);
    }
    query.addListener(update);
    return () => query.removeListener(update);
  }, []);

  return reducedMotion;
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

interface CarouselChipProps {
  chip: TextCarouselChip;
  copyIndex: number;
  chipHeight: number;
  chipPadX: number;
  chipRadius: number;
  fontStyle: React.CSSProperties;
  portraitBorder: number;
  portraitBorderColor: string;
  portraitFallback: string;
  newTab: boolean;
}

function CarouselChip({
  chip,
  copyIndex,
  chipHeight,
  chipPadX,
  chipRadius,
  fontStyle,
  portraitBorder,
  portraitBorderColor,
  portraitFallback,
  newTab,
}: CarouselChipProps) {
  const isWord = chip.kind === "word";
  const style: React.CSSProperties = isWord
    ? {
        height: chipHeight,
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: `0 ${chipPadX}px`,
        boxSizing: "border-box",
        borderRadius: chipRadius,
        background: chip.fill,
        color: chip.ink,
        whiteSpace: "nowrap",
        userSelect: "none",
        textDecoration: "none",
        ...fontStyle,
      }
    : {
        width: chipHeight,
        height: chipHeight,
        flexShrink: 0,
        borderRadius: "50%",
        overflow: "hidden",
        display: "block",
        background: portraitFallback,
        boxSizing: "border-box",
        border:
          portraitBorder > 0
            ? `${portraitBorder}px solid ${portraitBorderColor}`
            : "none",
        textDecoration: "none",
      };

  const content = isWord ? (
    <span>{chip.word}</span>
  ) : chip.imageUrl ? (
    <img
      src={chip.imageUrl}
      srcSet={chip.imageSrcSet}
      alt={chip.imageAlt ?? ""}
      draggable={false}
      loading="lazy"
      decoding="async"
      style={{
        width: "100%",
        height: "100%",
        objectFit: "cover",
        display: "block",
        pointerEvents: "none",
      }}
    />
  ) : null;

  const className = cn("dvu-tc-chip", chip.href && "dvu-tc-link");

  if (chip.href) {
    return (
      <a
        href={chip.href}
        target={newTab ? "_blank" : undefined}
        rel={newTab ? "noopener noreferrer" : undefined}
        tabIndex={copyIndex > 0 ? -1 : undefined}
        draggable={false}
        data-text-carousel-chip={chip.kind}
        className={className}
        style={style}
      >
        {content}
      </a>
    );
  }

  return (
    <div
      data-text-carousel-chip={chip.kind}
      className={className}
      style={style}
    >
      {content}
    </div>
  );
}

export function TextCarousel({
  chips,
  rows = TEXT_CAROUSEL_DEFAULTS.rows,
  perRow = TEXT_CAROUSEL_DEFAULTS.perRow,
  rowShift = TEXT_CAROUSEL_DEFAULTS.rowShift,
  stagger = TEXT_CAROUSEL_DEFAULTS.stagger,
  speed = TEXT_CAROUSEL_DEFAULTS.speed,
  speedSpread = TEXT_CAROUSEL_DEFAULTS.speedSpread,
  direction = TEXT_CAROUSEL_DEFAULTS.direction,
  alternate = TEXT_CAROUSEL_DEFAULTS.alternate,
  hoverMode = TEXT_CAROUSEL_DEFAULTS.hoverMode,
  slowTo = TEXT_CAROUSEL_DEFAULTS.slowTo,
  easeRate = TEXT_CAROUSEL_DEFAULTS.easeRate,
  hoverScale = TEXT_CAROUSEL_DEFAULTS.hoverScale,
  hoverTilt = TEXT_CAROUSEL_DEFAULTS.hoverTilt,
  hoverDuration = TEXT_CAROUSEL_DEFAULTS.hoverDuration,
  chipHeight = TEXT_CAROUSEL_DEFAULTS.chipHeight,
  chipGap = TEXT_CAROUSEL_DEFAULTS.chipGap,
  rowGap = TEXT_CAROUSEL_DEFAULTS.rowGap,
  chipPadX = TEXT_CAROUSEL_DEFAULTS.chipPadX,
  chipRadius = TEXT_CAROUSEL_DEFAULTS.chipRadius,
  fontFamily = TEXT_CAROUSEL_DEFAULTS.fontFamily,
  fontSize = TEXT_CAROUSEL_DEFAULTS.fontSize,
  fontWeight = TEXT_CAROUSEL_DEFAULTS.fontWeight,
  fontStyle = TEXT_CAROUSEL_DEFAULTS.fontStyle,
  letterSpacing = TEXT_CAROUSEL_DEFAULTS.letterSpacing,
  lineHeight = TEXT_CAROUSEL_DEFAULTS.lineHeight,
  portraitBorder = TEXT_CAROUSEL_DEFAULTS.portraitBorder,
  portraitBorderColor = TEXT_CAROUSEL_DEFAULTS.portraitBorderColor,
  portraitFallback = TEXT_CAROUSEL_DEFAULTS.portraitFallback,
  background = TEXT_CAROUSEL_DEFAULTS.background,
  frameRadius = TEXT_CAROUSEL_DEFAULTS.frameRadius,
  edgeFade = TEXT_CAROUSEL_DEFAULTS.edgeFade,
  fadeSize = TEXT_CAROUSEL_DEFAULTS.fadeSize,
  newTab = TEXT_CAROUSEL_DEFAULTS.newTab,
  ariaLabel = TEXT_CAROUSEL_DEFAULTS.ariaLabel,
  className,
  style,
}: TextCarouselProps) {
  const resolvedChips =
    chips && chips.length > 0 ? chips : DEFAULT_TEXT_CAROUSEL_CHIPS;

  const safeRows = Math.max(1, Math.round(finiteNumber(rows, TEXT_CAROUSEL_DEFAULTS.rows)));
  const safePerRow = Math.max(1, Math.round(finiteNumber(perRow, TEXT_CAROUSEL_DEFAULTS.perRow)));
  const safeRowShift = Math.round(finiteNumber(rowShift, TEXT_CAROUSEL_DEFAULTS.rowShift));
  const safeStagger = Math.max(0, finiteNumber(stagger, TEXT_CAROUSEL_DEFAULTS.stagger));
  const safeSpeed = Math.max(0, finiteNumber(speed, TEXT_CAROUSEL_DEFAULTS.speed));
  const safeSpeedSpread = clamp(
    finiteNumber(speedSpread, TEXT_CAROUSEL_DEFAULTS.speedSpread),
    0,
    100,
  );
  const safeSlowTo = clamp(finiteNumber(slowTo, TEXT_CAROUSEL_DEFAULTS.slowTo), 0, 100);
  const safeEaseRate = Math.max(0, finiteNumber(easeRate, TEXT_CAROUSEL_DEFAULTS.easeRate));
  const safeHoverScale = Math.max(0, finiteNumber(hoverScale, TEXT_CAROUSEL_DEFAULTS.hoverScale));
  const safeHoverTilt = finiteNumber(hoverTilt, TEXT_CAROUSEL_DEFAULTS.hoverTilt);
  const safeHoverDuration = Math.max(
    0,
    finiteNumber(hoverDuration, TEXT_CAROUSEL_DEFAULTS.hoverDuration),
  );
  const safeChipHeight = Math.max(1, finiteNumber(chipHeight, TEXT_CAROUSEL_DEFAULTS.chipHeight));
  const safeChipGap = Math.max(0, finiteNumber(chipGap, TEXT_CAROUSEL_DEFAULTS.chipGap));
  const safeRowGap = Math.max(0, finiteNumber(rowGap, TEXT_CAROUSEL_DEFAULTS.rowGap));
  const safeChipPadX = Math.max(0, finiteNumber(chipPadX, TEXT_CAROUSEL_DEFAULTS.chipPadX));
  const safeChipRadius = Math.max(0, finiteNumber(chipRadius, TEXT_CAROUSEL_DEFAULTS.chipRadius));
  const safeFontSize =
    typeof fontSize === "number" && Number.isFinite(fontSize)
      ? fontSize
      : typeof fontSize === "string" && fontSize.trim().length > 0
        ? fontSize
        : TEXT_CAROUSEL_DEFAULTS.fontSize;
  const safeFontWeight = fontWeight ?? TEXT_CAROUSEL_DEFAULTS.fontWeight;
  const safeLetterSpacing =
    typeof letterSpacing === "number" && Number.isFinite(letterSpacing)
      ? `${letterSpacing}px`
      : letterSpacing || TEXT_CAROUSEL_DEFAULTS.letterSpacing;
  const safeLineHeight =
    typeof lineHeight === "number" && Number.isFinite(lineHeight)
      ? lineHeight
      : lineHeight || TEXT_CAROUSEL_DEFAULTS.lineHeight;
  const safePortraitBorder = Math.max(0, finiteNumber(portraitBorder, TEXT_CAROUSEL_DEFAULTS.portraitBorder));
  const safeFrameRadius = Math.max(0, finiteNumber(frameRadius, TEXT_CAROUSEL_DEFAULTS.frameRadius));
  const safeFadeSize = clamp(finiteNumber(fadeSize, TEXT_CAROUSEL_DEFAULTS.fadeSize), 0, 50);
  const resolvedDirection: TextCarouselDirection =
    direction === "right" ? "right" : "left";
  const resolvedHoverMode: TextCarouselHoverMode =
    hoverMode === "pause" || hoverMode === "none" ? hoverMode : "slow";
  const reducedMotion = usePrefersReducedMotion();

  const resolvedFontStyle = React.useMemo<React.CSSProperties>(
    () => ({
      fontFamily: fontFamily || TEXT_CAROUSEL_DEFAULTS.fontFamily,
      fontSize: typeof safeFontSize === "number" ? `${safeFontSize}px` : safeFontSize,
      fontWeight: safeFontWeight,
      fontStyle,
      letterSpacing: safeLetterSpacing,
      lineHeight: safeLineHeight,
    }),
    [fontFamily, safeFontSize, safeFontWeight, fontStyle, safeLetterSpacing, safeLineHeight],
  );

  const rowsData = React.useMemo(
    () =>
      Array.from({ length: safeRows }, (_, rowIndex) => ({
        rowIndex,
        items: selectRowChips(resolvedChips, rowIndex, safePerRow, safeRowShift),
      })),
    [resolvedChips, safeRows, safePerRow, safeRowShift],
  );

  const rootRef = React.useRef<HTMLDivElement>(null);
  const trackRefs = React.useRef<Array<HTMLDivElement | null>>([]);
  const firstCopyRefs = React.useRef<Array<HTMLDivElement | null>>([]);
  const rowWidthRefs = React.useRef<number[]>([]);
  const headsRef = React.useRef<number[]>([]);
  const velocityRef = React.useRef(1);
  const hoveredRef = React.useRef(false);
  const runningRef = React.useRef(false);
  const frameRef = React.useRef<number | null>(null);
  const lastTimeRef = React.useRef(0);

  const [copyCounts, setCopyCounts] = React.useState<number[]>(() =>
    Array.from({ length: safeRows }, () => 3),
  );

  const settingsRef = React.useRef({
    rows: safeRows,
    speed: safeSpeed,
    speedSpread: safeSpeedSpread,
    direction: resolvedDirection,
    alternate,
    hoverMode: resolvedHoverMode,
    slowTo: safeSlowTo,
    easeRate: safeEaseRate,
  });
  settingsRef.current = {
    rows: safeRows,
    speed: safeSpeed,
    speedSpread: safeSpeedSpread,
    direction: resolvedDirection,
    alternate,
    hoverMode: resolvedHoverMode,
    slowTo: safeSlowTo,
    easeRate: safeEaseRate,
  };

  useIsomorphicLayoutEffect(() => {
    headsRef.current = Array.from(
      { length: safeRows },
      (_, rowIndex) => headsRef.current[rowIndex] ?? rowIndex * safeStagger,
    );
  }, [safeRows, safeStagger]);

  const applyTransforms = React.useCallback(() => {
    const settings = settingsRef.current;
    const count = Math.max(1, Math.round(settings.rows));
    for (let rowIndex = 0; rowIndex < count; rowIndex += 1) {
      const track = trackRefs.current[rowIndex];
      const width = rowWidthRefs.current[rowIndex] ?? 0;
      if (!track || width <= 0) continue;
      const head = headsRef.current[rowIndex] ?? 0;
      const dir = rowDirection(rowIndex, settings.direction, settings.alternate);
      const offset = ((head % width) + width) % width;
      const x = dir > 0 ? -offset : -width + offset;
      track.style.transform = `translate3d(${x}px, 0, 0)`;
    }
  }, []);

  const measureRows = React.useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    const rootWidth = root.clientWidth;
    const count = Math.max(1, Math.round(settingsRef.current.rows));
    const counts: number[] = [];
    for (let rowIndex = 0; rowIndex < count; rowIndex += 1) {
      const firstCopy = firstCopyRefs.current[rowIndex];
      const width = firstCopy ? firstCopy.offsetWidth : 0;
      rowWidthRefs.current[rowIndex] = width;
      counts.push(width > 0 ? Math.max(2, Math.ceil(rootWidth / width) + 1) : 3);
    }
    setCopyCounts((previous) =>
      previous.length === counts.length &&
      previous.every((value, index) => value === counts[index])
        ? previous
        : counts,
    );
    applyTransforms();
  }, [applyTransforms]);

  const fontLayoutKey = JSON.stringify({
    fontFamily,
    fontSize: safeFontSize,
    fontWeight: safeFontWeight,
    fontStyle,
    letterSpacing: safeLetterSpacing,
    lineHeight: safeLineHeight,
  });
  const chipLayoutKey = JSON.stringify(resolvedChips);

  useIsomorphicLayoutEffect(() => {
    measureRows();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measureRows());
    if (rootRef.current) observer.observe(rootRef.current);
    firstCopyRefs.current.forEach((element) => {
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, [
    measureRows,
    safeRows,
    safePerRow,
    safeRowShift,
    safeChipHeight,
    safeChipGap,
    safeChipPadX,
    chipLayoutKey,
    fontLayoutKey,
  ]);

  const tick = React.useCallback(
    (now: number) => {
      frameRef.current = null;
      if (!runningRef.current) return;
      const settings = settingsRef.current;
      const delta = lastTimeRef.current
        ? Math.min(0.05, (now - lastTimeRef.current) / 1000)
        : 0;
      lastTimeRef.current = now;
      const target = hoveredRef.current
        ? settings.hoverMode === "pause"
          ? 0
          : settings.hoverMode === "slow"
            ? settings.slowTo / 100
            : 1
        : 1;
      velocityRef.current +=
        (target - velocityRef.current) *
        (1 - Math.exp(-delta * settings.easeRate));
      if (Math.abs(target - velocityRef.current) < 0.002) {
        velocityRef.current = target;
      }
      const count = Math.max(1, Math.round(settings.rows));
      const currentSpeed = settings.speed * velocityRef.current;
      for (let rowIndex = 0; rowIndex < count; rowIndex += 1) {
        const factor = rowSpeedFactor(rowIndex, settings.speedSpread);
        const previousHead = headsRef.current[rowIndex] ?? 0;
        let nextHead = previousHead + currentSpeed * factor * delta;
        const width = rowWidthRefs.current[rowIndex] ?? 0;
        if (width > 0 && nextHead > width * 1000) {
          nextHead %= width;
        }
        headsRef.current[rowIndex] = nextHead;
      }
      applyTransforms();
      if (currentSpeed === 0 && velocityRef.current === target) {
        lastTimeRef.current = 0;
      } else {
        frameRef.current = requestAnimationFrame(tick);
      }
    },
    [applyTransforms],
  );

  const ensureFrame = React.useCallback(() => {
    if (!runningRef.current || frameRef.current !== null) return;
    lastTimeRef.current = 0;
    frameRef.current = requestAnimationFrame(tick);
  }, [tick]);

  const stopAnimation = React.useCallback(() => {
    runningRef.current = false;
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    lastTimeRef.current = 0;
    hoveredRef.current = false;
    velocityRef.current = 1;
  }, []);

  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let intersecting = false;
    const sync = () => {
      const shouldRun =
        intersecting &&
        !reducedMotion &&
        settingsRef.current.speed > 0 &&
        (typeof document === "undefined" ||
          document.visibilityState === "visible");
      if (shouldRun) {
        runningRef.current = true;
        ensureFrame();
      } else {
        stopAnimation();
        applyTransforms();
      }
    };
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            (entries) => {
              intersecting = entries.some((entry) => entry.isIntersecting);
              sync();
            },
            { threshold: 0 },
          );
    if (observer) {
      observer.observe(root);
    } else {
      intersecting = true;
      sync();
    }
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", sync);
      stopAnimation();
    };
  }, [reducedMotion, safeSpeed, ensureFrame, stopAnimation, applyTransforms]);

  const scope = `dvu-tc-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const maskImage = edgeMask(edgeFade, safeFadeSize);
  const hoverScaleRatio = safeHoverScale / 100;

  return (
    <div
      ref={rootRef}
      role={ariaLabel ? "region" : undefined}
      aria-label={ariaLabel || undefined}
      className={cn("dvu-text-carousel", scope, className)}
      onMouseEnter={() => {
        hoveredRef.current = true;
        ensureFrame();
      }}
      onMouseLeave={() => {
        hoveredRef.current = false;
        ensureFrame();
      }}
      style={{
        ...style,
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        background,
        borderRadius: safeFrameRadius,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: safeRowGap,
        WebkitMaskImage: maskImage,
        maskImage,
        boxSizing: "border-box",
      }}
    >
      <style>{`
.${scope} .dvu-tc-chip{transition:transform ${safeHoverDuration}s cubic-bezier(0.3,1.4,0.5,1);will-change:transform}
.${scope} .dvu-tc-chip:hover{transform:scale(${hoverScaleRatio}) rotate(${safeHoverTilt}deg)}
.${scope} a.dvu-tc-chip{text-decoration:none;cursor:pointer}
.${scope} a.dvu-tc-chip:focus-visible{outline:2px solid var(--ring, #2563eb);outline-offset:3px}
`}</style>
      {rowsData.map(({ rowIndex, items }) => {
        const copyCount = copyCounts[rowIndex] ?? 3;
        const fallbackOffset = (rowIndex * safeStagger) % 400;
        return (
          <div
            key={rowIndex}
            style={{
              position: "relative",
              height: safeChipHeight,
              flexShrink: 0,
            }}
          >
            <div
              ref={(element) => {
                trackRefs.current[rowIndex] = element;
              }}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                display: "flex",
                flexWrap: "nowrap",
                willChange: "transform",
                transform: `translate3d(-${fallbackOffset}px, 0, 0)`,
              }}
            >
              {Array.from({ length: copyCount }, (_, copyIndex) => (
                <div
                  key={copyIndex}
                  ref={
                    copyIndex === 0
                      ? (element) => {
                          firstCopyRefs.current[rowIndex] = element;
                        }
                      : undefined
                  }
                  aria-hidden={copyIndex > 0 || undefined}
                  style={{
                    display: "flex",
                    flexShrink: 0,
                    gap: safeChipGap,
                    paddingRight: safeChipGap,
                  }}
                >
                  {items.map((chip, slotIndex) => (
                    <CarouselChip
                      key={`${copyIndex}-${slotIndex}`}
                      chip={chip}
                      copyIndex={copyIndex}
                      chipHeight={safeChipHeight}
                      chipPadX={safeChipPadX}
                      chipRadius={safeChipRadius}
                      fontStyle={resolvedFontStyle}
                      portraitBorder={safePortraitBorder}
                      portraitBorderColor={
                        portraitBorderColor || TEXT_CAROUSEL_DEFAULTS.portraitBorderColor
                      }
                      portraitFallback={
                        portraitFallback || TEXT_CAROUSEL_DEFAULTS.portraitFallback
                      }
                      newTab={newTab}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
