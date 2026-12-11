"use client";

import * as React from "react";
import { cn } from "@workspace/ui/lib/utils";

/* =====================================================================================
 * HoverTrail — an image trail that turns cursor movement into a ribbon of
 * overlapping photographs.
 *
 * Pointer movement emits one image every `spacing` pixels along the actual
 * path (interpolated between pointer samples, so fast flicks stay connected).
 * Each image is an independent lifetime-driven DOM node with its own rotation,
 * scale, opacity, blur and stacking order. One requestAnimationFrame loop
 * writes transforms directly to pooled elements — React never re-renders in
 * the hot path.
 *
 * Rotation modes:
 *   none        upright
 *   random      random angle inside ±rotationRange
 *   pattern     deterministic sequence (default: +15° steps wrapping at 360°)
 *   velocity    angle follows the smoothed pointer direction
 *   wave        sinusoidal offset by emission index
 *   continuous  slow spin over the image lifetime
 * =================================================================================== */

export type HoverTrailRotationMode =
  | "none"
  | "random"
  | "pattern"
  | "velocity"
  | "wave"
  | "continuous";

export const HOVER_TRAIL_ROTATION_MODES: readonly HoverTrailRotationMode[] = [
  "none",
  "random",
  "pattern",
  "velocity",
  "wave",
  "continuous",
];

/**
 * Default Pattern sequence. Matches the reference: +15° per emitted image,
 * wrapping every 24 cards, so neighbours always differ while the trail keeps
 * a balanced editorial rhythm and passes through upright.
 */
export const DEFAULT_HOVER_TRAIL_ROTATION_PATTERN: number[] = Array.from(
  { length: 24 },
  (_, index) => index * 15,
);

export interface HoverTrailProps {
  /** Image sources cycled along the trail. Prefer square-ish editorial photos. */
  images: string[];
  /** Centered content rendered above the trail. */
  children?: React.ReactNode;
  /** Classes applied to the root canvas. */
  className?: string;
  /** Classes applied to every trail image element. */
  imageClassName?: string;

  /** Base square size in px before container scaling. */
  imageSize?: number;
  /** Width / height ratio. Accepts a number or a `"4 / 5"` style string. */
  aspectRatio?: number | string;
  /** Distance in px the pointer must travel before emitting a new image. */
  spacing?: number;
  /** Hard cap on live trail images; the oldest image is recycled first. */
  maxTrailCount?: number;

  /** Total lifetime of an image in ms. */
  lifetime?: number;
  /** Fade-in duration in ms. */
  fadeInDuration?: number;
  /** Fraction of the lifetime that stays fully opaque before fading, 0–1. */
  fadeOutStart?: number;

  /** Rotation behavior. */
  rotationMode?: HoverTrailRotationMode;
  /** Maximum absolute angle for `random`, in degrees. */
  rotationRange?: number;
  /** Deterministic angle sequence for `pattern`. */
  rotationPattern?: number[];
  /** Spin speed for `continuous`, in degrees per second. */
  rotationSpeed?: number;

  /** Sinusoidal amplitude for `wave`, in degrees. */
  waveAmplitude?: number;
  /** Sinusoidal frequency for `wave`, in radians per emission. */
  waveFrequency?: number;

  /** Minimum base scale assigned at emission. */
  scaleMin?: number;
  /** Maximum base scale assigned at emission. */
  scaleMax?: number;
  /** Final scale multiplier at the end of the fade, 0–1. */
  fadeScale?: number;

  /** Maximum exit blur in px. */
  blurAmount?: number;
  /** Subtle pull of the trail toward the live cursor, 0–1. */
  magneticStrength?: number;

  /** Random position jitter at emission, in px. */
  jitter?: number;
  /** Horizontal emission offset in px. */
  offsetX?: number;
  /** Vertical emission offset in px. */
  offsetY?: number;

