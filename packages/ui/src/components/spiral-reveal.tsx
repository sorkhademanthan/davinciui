"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";

export type SpiralRevealTheme = "light" | "dark" | "system";
/** @deprecated Use SpiralRevealTheme. */
export type SpiralInTheme = SpiralRevealTheme;

export interface SpiralRevealProps {
  /** Follow the surrounding page theme, or force a color scheme. */
  theme?: SpiralRevealTheme;
  /** Image URLs cycled across the spiral cards. */
  images?: readonly string[];
  /** Number of cards in the spiral. */
  cardCount?: number;
  /** Card width in pixels. */
  cardWidth?: number;
  /** Fraction of the viewport's smaller side used as the ring radius. */
  ringRadius?: number;
  /** Degrees the ring turns while collapsing. */
  spiralTurn?: number;
  /** Random scatter spread of the final stack in pixels. */
  stackSpread?: number;
  /** Random rotation spread of the final stack in degrees. */
  stackRotation?: number;
  /** Per-card staggering fraction. */
  stagger?: number;
  /** Seed for the stack scatter and rotation. */
  seed?: number;
  /** Draw a photo frame around each card. */
  frame?: boolean;
  /** Frame color. Defaults to a theme-aware white or cream. */
  frameColor?: string;
  /** Headline text before the stack. */
  headlineLeft?: string;
  /** Headline text after the stack. */
  headlineRight?: string;
  /** Gap between the headline words in pixels. */
  headlineGap?: number;
  /** Base typography for both headline words. */
  headlineFont?: CSSProperties;
  /** Typography overrides for the second headline word. */
  headlineFontR?: CSSProperties;
  /** Headline text color. Defaults to a theme-aware ink or cream. */
  headlineColor?: string;
  /** Optional uppercase caption pinned to the bottom of the viewport. */
  subLabel?: string;
  /** Caption color. Defaults to a theme-aware muted ink or cream. */
  subColor?: string;
  /** Any CSS background color. Defaults to a theme-aware ivory or black. */
  background?: string;
  /** Scroll track length in viewport heights. */
  trackHeight?: number;
  /** Portion of the track that holds the final state. */
  holdEnd?: number;
  /** Progress shown when the visitor prefers reduced motion. */
  previewProgress?: number;
  /** Accessible name for the section. */
  ariaLabel?: string;
  className?: string;
  style?: CSSProperties;
}

