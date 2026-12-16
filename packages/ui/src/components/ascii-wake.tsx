"use client";

import { useEffect, useRef, type CSSProperties } from "react";

export const wakeShapes = [
  "butterfly",
  "sphere",
  "flower",
  "cube",
  "heart",
  "star",
  "ring",
  "wave",
  "spiral",
  "checkerboard",
  "diamond",
  "arrow",
] as const;
export type WakeShape = (typeof wakeShapes)[number];
export interface AsciiWakeProps {
  shape?: WakeShape;
  maskSrc?: string;
  invert?: boolean;
  fontFamily?: string;
  characters?: string;
  color?: string;
  background?: string;
  trailWidth?: number;
  fadeDuration?: number;
  tilt?: number;
  href?: string;
  target?: "_blank" | "_self";
  label?: string;
  className?: string;
  style?: CSSProperties;
}

// The cutouts share a path with the wing so the veins remain open at every size.
const wing =
  "M 3 2 C 13 -25 56 -70 90 -76 C 103 -78 98 -43 91 -19 C 86 -2 73 9 54 16 C 75 13 83 21 78 39 C 76 48 67 52 65 61 Q 60 70 53 62 Q 46 78 37 66 Q 25 74 18 58 C 9 43 7 28 3 13 Z M 13 -3 Q 38 -43 78 -62 Q 49 -36 13 -3 Z M 17 4 Q 47 -22 81 -31 Q 53 -16 17 4 Z M 18 18 Q 42 21 60 45 Q 39 30 18 18 Z M 73 -47 Q 80 -60 86 -58 Q 91 -54 73 -47 Z";
function butterfly(
  x: number,
  y: number,
  path: Path2D,
  ctx: CanvasRenderingContext2D,
) {
  const u = Math.abs(x) * 100,
    v = y * 100;
  const body = (u / 4.2) ** 2 + ((v - 9) / 33) ** 2 < 1;
  const antenna = v < -17 && v > -40 && Math.abs(u - (-v - 17) * 0.52) < 1.9;
  return body || antenna || ctx.isPointInPath(path, u, v, "evenodd");
}
function contains(
  shape: WakeShape,
  x: number,
  y: number,
  path: Path2D,
  ctx: CanvasRenderingContext2D,
) {
  const r = Math.hypot(x, y),
    a = Math.atan2(y, x);
  switch (shape) {
    case "butterfly":
      return butterfly(x, y, path, ctx);
    case "sphere":
      return r < 0.94;
    case "flower": {
      const petalAngle =
        (Math.round(((a + Math.PI / 2) * 5) / (2 * Math.PI)) * 2 * Math.PI) /
          5 -
        Math.PI / 2;
      return (
        r < 0.58 ||
        Math.hypot(
          x - 0.55 * Math.cos(petalAngle),
          y - 0.55 * Math.sin(petalAngle),
        ) < 0.42
      );
    }
    case "cube": {
      const u = Math.abs(x);
      return (
        u < 0.8 &&
        Math.abs(y) < 0.96 - u * 0.55 &&
        Math.abs(y + 0.45 - u * 0.55) > 0.025 &&
        !(u < 0.025 && y > -0.45)
      );
    }
    case "heart": {
      const v = -y * 1.35 + 0.14,
        u = x * 1.13;
      return (u * u + v * v - 1) ** 3 < u * u * v ** 3;
    }
    case "star":
      return (
        r <
        (0.95 * Math.cos(Math.PI / 5)) /
          (Math.cos(
            ((a + Math.PI / 2 + Math.PI * 2) % ((Math.PI * 2) / 5)) -
              Math.PI / 5,
          ) +
            1.15 * Math.abs(Math.sin(2.5 * (a + Math.PI / 2))))
      );
    case "ring":
      return r > 0.54 && r < 0.94;
    case "wave":
      return Math.abs(y - 0.39 * Math.sin(4 * x)) < 0.22 && Math.abs(x) < 0.95;
    case "spiral":
      return r < 0.96 && Math.cos(15 * r - a) > -0.1;
    case "checkerboard":
      return (
        Math.max(Math.abs(x), Math.abs(y)) < 0.9 &&
        (Math.floor((x + 0.9) / 0.3) + Math.floor((y + 0.9) / 0.3)) % 2 === 0
      );
    case "diamond":
      return Math.abs(x) + Math.abs(y) < 0.98;
    case "arrow":
      return (
        (x > -0.92 && x < 0.12 && Math.abs(y) < 0.22) ||
        (x >= 0.08 && x < 0.96 && Math.abs(y) < (0.96 - x) * 0.91)
      );
  }
}