  /** Optional color overlay drawn on every image. */
  tintColor?: string;
  /** Overlay opacity, 0–1. */
  tintOpacity?: number;

  /** Image corner radius in px. */
  borderRadius?: number;

  /** Turn emission on or off. Existing images still fade out. */
  enabled?: boolean;
  /** Honor `prefers-reduced-motion` by suppressing the trail. */
  respectReducedMotion?: boolean;

  /** Canvas background. Transparent by default. */
  backgroundColor?: string;

  /** Entrance scale at emission, 0–1. Animates to 1. */
  entranceScale?: number;
  /** Entrance duration in ms. */
  entranceDuration?: number;
}

interface HoverTrailSettings {
  images: string[];
  imageSize: number;
  aspectRatio: number | string;
  spacing: number;
  maxTrailCount: number;
  lifetime: number;
  fadeInDuration: number;
  fadeOutStart: number;
  rotationMode: HoverTrailRotationMode;
  rotationRange: number;
  rotationPattern: number[];
  rotationSpeed: number;
  waveAmplitude: number;
  waveFrequency: number;
  scaleMin: number;
  scaleMax: number;
  fadeScale: number;
  blurAmount: number;
  magneticStrength: number;
  jitter: number;
  offsetX: number;
  offsetY: number;
  tintColor?: string;
  tintOpacity: number;
  borderRadius: number;
  enabled: boolean;
  respectReducedMotion: boolean;
  backgroundColor?: string;
  entranceScale: number;
  entranceDuration: number;
  imageClassName?: string;
}

interface TrailParticle {
  node: TrailNode;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  spin: number;
  baseScale: number;
  createdAt: number;
}

interface TrailNode {
  el: HTMLDivElement;
  img: HTMLImageElement;
  tint: HTMLSpanElement;
}

const ENTRANCE_OPACITY_START = 0.4;
const FADE_POWER = 0.75;
const MAX_EMISSIONS_PER_MOVE = 36;
const MIN_CONTAINER_SCALE = 0.7;
const CONTAINER_REFERENCE_WIDTH = 1280;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function easeOutQuad(value: number) {
  return 1 - (1 - value) * (1 - value);
}

function normalizeSignedAngle(degrees: number) {
  const wrapped = ((degrees + 180) % 360 + 360) % 360;
  return wrapped - 180;
}

function parseAspectRatio(value: number | string | undefined) {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  if (typeof value === "string") {
    const parts = value.split(/[/:]/).map((part) => Number(part.trim()));
    const width = parts[0];
    const height = parts[1];
    if (
      typeof width === "number" &&
      typeof height === "number" &&
      Number.isFinite(width) &&
      Number.isFinite(height) &&
      width > 0 &&
      height > 0
    ) {
      return width / height;
    }
  }
  return 1;
}

function shuffledBag(length: number, previous: number) {
  const indexes = Array.from({ length }, (_, index) => index);
  for (let i = indexes.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = indexes[i];
    const b = indexes[j];
    if (a === undefined || b === undefined) continue;
    indexes[i] = b;
    indexes[j] = a;
  }
  if (indexes.length > 1 && indexes[0] === previous) {
    const first = indexes[0];
    const last = indexes[indexes.length - 1];
    if (first !== undefined && last !== undefined) {
      indexes[0] = last;
      indexes[indexes.length - 1] = first;
    }
  }
  return indexes;
}