interface SpiralCardData {
  angle: number;
  delay: number;
  stackX: number;
  stackY: number;
  stackR: number;
  src: string;
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

function mix(from: number, to: number, progress: number) {
  return from + (to - from) * progress;
}

function easeInOutCubic(value: number) {
  return value < 0.5
    ? 4 * value * value * value
    : 1 - Math.pow(-2 * value + 2, 3) / 2;
}

/** Seeded mulberry32 generator so the stack scatter is reproducible. */
function createRandom(seed: number) {
  let state = seed | 0;
  return () => {
    state = (state + 1831565813) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const defaultBackgrounds = { light: "#F2EFE9", dark: "#000000" } as const;
const defaultFrameColors = { light: "#FFFFFF", dark: "#F5F2EA" } as const;
const defaultHeadlineColors = { light: "#0E0D0B", dark: "#F2EFE9" } as const;
const defaultSubColors = {
  light: "rgba(14,13,11,0.5)",
  dark: "rgba(242,239,233,0.44)",
} as const;
const defaultCardBackgrounds = { light: "#E5E0D7", dark: "#1a1815" } as const;
const defaultCardShadows = {
  light: "0 18px 50px -18px rgba(14,13,11,0.3)",
  dark: "0 18px 50px -18px rgba(0,0,0,0.75)",
} as const;
const defaultPlaceholderBackgrounds = {
  light: "linear-gradient(135deg, #eae4da 0%, #d8d1c6 100%)",
  dark: "linear-gradient(135deg, #26231f 0%, #1a1815 100%)",
} as const;

/** Read the page color scheme without requiring a theme provider. */
function resolveSpiralTheme(
  theme: SpiralInTheme,
  target: HTMLElement | null,
): "light" | "dark" {
  if (theme !== "system") return theme;
  for (let node: HTMLElement | null = target; node; node = node.parentElement) {
    const scope = node.dataset.previewTheme ?? node.dataset.theme;
    if (scope === "light" || scope === "dark") return scope;
    if (node.classList.contains("light")) return "light";
    if (node.classList.contains("dark")) return "dark";
  }
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

function getRingRadius(
  viewportWidth: number,
  viewportHeight: number,
  cardWidth: number,
  frame: boolean,
  ringRadius: number,
) {
  const cardHeight = cardWidth * 1.25 + (frame ? 28 : 0);
  const cardDiagonal = Math.hypot(cardWidth, cardHeight) * 0.85;
  const available =
    Math.min(viewportWidth, viewportHeight) / 2 - cardDiagonal / 2 - 16;
  return Math.min(
    Math.min(viewportWidth, viewportHeight) * ringRadius,
    Math.max(0, available),
  );
}

function roundTo(value: number, precision: number) {
  const factor = 10 ** precision;
  return Math.round(value * factor) / factor;
}

function getCardTransform(
  card: SpiralCardData,
  progress: number,
  ringRadius: number,
  turnRad: number,
) {
  const start = card.delay * 0.5;
  const eased = easeInOutCubic(clamp01((progress - start) / (1 - start)));
  const angle = card.angle + eased * turnRad;
  const radius = ringRadius * (1 - eased);
  const x = roundTo(Math.cos(angle) * radius + card.stackX * eased, 3);
  const y = roundTo(Math.sin(angle) * radius + card.stackY * eased, 3);
  const rotation = roundTo(
    mix((card.angle * 180) / Math.PI + 90, card.stackR, eased),
    3,
  );
  const scale = roundTo(mix(0.85, 1, eased), 4);
  return `translate(${x}px, ${y}px) rotate(${rotation}deg) scale(${scale})`;
}

function getHeadlineOpacity(progress: number) {
  return clamp01((progress - 0.6) / 0.3);
}

export function SpiralReveal({
  images = [],
  cardCount = 16,
  cardWidth = 150,
  ringRadius = 0.42,
  spiralTurn = 160,
  stackSpread = 14,
  stackRotation = 22,
  stagger = 0.45,
  seed = 7,
  frame = true,
  frameColor,
  headlineLeft = "Davinci",
  headlineRight = "UI",
  headlineGap = 320,
  headlineFont,
  headlineFontR,
  headlineColor,
  subLabel = "",
  subColor,
  background,
  theme = "system",
  trackHeight = 340,
  holdEnd = 0.25,
  previewProgress = 1,
  ariaLabel = "Spiral Reveal",
  className,
  style,
}: SpiralRevealProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLSpanElement>(null);
  const rightRef = useRef<HTMLSpanElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const progressRef = useRef(0);

  const [viewport, setViewport] = useState({ width: 1200, height: 800 });
  const [headlineDelta, setHeadlineDelta] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(
    theme === "light" ? "light" : "dark",
  );

  const total = Math.max(0, Math.floor(cardCount));
  const safeStagger = Math.max(0, Math.min(0.9, stagger));
  const turnRad = (spiralTurn * Math.PI) / 180;
  const clampedPreview = clamp01(previewProgress);
  const clampedHold = Math.max(0, Math.min(0.99, holdEnd));
  const holdRange = Math.max(1e-4, 1 - clampedHold);

  const cardData = useMemo<SpiralCardData[]>(() => {
    if (total === 0) return [];
    const random = createRandom(seed);
    return Array.from({ length: total }, (_, index) => ({
      angle: (index / total) * Math.PI * 2,
      delay: (index / total) * safeStagger,
      stackX: (random() - 0.5) * stackSpread,
      stackY: (random() - 0.5) * stackSpread,
      stackR: (random() - 0.5) * stackRotation,
      src: images.length > 0 ? (images[index % images.length] ?? "") : "",
    }));
  }, [total, seed, stackSpread, stackRotation, safeStagger, images]);

  const ringRadiusPx = getRingRadius(
    viewport.width,
    viewport.height,
    cardWidth,
    frame,
    ringRadius,
  );
  const renderProgress = reducedMotion ? clampedPreview : progressRef.current;
  const hasHeadline = Boolean(headlineLeft || headlineRight);

  const resolvedBackground = background ?? defaultBackgrounds[resolvedTheme];
  const resolvedFrameColor = frameColor ?? defaultFrameColors[resolvedTheme];
  const resolvedHeadlineColor =
    headlineColor ?? defaultHeadlineColors[resolvedTheme];
  const resolvedSubColor = subColor ?? defaultSubColors[resolvedTheme];
  const resolvedCardBackground = frame
    ? resolvedFrameColor
    : defaultCardBackgrounds[resolvedTheme];
  const resolvedCardShadow = defaultCardShadows[resolvedTheme];
  const resolvedPlaceholder = defaultPlaceholderBackgrounds[resolvedTheme];

  useEffect(() => {
    if (theme !== "system") {
      setResolvedTheme(theme);
      return;
    }
    const target = sectionRef.current;
    if (!target) return;
    const resolve = () => setResolvedTheme(resolveSpiralTheme(theme, target));
    const observer = new MutationObserver(resolve);
    for (let node: HTMLElement | null = target; node; node = node.parentElement) {
      observer.observe(node, {
        attributes: true,
        attributeFilter: ["class", "data-theme", "data-preview-theme"],
      });
    }
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    resolve();
    mediaQuery.addEventListener("change", resolve);
    return () => {
      observer.disconnect();
      mediaQuery.removeEventListener("change", resolve);
    };
  }, [theme]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mediaQuery.matches);
    update();
    mediaQuery.addEventListener("change", update);
    return () => mediaQuery.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const update = () => {
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      setViewport((current) =>
        Math.abs(current.width - width) > 0.5 ||
        Math.abs(current.height - height) > 0.5
          ? { width, height }
          : current,
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [reducedMotion]);

  useEffect(() => {
    const measure = () => {
      const next =
        ((leftRef.current?.offsetWidth ?? 0) -
          (rightRef.current?.offsetWidth ?? 0)) /
        2;
      setHeadlineDelta((current) =>
        Math.abs(current - next) > 0.01 ? next : current,
      );
    };
    measure();
    if (!leftRef.current && !rightRef.current) return;
    const observer = new ResizeObserver(measure);
    if (leftRef.current) observer.observe(leftRef.current);
    if (rightRef.current) observer.observe(rightRef.current);
    return () => observer.disconnect();
  }, [
    headlineLeft,
    headlineRight,
    headlineGap,
    headlineFont,
    headlineFontR,
  ]);

  useIsomorphicLayoutEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return;

    let lastPainted = -1;
    const paint = (progress: number) => {
      progressRef.current = progress;
      if (progress === lastPainted) return;
      lastPainted = progress;
      for (let index = 0; index < cardData.length; index += 1) {
        const node = cardRefs.current[index];
        const card = cardData[index];
        if (node && card) {
          node.style.transform = getCardTransform(
            card,
            progress,
            ringRadiusPx,
            turnRad,
          );
        }
      }
      if (layerRef.current) {
        layerRef.current.style.transform = `translateX(${
          headlineDelta * easeInOutCubic(progress)
        }px)`;
      }
      if (headlineRef.current) {
        headlineRef.current.style.opacity = String(
          getHeadlineOpacity(progress),
        );
      }
    };

    if (reducedMotion) {
      paint(clampedPreview);
      return;
    }

    let frameId = 0;
    const measureScroll = () => {
      frameId = 0;
      const range = section.offsetHeight - stage.offsetHeight;
      const rect = section.getBoundingClientRect();
      const raw = range > 0 ? clamp01(-rect.top / range) : 0;
      paint(clamp01(raw / holdRange));
    };
    const schedule = () => {
      if (!frameId) frameId = requestAnimationFrame(measureScroll);
    };

    measureScroll();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frameId) cancelAnimationFrame(frameId);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [
    reducedMotion,
    clampedPreview,
    holdRange,
    cardData,
    ringRadiusPx,
    turnRad,
    headlineDelta,
  ]);

  const layerTransform = `translateX(${
    headlineDelta * easeInOutCubic(renderProgress)
  }px)`;

  const headlineFontSize =
    typeof headlineFont?.fontSize === "number" ? headlineFont.fontSize : 96;
  const responsiveGap = Math.round(
    Math.min(
      headlineGap,
      Math.max(cardWidth + 56, viewport.width * 0.24),
      Math.max(72, viewport.width - headlineFontSize * 3),
    ),
  );

  const headlineStyle: CSSProperties = {
    position: "absolute",
    left: 0,
    right: 0,
    top: "50%",
    transform: "translateY(-50%)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: responsiveGap,
    pointerEvents: "none",
    zIndex: 4,
    color: resolvedHeadlineColor,
    whiteSpace: "nowrap",
    lineHeight: 1,
    fontFamily: '"Inter Display", "Inter", "Inter Placeholder", sans-serif',
    fontSize: "clamp(40px, 7.2vw, 96px)",
    fontWeight: 500,
    letterSpacing: "-0.04em",
    textWrap: "nowrap",
    ...headlineFont,
    opacity: getHeadlineOpacity(renderProgress),
  };

  return (
    <section
      ref={sectionRef}
      aria-label={ariaLabel}
      className={className}
      style={{
        position: "relative",
        width: "100%",
        height: reducedMotion ? "100vh" : `${trackHeight}vh`,
        background: resolvedBackground,
        ...style,
      }}
    >
      <div
        ref={stageRef}
        style={{
          position: reducedMotion ? "relative" : "sticky",
          top: 0,
          height: "100vh",
          overflow: "hidden",
        }}
      >
        {hasHeadline ? (
          <div
            ref={headlineRef}
            style={headlineStyle}
            data-spiral-headline=""
          >
            <span ref={leftRef}>{headlineLeft}</span>
            <span ref={rightRef} style={headlineFontR}>
              {headlineRight}
            </span>
          </div>
        ) : null}
        <div
          ref={layerRef}
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            transform: layerTransform,
            pointerEvents: "none",
          }}
        >
          {cardData.map((card, index) => {
            const height = cardWidth * 1.25;
            return (
              <div
                key={index}
                ref={(node) => {
                  cardRefs.current[index] = node;
                }}
                data-spiral-card=""
                style={{
                  position: "absolute",
                  left: "50%",
                  top: "50%",
                  width: cardWidth,
                  height: frame ? "auto" : height,
                  marginLeft: -cardWidth / 2,
                  marginTop: -height / 2,
                  zIndex: index + 1,
                  transform: getCardTransform(
                    card,
                    renderProgress,
                    ringRadiusPx,
                    turnRad,
                  ),
                  willChange: "transform",
                  borderRadius: 2,
                  overflow: "hidden",
                  background: resolvedCardBackground,
                  padding: frame ? "6px 6px 22px" : 0,
                  boxShadow: resolvedCardShadow,
                  boxSizing: "border-box",
                }}
              >
                {card.src ? (
                  <img
                    src={card.src}
                    alt=""
                    draggable={false}
                    decoding="async"
                    style={{
                      width: "100%",
                      aspectRatio: "4 / 5",
                      objectFit: "cover",
                      display: "block",
                      borderRadius: 1,
                      filter: "saturate(0.92) contrast(1.02)",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: "100%",
                      aspectRatio: "4 / 5",
                      background: resolvedPlaceholder,
                      borderRadius: 1,
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
        {subLabel ? (
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 40,
              textAlign: "center",
              zIndex: 12,
              fontFamily: "'Space Mono', ui-monospace, monospace",
              fontSize: 11,
              letterSpacing: "0.22em",
              textTransform: "uppercase",
              color: resolvedSubColor,
            }}
          >
            {subLabel}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** @deprecated Use SpiralReveal. */
export const SpiralIn = SpiralReveal;
/** @deprecated Use SpiralRevealProps. */
export type SpiralInProps = SpiralRevealProps;

export default SpiralReveal;