interface Cell {
  x: number;
  y: number;
  strength: number;
  angle: number;
  stamp: number;
  seed: number;
}
type Point = { x: number; y: number };
export const asciiWakeDefaultCharacters = "01";

export function AsciiWake({
  shape = "butterfly",
  maskSrc,
  invert = false,
  fontFamily = "monospace",
  characters = asciiWakeDefaultCharacters,
  color = "#fafafa",
  background = "#050505",
  trailWidth = 42,
  fadeDuration = 850,
  tilt = 28,
  href,
  target,
  label,
  className,
  style,
}: AsciiWakeProps) {
  const linked = Boolean(href);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pulse = useRef<(point?: Point) => void>(() => {});
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const path = new Path2D(wing);
    const alphabet = characters || asciiWakeDefaultCharacters;
    const glyphs = Array.from(alphabet);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0,
      height = 0,
      spacing = 0,
      frame = 0,
      disposed = false;
    let cells: Cell[] = [],
      mask: ImageData | undefined;
    let useAlpha = false;
    let pointer: Point | undefined;
    let release: (Point & { start: number }) | undefined;
    let rings: (Point & { start: number })[] = [];
    const duration = Math.max(16, fadeDuration);
    function draw(now: number) {
      frame = 0;
      if (!ctx || disposed) return;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = color;
      ctx.font = `${spacing * 1.48}px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const ringSpeed = Math.max(width, height) / 700;
      rings = rings.filter((r) => now - r.start < 1100);
      let active = rings.length > 0;
      const radius = Math.max(1, trailWidth);
      const recovery = release
        ? Math.max(0, 1 - (now - release.start) / Math.min(duration, 300)) ** 2
        : 0;
      if (!recovery) release = undefined;
      const center = pointer ?? release;
      const attraction = pointer ? 1 : recovery;
      active ||= recovery > 0;
      ctx.beginPath();
      for (const cell of cells) {
        let power =
          cell.strength * Math.max(0, 1 - (now - cell.stamp) / duration) ** 2;
        active ||= power > 0.012;
        const dx = center ? center.x - cell.x : 0;
        const dy = center ? center.y - cell.y : 0;
        const distance = Math.hypot(dx, dy);
        const focus = pointer ? Math.max(0, 1 - distance / radius) : 0;
        // A wider displacement field bends even the rows outside the binary wake.
        const reach = center ? Math.max(0, 1 - distance / (radius * 1.72)) : 0;
        const pull = 0.78 * reach * reach * attraction;
        let x = cell.x + dx * pull;
        let y = cell.y + dy * pull;
        power = Math.max(power, focus);
        for (const ring of rings) {
          const age = now - ring.start;
          const offset = Math.abs(
            Math.hypot(cell.x - ring.x, cell.y - ring.y) - age * ringSpeed,
          );
          const crest =
            Math.max(0, 1 - offset / (spacing * 3)) * (1 - age / 1100);
          power = Math.max(power, crest);
          const outward =
            (spacing * 0.75 * crest) /
            Math.max(1, Math.hypot(cell.x - ring.x, cell.y - ring.y));
          x += (cell.x - ring.x) * outward;
          y += (cell.y - ring.y) * outward;
        }
        // A dot dwindles to a pinprick before its digit becomes legible.
        const ink = Math.min(1, Math.max(0, (power - 0.08) / 0.37));
        if (ink < 1) {
          const dot = spacing * 0.37 * (1 - ink);
          ctx.moveTo(x + dot, y);
          ctx.arc(x, y, dot, 0, Math.PI * 2);
        }
        if (ink <= 0) continue;
        const level =
          alphabet === asciiWakeDefaultCharacters
            ? Number(cell.seed >= Math.SQRT1_2)
            : Math.min(
                glyphs.length - 1,
                Math.floor(power * glyphs.length + cell.seed * 0.65),
              );
        ctx.save();
        ctx.globalAlpha = ink;
        ctx.translate(x, y);
        ctx.rotate(cell.angle * power);
        ctx.fillText(glyphs[level]!, 0, 0);
        ctx.restore();
      }
      ctx.fill();
      if (active && !motion.matches) schedule();
    }
    function schedule() {
      if (!frame && !disposed) frame = requestAnimationFrame(draw);
    }
    function rebuild() {
      if (!canvas || !ctx || disposed) return;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const size = Math.min(width * 0.82, height * 0.78, 460);
      spacing = Math.max(3.2, size / 61);
      const rowStep = spacing * 1.43;
      cells = [];
      pointer = undefined;
      release = undefined;
      rings = [];
      for (
        let row = -Math.ceil(size / (2 * rowStep));
        row <= size / (2 * rowStep);
        row++
      ) {
        for (
          let col = -Math.ceil(size / (2 * spacing));
          col <= size / (2 * spacing);
          col++
        ) {
          const dx = (col + Math.abs(row % 2) * 0.5) * spacing,
            dy = row * rowStep;
          const x = (dx * 2) / size,
            y = (dy * 2) / size;
          if (Math.abs(x) > 1 || Math.abs(y) > 1 || !size) continue;
          let inside = contains(shape, x, y, path, maskContext);
          if (mask) {
            const mx = Math.min(
                mask.width - 1,
                Math.floor(((x + 1) * mask.width) / 2),
              ),
              my = Math.min(
                mask.height - 1,
                Math.floor(((y + 1) * mask.height) / 2),
              );
            const i = 4 * (my * mask.width + mx);
            const ink =
              1 -
              (0.2126 * mask.data[i]! +
                0.7152 * mask.data[i + 1]! +
                0.0722 * mask.data[i + 2]!) /
                255;
            inside = useAlpha
              ? mask.data[i + 3]! >= 128
              : mask.data[i + 3]! > 80 && ink >= 0.5;
            if (invert) inside = !inside;
          } else if (invert) inside = !inside;
          if (inside)
            cells.push({
              x: width / 2 + dx,
              y: height / 2 + dy,
              strength: 0,
              angle: 0,
              stamp: 0,
              seed: Math.abs(Math.sin(row * 17 + col * 13)),
            });
        }
      }
      schedule();
    }
    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = maskCanvas.height = 256;
    const maskContext = maskCanvas.getContext("2d", {
      willReadFrequently: true,
    })!;
    const image = maskSrc ? new Image() : undefined;
    if (image && maskSrc) {
      image.crossOrigin = "anonymous";
      image.onload = () => {
        if (disposed) return;
        const fit = 256 / Math.max(image.naturalWidth, image.naturalHeight, 1);
        const w = image.naturalWidth * fit,
          h = image.naturalHeight * fit;
        maskContext.drawImage(image, (256 - w) / 2, (256 - h) / 2, w, h);
        try {
          mask = maskContext.getImageData(0, 0, 256, 256);
          const content = maskContext.getImageData(
            Math.floor((256 - w) / 2),
            Math.floor((256 - h) / 2),
            Math.max(1, Math.floor(w)),
            Math.max(1, Math.floor(h)),
          );
          useAlpha = content.data.some((value, i) => i % 4 === 3 && value < 64);
        } catch {
          mask = undefined;
        }
        rebuild();
      };
      image.src = maskSrc;
    }
    function move(e: PointerEvent) {
      if (!canvas || motion.matches) return;
      const rect = canvas.getBoundingClientRect(),
        to = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const from = pointer ?? to;
      pointer = to;
      release = undefined;
      const dx = to.x - from.x,
        dy = to.y - from.y,
        len = dx * dx + dy * dy,
        radius = Math.max(1, trailWidth);
      const now = performance.now();
      for (const cell of cells) {
        const t = len
          ? Math.max(
              0,
              Math.min(
                1,
                ((cell.x - from.x) * dx + (cell.y - from.y) * dy) / len,
              ),
            )
          : 0;
        const distance = Math.hypot(
          cell.x - from.x - t * dx,
          cell.y - from.y - t * dy,
        );
        if (distance >= radius) continue;
        const strength = 1 - (distance / radius) ** 2;
        const previous =
          cell.strength * Math.max(0, 1 - (now - cell.stamp) / duration) ** 2;
        cell.strength = Math.max(strength, previous);
        cell.stamp = now;
        cell.angle =
          (((to.x - cell.x) /
            Math.max(1, Math.hypot(to.x - cell.x, to.y - cell.y))) *
            tilt *
            Math.PI) /
          180;
      }
      schedule();
    }
    const leave = () => {
      if (!pointer) return;
      // Start release at exit even if the pointer has rested here for seconds.
      const now = performance.now();
      for (const cell of cells) {
        const focus =
          1 -
          Math.hypot(pointer.x - cell.x, pointer.y - cell.y) /
            Math.max(1, trailWidth);
        if (focus <= 0) continue;
        const remaining =
          cell.strength * Math.max(0, 1 - (now - cell.stamp) / duration) ** 2;
        cell.strength = Math.max(remaining, focus);
        cell.stamp = now;
      }
      release = { ...pointer, start: now };
      pointer = undefined;
      schedule();
    };
    pulse.current = (point) => {
      if (motion.matches) return;
      rings = [
        ...rings.slice(-4),
        {
          ...(point ?? { x: width / 2, y: height / 2 }),
          start: performance.now(),
        },
      ];
      schedule();
    };
    const observer = new ResizeObserver(rebuild);
    observer.observe(canvas);
    rebuild();
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerdown", move);
    canvas.addEventListener("pointerleave", leave);
    canvas.addEventListener("pointercancel", leave);
    motion.addEventListener("change", rebuild);
    return () => {
      disposed = true;
      pulse.current = () => {};
      cancelAnimationFrame(frame);
      observer.disconnect();
      if (image) image.onload = null;
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerdown", move);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("pointercancel", leave);
      motion.removeEventListener("change", rebuild);
    };
  }, [
    shape,
    maskSrc,
    invert,
    fontFamily,
    characters,
    color,
    trailWidth,
    fadeDuration,
    tilt,
    linked,
  ]);
  const props = {
    className,
    style: {
      display: "block",
      width: "100%",
      height: "100%",
      minHeight: 120,
      border: 0,
      padding: 0,
      background,
      cursor: href ? "pointer" : "crosshair",
      ...style,
    },
    "aria-label":
      label ?? (href ? "Open link" : "Send a ripple through the ASCII shape"),
    onClick: (e: React.MouseEvent<HTMLElement>) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      pulse.current(
        rect && e.detail
          ? { x: e.clientX - rect.left, y: e.clientY - rect.top }
          : undefined,
      );
    },
  };
  const art = (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ width: "100%", height: "100%", display: "block" }}
    />
  );
  return href ? (
    <a
      {...props}
      href={href}
      target={target}
      rel={target === "_blank" ? "noopener noreferrer" : undefined}
    >
      {art}
    </a>
  ) : (
    <button {...props} type="button">
      {art}
    </button>
  );
}