export const HoverTrail = React.forwardRef<HTMLDivElement, HoverTrailProps>(
  function HoverTrail(
    {
      images,
      children,
      className,
      imageClassName,
      imageSize = 150,
      aspectRatio = 1,
      spacing = 40,
      maxTrailCount = 40,
      lifetime = 900,
      fadeInDuration = 80,
      fadeOutStart = 0.6,
      rotationMode = "pattern",
      rotationRange = 30,
      rotationPattern = DEFAULT_HOVER_TRAIL_ROTATION_PATTERN,
      rotationSpeed = 45,
      waveAmplitude = 24,
      waveFrequency = 0.55,
      scaleMin = 1,
      scaleMax = 1,
      fadeScale = 0.5,
      blurAmount = 5,
      magneticStrength = 0,
      jitter = 0,
      offsetX = 0,
      offsetY = 0,
      tintColor,
      tintOpacity = 0,
      borderRadius = 4,
      enabled = true,
      respectReducedMotion = true,
      backgroundColor,
      entranceScale = 0.8,
      entranceDuration = 360,
    },
    forwardedRef,
  ) {
    const rootRef = React.useRef<HTMLDivElement | null>(null);
    const layerRef = React.useRef<HTMLDivElement | null>(null);
    const imagesKey = images.join("\u0000");

    const settingsRef = React.useRef<HoverTrailSettings>({
      images,
      imageSize,
      aspectRatio,
      spacing,
      maxTrailCount,
      lifetime,
      fadeInDuration,
      fadeOutStart,
      rotationMode,
      rotationRange,
      rotationPattern,
      rotationSpeed,
      waveAmplitude,
      waveFrequency,
      scaleMin,
      scaleMax,
      fadeScale,
      blurAmount,
      magneticStrength,
      jitter,
      offsetX,
      offsetY,
      tintColor,
      tintOpacity,
      borderRadius,
      enabled,
      respectReducedMotion,
      backgroundColor,
      entranceScale,
      entranceDuration,
      imageClassName,
    });

    React.useEffect(() => {
      settingsRef.current = {
        images,
        imageSize,
        aspectRatio,
        spacing,
        maxTrailCount,
        lifetime,
        fadeInDuration,
        fadeOutStart,
        rotationMode,
        rotationRange,
        rotationPattern,
        rotationSpeed,
        waveAmplitude,
        waveFrequency,
        scaleMin,
        scaleMax,
        fadeScale,
        blurAmount,
        magneticStrength,
        jitter,
        offsetX,
        offsetY,
        tintColor,
        tintOpacity,
        borderRadius,
        enabled,
        respectReducedMotion,
        backgroundColor,
        entranceScale,
        entranceDuration,
        imageClassName,
      };
    });

    // Warm the browser cache and decode every source before the trail asks
    // for them. Decoded images make emission feel instant.
    React.useEffect(() => {
      if (typeof window === "undefined" || !imagesKey) return;
      const sources = imagesKey.split("\u0000").filter(Boolean);
      const handles: HTMLImageElement[] = [];
      for (const source of sources) {
        const image = new window.Image();
        image.decoding = "async";
        image.src = source;
        handles.push(image);
        if (typeof image.decode === "function") {
          image.decode().catch(() => undefined);
        }
      }
      return () => {
        handles.length = 0;
      };
    }, [imagesKey]);

    const setRootRef = React.useCallback(
      (node: HTMLDivElement | null) => {
        rootRef.current = node;
        if (typeof forwardedRef === "function") {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef],
    );

    React.useEffect(() => {
      const hostNode = rootRef.current;
      const layerNode = layerRef.current;
      if (!hostNode || !layerNode) return;

      // Bind non-null locals so nested engine functions keep the narrowed
      // element types (TS does not carry `if` narrowing into closures).
      const host: HTMLDivElement = hostNode;
      const layer: HTMLDivElement = layerNode;

      let disposed = false;
      let raf = 0;
      let prefersReduced = false;
      let metrics = { width: 0, height: 0, scale: 1 };

      const particles: TrailParticle[] = [];
      const pool: TrailNode[] = [];
      const cursor = { x: 0, y: 0, inside: false };
      const velocity = { x: 0, y: 0 };
      let lastPointer: { x: number; y: number } | null = null;
      let totalDistance = 0;
      let lastEmitDistance = 0;
      let emissionIndex = 0;
      let zCounter = 1;
      let bag: number[] = [];
      let bagPosition = 0;
      let lastImageIndex = -1;

      const reducedQuery =
        typeof window.matchMedia === "function"
          ? window.matchMedia("(prefers-reduced-motion: reduce)")
          : null;
      prefersReduced = reducedQuery?.matches ?? false;

      function measure() {
        const nextWidth = host.clientWidth;
        const nextHeight = host.clientHeight;
        const sizeChanged =
          Math.abs(nextWidth - metrics.width) > 1 ||
          Math.abs(nextHeight - metrics.height) > 1;
        metrics = {
          width: nextWidth,
          height: nextHeight,
          scale: clamp(nextWidth / CONTAINER_REFERENCE_WIDTH, MIN_CONTAINER_SCALE, 1),
        };
        if (sizeChanged && particles.length > 0) {
          clearTrail();
        }
      }

      function canEmit() {
        const settings = settingsRef.current;
        if (!settings.enabled) return false;
        if (settings.respectReducedMotion && prefersReduced) return false;
        if (settings.images.length === 0) return false;
        if (settings.maxTrailCount <= 0) return false;
        return true;
      }

      interface PointerGeometry {
        left: number;
        top: number;
        width: number;
        height: number;
        scaleX: number;
        scaleY: number;
      }

      // Read live geometry so ancestor transforms (e.g. the docs fullscreen
      // scale animation) cannot leave the trail mapped to a stale box.
      function readPointerGeometry(): PointerGeometry {
        const rect = host.getBoundingClientRect();
        const layoutWidth = host.clientWidth;
        const layoutHeight = host.clientHeight;
        return {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
          scaleX:
            layoutWidth > 0 && rect.width > 0 ? layoutWidth / rect.width : 1,
          scaleY:
            layoutHeight > 0 && rect.height > 0 ? layoutHeight / rect.height : 1,
        };
      }

      function toLocalPoint(
        clientX: number,
        clientY: number,
        geometry: PointerGeometry,
      ) {
        return {
          x: (clientX - geometry.left) * geometry.scaleX,
          y: (clientY - geometry.top) * geometry.scaleY,
        };
      }

      function createNode(): TrailNode {
        const el = document.createElement("div");
        el.setAttribute("aria-hidden", "true");
        el.style.position = "absolute";
        el.style.left = "0";
        el.style.top = "0";
        el.style.transformOrigin = "center center";
        el.style.pointerEvents = "none";
        el.style.willChange = "transform, opacity, filter";
        el.style.opacity = "0";

        const img = document.createElement("img");
        img.alt = "";
        img.draggable = false;
        img.decoding = "async";
        img.style.display = "block";
        img.style.width = "100%";
        img.style.height = "100%";
        img.style.objectFit = "cover";

        const tint = document.createElement("span");
        tint.setAttribute("aria-hidden", "true");
        tint.style.position = "absolute";
        tint.style.inset = "0";
        tint.style.pointerEvents = "none";
        tint.style.opacity = "0";

        el.appendChild(img);
        el.appendChild(tint);
        layer.appendChild(el);
        return { el, img, tint };
      }

      function acquireNode() {
        const node = pool.pop() ?? createNode();
        node.el.style.display = "block";
        node.el.style.opacity = "0";
        return node;
      }

      function releaseNode(node: TrailNode) {
        node.el.style.display = "none";
        node.el.style.opacity = "0";
        node.el.style.filter = "none";
        pool.push(node);
      }

      function clearTrail() {
        for (const particle of particles) {
          releaseNode(particle.node);
        }
        particles.length = 0;
        lastPointer = null;
        totalDistance = 0;
        lastEmitDistance = 0;
        cursor.inside = false;
        cancelAnimationFrame(raf);
        raf = 0;
      }

      function nextImageIndex() {
        const sourceLength = settingsRef.current.images.length;
        if (sourceLength === 0) return 0;
        if (bag.length !== sourceLength) {
          bag = shuffledBag(sourceLength, lastImageIndex);
          bagPosition = 0;
        }
        if (bagPosition >= bag.length) {
          bag = shuffledBag(sourceLength, lastImageIndex);
          bagPosition = 0;
        }
        const index = bag[bagPosition] ?? 0;
        bagPosition += 1;
        lastImageIndex = index;
        return index;
      }

      function rotationFor(index: number) {
        const settings = settingsRef.current;
        switch (settings.rotationMode) {
          case "none":
            return 0;
          case "random":
            return (Math.random() * 2 - 1) * settings.rotationRange;
          case "pattern": {
            const pattern = settings.rotationPattern;
            if (pattern.length === 0) return 0;
            return pattern[index % pattern.length] ?? 0;
          }
          case "velocity": {
            const speed = Math.hypot(velocity.x, velocity.y);
            if (speed < 0.01) return 0;
            return normalizeSignedAngle(
              (Math.atan2(velocity.y, velocity.x) * 180) / Math.PI,
            );
          }
          case "wave":
            return (
              Math.sin(index * settings.waveFrequency) *
              settings.waveAmplitude
            );
          case "continuous":
          default:
            return 0;
        }
      }

      function emitAt(rawX: number, rawY: number) {
        if (!canEmit()) return;
        const settings = settingsRef.current;

        if (particles.length >= settings.maxTrailCount) {
          const oldest = particles.shift();
          if (oldest) releaseNode(oldest.node);
        }

        const node = acquireNode();
        const size = Math.max(10, settings.imageSize * metrics.scale);
        const ratio = parseAspectRatio(settings.aspectRatio);
        const width = size;
        const height = size / ratio;
        const scale =
          settings.scaleMin +
          Math.random() * Math.max(0, settings.scaleMax - settings.scaleMin);
        const x =
          rawX +
          settings.offsetX +
          (Math.random() * 2 - 1) * settings.jitter * 0.5;
        const y =
          rawY +
          settings.offsetY +
          (Math.random() * 2 - 1) * settings.jitter * 0.5;
        const index = emissionIndex;
        emissionIndex += 1;
        const rotation = rotationFor(index);
        const source = settings.images[nextImageIndex()] ?? settings.images[0] ?? "";

        node.el.style.width = `${width}px`;
        node.el.style.height = `${height}px`;
        node.el.style.zIndex = String(zCounter);
        zCounter += 1;
        node.el.style.opacity = String(ENTRANCE_OPACITY_START);
        node.el.style.filter = "none";
        node.el.style.transform = `translate3d(${x - width / 2}px, ${
          y - height / 2
        }px, 0) rotate(${rotation}deg) scale(${
          settings.entranceScale * scale
        })`;
        node.img.src = source;
        node.img.style.borderRadius = `${Math.max(0, settings.borderRadius)}px`;
        node.img.className = settings.imageClassName ?? "";
        node.tint.style.backgroundColor = settings.tintColor ?? "transparent";
        node.tint.style.opacity = settings.tintColor
          ? String(clamp(settings.tintOpacity, 0, 1))
          : "0";

        particles.push({
          node,
          x,
          y,
          width,
          height,
          rotation,
          spin: settings.rotationMode === "continuous" ? settings.rotationSpeed : 0,
          baseScale: scale,
          createdAt: performance.now(),
        });
        ensureLoop();
      }

      function emitAlongSegment(
        prevX: number,
        prevY: number,
        nextX: number,
        nextY: number,
      ) {
        const settings = settingsRef.current;
        const spacingPx = Math.max(1, settings.spacing * metrics.scale);
        const dx = nextX - prevX;
        const dy = nextY - prevY;
        const segmentLength = Math.hypot(dx, dy);
        if (segmentLength < 0.001) return;

        const previousTotal = totalDistance;
        totalDistance += segmentLength;
        let guard = 0;

        while (
          totalDistance - lastEmitDistance >= spacingPx &&
          guard < MAX_EMISSIONS_PER_MOVE
        ) {
          const emitDistance = lastEmitDistance + spacingPx;
          const fraction = (emitDistance - previousTotal) / segmentLength;
          const x = prevX + dx * clamp(fraction, 0, 1);
          const y = prevY + dy * clamp(fraction, 0, 1);
          emitAt(x, y);
          lastEmitDistance = emitDistance;
          guard += 1;
        }

        if (guard >= MAX_EMISSIONS_PER_MOVE) {
          // A huge jump (tab refocus, synthetic teleport): skip the backlog
          // instead of burning frames catching up.
          lastEmitDistance = totalDistance;
        }
      }

      function processSample(
        clientX: number,
        clientY: number,
        geometry: PointerGeometry,
      ) {
        if (geometry.width < 2 || geometry.height < 2) return;
        const { x, y } = toLocalPoint(clientX, clientY, geometry);
        cursor.x = x;
        cursor.y = y;
        cursor.inside = true;

        if (!canEmit()) {
          lastPointer = { x, y };
          totalDistance = 0;
          lastEmitDistance = 0;
          return;
        }

        if (!lastPointer) {
          lastPointer = { x, y };
          totalDistance = 0;
          lastEmitDistance = 0;
          return;
        }

        const dx = x - lastPointer.x;
        const dy = y - lastPointer.y;
        velocity.x = velocity.x * 0.7 + dx * 0.3;
        velocity.y = velocity.y * 0.7 + dy * 0.3;

        emitAlongSegment(lastPointer.x, lastPointer.y, x, y);
        lastPointer = { x, y };
      }

      function animate(now: number) {
        raf = 0;
        if (disposed) return;
        const settings = settingsRef.current;
        const list = particles;
        let writeIndex = 0;

        for (let i = 0; i < list.length; i += 1) {
          const particle = list[i];
          if (!particle) continue;

          const age = now - particle.createdAt;
          if (age >= settings.lifetime) {
            releaseNode(particle.node);
            continue;
          }

          const entranceProgress = clamp(
            age / Math.max(1, settings.entranceDuration),
            0,
            1,
          );
          const entrance =
            settings.entranceScale +
            (1 - settings.entranceScale) * easeOutQuad(entranceProgress);

          const fadeIn =
            settings.fadeInDuration > 0
              ? clamp(age / settings.fadeInDuration, 0, 1)
              : 1;
          const opacityIn =
            ENTRANCE_OPACITY_START +
            (1 - ENTRANCE_OPACITY_START) * fadeIn;

          const fadeStart = settings.lifetime * clamp(settings.fadeOutStart, 0, 1);
          const fadeProgress =
            fadeStart >= settings.lifetime
              ? 0
              : clamp(
                  (age - fadeStart) / (settings.lifetime - fadeStart),
                  0,
                  1,
                );
          const eased = Math.pow(fadeProgress, FADE_POWER);

          const opacity = clamp(opacityIn * (1 - eased), 0, 1);
          const scale =
            particle.baseScale *
            entrance *
            (1 - (1 - clamp(settings.fadeScale, 0, 1)) * eased);
          const blur = Math.max(0, settings.blurAmount) * eased;
          const rotation =
            particle.rotation + (particle.spin * age) / 1000;

          let x = particle.x;
          let y = particle.y;
          if (settings.magneticStrength > 0 && cursor.inside) {
            const pull = clamp(settings.magneticStrength, 0, 1) * 0.08;
            x += (cursor.x - x) * pull;
            y += (cursor.y - y) * pull;
          }

          const node = particle.node;
          node.el.style.transform = `translate3d(${x - particle.width / 2}px, ${
            y - particle.height / 2
          }px, 0) rotate(${rotation}deg) scale(${scale})`;
          node.el.style.opacity = opacity.toFixed(3);
          node.el.style.filter =
            blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : "none";

          list[writeIndex] = particle;
          writeIndex += 1;
        }

        list.length = writeIndex;

        if (list.length > 0) {
          ensureLoop();
        }
      }

      function ensureLoop() {
        if (raf || disposed) return;
        raf = requestAnimationFrame(animate);
      }

      function handlePointerEnter(event: PointerEvent) {
        const geometry = readPointerGeometry();
        const point = toLocalPoint(event.clientX, event.clientY, geometry);
        cursor.inside = true;
        cursor.x = point.x;
        cursor.y = point.y;
        lastPointer = { x: cursor.x, y: cursor.y };
        totalDistance = 0;
        lastEmitDistance = 0;
        velocity.x = 0;
        velocity.y = 0;
      }

      function handlePointerLeave() {
        cursor.inside = false;
        lastPointer = null;
        totalDistance = 0;
        lastEmitDistance = 0;
        velocity.x = 0;
        velocity.y = 0;
      }

      function handlePointerMove(event: PointerEvent) {
        if (event.pointerType === "touch" && event.buttons === 0) return;
        const geometry = readPointerGeometry();
        const coalesced =
          typeof event.getCoalescedEvents === "function"
            ? event.getCoalescedEvents()
            : [];
        if (coalesced.length > 0) {
          for (const sample of coalesced) {
            processSample(sample.clientX, sample.clientY, geometry);
          }
        } else {
          processSample(event.clientX, event.clientY, geometry);
        }
      }

      function handleReducedMotionChange() {
        prefersReduced = reducedQuery?.matches ?? false;
        if (prefersReduced && settingsRef.current.respectReducedMotion) {
          clearTrail();
        }
      }

      const resizeObserver =
        typeof ResizeObserver !== "undefined"
          ? new ResizeObserver(measure)
          : null;
      resizeObserver?.observe(host);
      window.addEventListener("resize", measure);
      window.addEventListener("scroll", measure, { passive: true });

      host.addEventListener("pointerenter", handlePointerEnter);
      host.addEventListener("pointerleave", handlePointerLeave);
      host.addEventListener("pointercancel", handlePointerLeave);
      host.addEventListener("pointermove", handlePointerMove, {
        passive: true,
      });

      if (reducedQuery) {
        if (typeof reducedQuery.addEventListener === "function") {
          reducedQuery.addEventListener("change", handleReducedMotionChange);
        } else {
          reducedQuery.addListener(handleReducedMotionChange);
        }
      }

      measure();

      return () => {
        disposed = true;
        cancelAnimationFrame(raf);
        raf = 0;
        resizeObserver?.disconnect();
        window.removeEventListener("resize", measure);
        window.removeEventListener("scroll", measure);
        host.removeEventListener("pointerenter", handlePointerEnter);
        host.removeEventListener("pointerleave", handlePointerLeave);
        host.removeEventListener("pointercancel", handlePointerLeave);
        host.removeEventListener("pointermove", handlePointerMove);
        if (reducedQuery) {
          if (typeof reducedQuery.removeEventListener === "function") {
            reducedQuery.removeEventListener(
              "change",
              handleReducedMotionChange,
            );
          } else {
            reducedQuery.removeListener(handleReducedMotionChange);
          }
        }
        particles.length = 0;
        pool.length = 0;
        layer.replaceChildren();
      };
    }, []);

    return (
      <div
        ref={setRootRef}
        data-slot="hover-trail"
        className={cn(
          "relative isolate h-full w-full touch-pan-y overflow-hidden",
          className,
        )}
        style={backgroundColor ? { backgroundColor } : undefined}
      >
        <div
          ref={layerRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
        />
        <div className="relative z-10 flex h-full w-full items-center justify-center">
          {children}
        </div>
      </div>
    );
  },
);

HoverTrail.displayName = "HoverTrail";
