"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type TransitionEvent as ReactTransitionEvent,
} from "react";

export interface BookGalleryPage {
  /** Front face image. Also becomes the poster when frontVideo is set. */
  frontImage?: string;
  /** Front face video URL. Takes over the front face; the image is its poster. */
  frontVideo?: string;
  /** Back face image. Also becomes the poster when backVideo is set. */
  backImage?: string;
  /** Back face video URL. Takes over the back face; the image is its poster. */
  backVideo?: string;
  /** Accessible description of the front face. Defaults to "Page N front". */
  frontAlt?: string;
  /** Accessible description of the back face. Defaults to "Page N back". */
  backAlt?: string;
}

export type BookGalleryTheme = "light" | "dark" | "system";
export type BookGallerySurface = "solid" | "frosted";

export interface BookGalleryProps {
  pages: readonly BookGalleryPage[];
  /** Page width in px before the responsive fit scale. Default 250. */
  pageWidth?: number;
  /** Page height in px before the responsive fit scale. Default 350. */
  pageHeight?: number;
  /** Page corner radius in px. Default 22. */
  cornerRadius?: number;
  /** Camera distance in px. Default 1000. */
  perspective?: number;
  /** Flip a page by clicking it or pressing Enter/Space while focused. Default true. */
  click?: boolean;
  /** Drag a page around its spine. Default true. */
  drag?: boolean;
  /** Advance the first closed page on a timer. Off by default. */
  autoFlip?: boolean;
  /** Seconds between automatic flips, clamped to 0.8–30. Default 2.5. */
  interval?: number;
  /** Pause auto-flip while the pointer is over the book. Default true. */
  pauseOnHover?: boolean;
  /** Face finish: `solid` matches the reference; `frosted` renders glass faces. Default `solid`. */
  surface?: BookGallerySurface;
  /** Frost colour for frosted faces. Default `rgba(255, 255, 255, 0.16)`. */
  surfaceFrost?: string;
  /** Backdrop blur in px for frosted faces. Default 18. */
  surfaceBlur?: number;
  /** Inset media mat in px for frosted faces. Default 10. */
  surfaceMat?: number;
  /** Show the warm halo behind the book. Off by default. */
  glow?: boolean;
  /** Halo colour. Default `rgba(255, 208, 160, 0.9)`. */
  glowColor?: string;
  /** Halo opacity, 0–1. Default 0.55. */
  glowStrength?: number;
  /** Halo size multiplier, 0.3–2.5. Default 1. */
  glowSpread?: number;
  /** Any CSS background for the stage. Defaults to white in light and black in dark. */
  background?: string;
  /** Cover image URL rendered behind the book. */
  backgroundImage?: string;
  /** Cover image opacity, 0–1. Default 1. */
  backgroundImageOpacity?: number;
  /** Tint laid over the stage. Defaults to black in dark and white in light. */
  overlayColor?: string;
  /** Tint opacity, 0–1. Defaults to 0.3 in dark and 0 in light. */
  overlayOpacity?: number;
  /** Display title behind the book. Empty string hides it. Default empty. */
  title?: string;
  /** Title colour before the difference blend. Default `#FFFFFF`. */
  titleColor?: string;
  /** Title font stack. Defaults to Inter Display. */
  titleFontFamily?: string;
  /** Title size in px at a 700px reference stage, scaled with the container. Default 120. */
  titleFontSize?: number | string;
  /** Title weight. Default 400. */
  titleFontWeight?: number;
  /** Title line height. Default 0.9. */
  titleLineHeight?: number | string;
  /** Title letter spacing. Default `-0.04em`. */
  titleLetterSpacing?: string;
  /** Hint shown at the top of the stage. Hidden by default; pass a string to show it. */
  hint?: string | null;
  /** Hint colour. Defaults to white in dark and ink in light. */
  hintColor?: string;
  /** Hint font stack. Defaults to Unbounded. */
  hintFontFamily?: string;
  /** Hint size in px. Default 16. */
  hintFontSize?: number;
  /** Follow the surrounding page theme, or force a colour scheme. Default `system`. */
  theme?: BookGalleryTheme;
  /** Accessible name for the gallery region. Default `Book gallery`. */
  ariaLabel?: string;
  className?: string;
}

const TRANSITION_MS = 540;
const STAGGER_MS = 85;
const EASE = "cubic-bezier(0.72, 0, 0.18, 1)";
const DRAG_THRESHOLD = 6;
const TITLE_SCALE_BASE = 700;
const RELEASE_GUARD_MS = 300;

const defaultBackgrounds = { light: "#ffffff", dark: "#000000" } as const;
const defaultHintColors = { light: "#111111", dark: "#ffffff" } as const;
const defaultOverlay = {
  light: { color: "#ffffff", opacity: 0 },
  dark: { color: "#000000", opacity: 0.3 },
} as const;
const solidSurfaces = {
  light: "linear-gradient(135deg, #f5f5f5 0%, #d4d4d4 100%)",
  dark: "linear-gradient(135deg, #2a2a2e 0%, #18181b 100%)",
} as const;

const baseLayer: CSSProperties = { position: "absolute", inset: 0 };
const mediaStyle: CSSProperties = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
  objectPosition: "center",
  display: "block",
  userSelect: "none",
  pointerEvents: "none",
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: number | undefined, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function toAngle(value: number) {
  return -(Math.acos(clamp(value, -1, 1)) * 180) / Math.PI;
}

function spineGradient(back: boolean) {
  return `linear-gradient(${back ? 270 : 90}deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0.08) 5%, rgba(255,255,255,0.05) 9%, rgba(0,0,0,0) 16%)`;
}

function scaleFontSize(
  value: number | string | undefined,
  scale: number,
): number | string {
  if (typeof value === "number" && Number.isFinite(value)) return value * scale;
  if (typeof value === "string") {
    const match = /^(-?[\d.]+)px$/.exec(value.trim());
    if (match) return `${parseFloat(match[1]!) * scale}px`;
    return value;
  }
  return 120 * scale;
}

function resolveBookGalleryTheme(
  theme: BookGalleryTheme,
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

const styles = `
.dvu-book-gallery { min-height:320px; }
.dvu-book-gallery .dvu-book-page { outline:none; }
.dvu-book-gallery .dvu-book-page:focus-visible { outline:2px solid #8ec5ff; outline-offset:4px; }
@media (prefers-reduced-motion:reduce) {
  .dvu-book-gallery *, .dvu-book-gallery *::before, .dvu-book-gallery *::after { transition-duration:0ms!important; transition-delay:0ms!important; }
}`;

interface GalleryState {
  open: boolean[];
  lag: number[];
  driftLag: number;
}

type GalleryAction =
  | { kind: "fit"; count: number }
  | { kind: "toggle"; index: number }
  | { kind: "release"; index: number; open: boolean }
  | { kind: "advance" }
  | { kind: "shutAll" };

function createGalleryState(count: number): GalleryState {
  return {
    open: Array.from({ length: count }, () => false),
    lag: Array.from({ length: count }, () => 0),
    driftLag: 0,
  };
}

function galleryReducer(state: GalleryState, action: GalleryAction): GalleryState {
  switch (action.kind) {
    case "fit": {
      if (state.open.length === action.count) return state;
      return {
        open: Array.from({ length: action.count }, (_, index) =>
          Boolean(state.open[index]),
        ),
        lag: Array.from({ length: action.count }, () => 0),
        driftLag: 0,
      };
    }
    case "toggle": {
      const target = action.index;
      if (target < 0 || target >= state.open.length) return state;
      const open = state.open.slice();
      const wasOpen = Boolean(open[target]);
      open[target] = !wasOpen;
      const lag = Array.from({ length: open.length }, () => 0);
      let order = 0;
      if (wasOpen) {
        for (let index = open.length - 1; index > target; index--) {
          if (open[index]) {
            open[index] = false;
            lag[index] = order++ * STAGGER_MS;
          }
        }
      } else {
        for (let index = 0; index < target; index++) {
          if (!open[index]) {
            open[index] = true;
            lag[index] = order++ * STAGGER_MS;
          }
        }
      }
      lag[target] = order * STAGGER_MS;
      return {
        open,
        lag,
        driftLag: open.some(Boolean) ? 0 : Math.max(0, ...lag),
      };
    }
    case "release": {
      const target = action.index;
      if (target < 0 || target >= state.open.length) return state;
      const base =
        state.open[target] === action.open
          ? { ...state, lag: Array.from({ length: state.open.length }, () => 0) }
          : galleryReducer(state, { kind: "toggle", index: target });
      const lag = base.lag.slice();
      lag[target] = 0;
      return { ...base, lag, driftLag: 0 };
    }
    case "advance": {
      const firstClosed = state.open.indexOf(false);
      return firstClosed >= 0
        ? galleryReducer(state, { kind: "toggle", index: firstClosed })
        : galleryReducer(state, { kind: "shutAll" });
    }
    case "shutAll": {
      if (!state.open.some(Boolean)) return state;
      const lag = Array.from({ length: state.open.length }, () => 0);
      let order = 0;
      for (let index = state.open.length - 1; index >= 0; index--) {
        if (state.open[index]) lag[index] = order++ * STAGGER_MS;
      }
      return {
        open: Array.from({ length: state.open.length }, () => false),
        lag,
        driftLag: Math.max(0, (order - 1) * STAGGER_MS),
      };
    }
  }
}

interface FaceMedia {
  kind: "image" | "video" | "none";
  src: string;
  poster: string;
  alt: string;
}

interface PageLeaf {
  front: FaceMedia;
  back: FaceMedia;
}

function toFaceMedia(
  image: string | undefined,
  video: string | undefined,
  alt: string,
): FaceMedia {
  const imageSrc = image?.trim() ?? "";
  const videoSrc = video?.trim() ?? "";
  if (videoSrc) return { kind: "video", src: videoSrc, poster: imageSrc, alt };
  if (imageSrc) return { kind: "image", src: imageSrc, poster: "", alt };
  return { kind: "none", src: "", poster: "", alt };
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  span: number;
  baseCos: number;
  moved: boolean;
  lastX: number;
  lastT: number;
  speed: number;
}

interface BookFaceProps {
  media: FaceMedia;
  back: boolean;
  radius: number;
  frosted: boolean;
  frostColor: string;
  frostBlur: number;
  frostMat: number;
  solidSurface: string;
  grounded: boolean;
  playing: boolean;
}

function BookFace({
  media,
  back,
  radius,
  frosted,
  frostColor,
  frostBlur,
  frostMat,
  solidSurface,
  grounded,
  playing,
}: BookFaceProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (playing) {
      const promise = video.play();
      if (promise && typeof promise.catch === "function") {
        promise.catch(() => {});
      }
    } else {
      video.pause();
    }
  }, [playing, media.src]);

  const faceRadius = back
    ? `${radius}px 0 0 ${radius}px`
    : `0 ${radius}px ${radius}px 0`;
  const matRadiusValue = Math.max(0, radius - frostMat);
  const matRadius = back
    ? `${matRadiusValue}px 2px 2px ${matRadiusValue}px`
    : `2px ${matRadiusValue}px ${matRadiusValue}px 2px`;

  const mediaNode =
    media.kind === "video" ? (
      <video
        ref={videoRef}
        src={media.src}
        poster={media.poster || undefined}
        muted
        loop
        playsInline
        preload="metadata"
        aria-label={media.alt}
        style={mediaStyle}
      />
    ) : media.kind === "image" ? (
      <img src={media.src} alt={media.alt} draggable={false} style={mediaStyle} />
    ) : null;

  return (
    <div
      className="dvu-book-face"
      style={{
        ...baseLayer,
        overflow: "hidden",
        borderRadius: faceRadius,
        backfaceVisibility: "hidden",
        WebkitBackfaceVisibility: "hidden",
        background: frosted ? "transparent" : solidSurface,
        boxShadow: grounded
          ? "0 1px 3px rgba(0,0,0,0.2), 0 22px 40px -20px rgba(0,0,0,0.6)"
          : "0 1px 3px rgba(0,0,0,0.16)",
        transform: back
          ? "rotateY(180deg) translateZ(0.01px)"
          : "translateZ(0.01px)",
      }}
    >
      {frosted ? (
        <>
          <div
            style={{
              ...baseLayer,
              background: frostColor,
              backdropFilter: `blur(${frostBlur}px) saturate(140%)`,
              WebkitBackdropFilter: `blur(${frostBlur}px) saturate(140%)`,
            }}
          />
          <div
            style={{
              ...baseLayer,
              borderRadius: faceRadius,
              boxShadow:
                "inset 0 0 0 1px rgba(255,255,255,0.32), inset 0 1px 0 rgba(255,255,255,0.45)",
              pointerEvents: "none",
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: frostMat,
              overflow: "hidden",
              borderRadius: matRadius,
              background: "rgba(0,0,0,0.25)",
              boxShadow: "0 2px 10px rgba(0,0,0,0.25)",
            }}
          >
            {mediaNode}
          </div>
        </>
      ) : (
        mediaNode
      )}
      <div
        style={{
          ...baseLayer,
          pointerEvents: "none",
          background: spineGradient(back),
        }}
      />
    </div>
  );
}

interface BookPageProps {
  leaf: PageLeaf;
  index: number;
  total: number;
  open: boolean;
  lag: number;
  width: number;
  height: number;
  radius: number;
  calm: boolean;
  frosted: boolean;
  frostColor: string;
  frostBlur: number;
  frostMat: number;
  solidSurface: string;
  allowClick: boolean;
  allowDrag: boolean;
  frontPlaying: boolean;
  backPlaying: boolean;
  onFlip: (index: number) => void;
  onRelease: (index: number, open: boolean) => void;
}

function BookPage({
  leaf,
  index,
  total,
  open,
  lag,
  width,
  height,
  radius,
  calm,
  frosted,
  frostColor,
  frostBlur,
  frostMat,
  solidSurface,
  allowClick,
  allowDrag,
  frontPlaying,
  backPlaying,
  onFlip,
  onRelease,
}: BookPageProps) {
  const dragRef = useRef<DragState | null>(null);
  const [dragAngle, setDragAngle] = useState<number | null>(null);
  const [customDuration, setCustomDuration] = useState<number | null>(null);

  const openAngle = open ? -180 : 0;
  const dragging = dragAngle !== null;
  const duration = calm ? 0 : customDuration ?? TRANSITION_MS;
  const delay = calm || customDuration !== null ? 0 : lag;
  const zIndex = dragging ? total * 2 + 4 : open ? total + 1 + index : total - index;
  const transition = dragging
    ? "none"
    : `transform ${duration}ms ${EASE} ${delay}ms, z-index 0ms linear ${delay + duration / 2}ms`;
  const cursor = dragging
    ? "grabbing"
    : allowDrag
      ? "grab"
      : allowClick
        ? "pointer"
        : "default";

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      event.stopPropagation();
      if (
        (event.pointerType === "mouse" && event.button !== 0) ||
        (!allowClick && !allowDrag)
      ) {
        return;
      }
      const parent = event.currentTarget.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        span: Math.max(1, rect.width),
        baseCos: open ? -1 : 1,
        moved: false,
        lastX: event.clientX,
        lastT: event.timeStamp,
        speed: 0,
      };
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture can fail for synthetic or already-released pointers.
      }
    },
    [allowClick, allowDrag, open],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.moved) {
        if (Math.abs(dx) < DRAG_THRESHOLD) {
          if (Math.abs(dy) > 12) dragRef.current = null;
          return;
        }
        if (!allowDrag) {
          dragRef.current = null;
          return;
        }
        drag.moved = true;
        setCustomDuration(null);
      }
      const elapsed = Math.max(1, event.timeStamp - drag.lastT);
      drag.speed = drag.speed * 0.6 + ((event.clientX - drag.lastX) / elapsed) * 0.4;
      drag.lastX = event.clientX;
      drag.lastT = event.timeStamp;
      setDragAngle(toAngle(drag.baseCos + dx / drag.span));
    },
    [allowDrag],
  );

  const finishDrag = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      dragRef.current = null;
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Pointer capture can fail for synthetic or already-released pointers.
      }
      if (!drag.moved) {
        if (!cancelled && allowClick) {
          setCustomDuration(null);
          onFlip(index);
        }
        return;
      }
      let targetOpen: boolean;
      let fromAngle: number;
      if (cancelled) {
        targetOpen = open;
        fromAngle = dragAngle ?? openAngle;
      } else {
        const angle = toAngle(
          drag.baseCos + (event.clientX - drag.startX) / drag.span,
        );
        targetOpen = angle < -90;
        if (Math.abs(drag.speed) > 0.45) targetOpen = drag.speed < 0;
        fromAngle = angle;
      }
      const remaining = Math.abs((targetOpen ? -180 : 0) - fromAngle);
      setCustomDuration(
        remaining < 0.5
          ? null
          : Math.max(160, (TRANSITION_MS * remaining) / 180),
      );
      setDragAngle(null);
      onRelease(index, targetOpen);
    },
    [allowClick, dragAngle, index, onFlip, onRelease, open, openAngle],
  );

  const onPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => finishDrag(event, false),
    [finishDrag],
  );

  const onPointerCancel = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => finishDrag(event, true),
    [finishDrag],
  );

  const onTransitionEnd = (event: ReactTransitionEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget && event.propertyName === "transform") {
      setCustomDuration(null);
    }
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!allowClick) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      event.stopPropagation();
      setCustomDuration(null);
      onFlip(index);
    }
  };

  return (
    <div
      role={allowClick ? "button" : undefined}
      aria-pressed={allowClick ? open : undefined}
      aria-label={`Page ${index + 1}`}
      tabIndex={allowClick ? 0 : -1}
      className="dvu-book-page"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClick={(event) => event.stopPropagation()}
      onTransitionEnd={onTransitionEnd}
      onKeyDown={onKeyDown}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width,
        height,
        cursor,
        userSelect: "none",
        WebkitUserSelect: "none",
        transformOrigin: "0% 50%",
        transformStyle: "preserve-3d",
        transform: `rotateY(${dragging ? dragAngle : openAngle}deg)`,
        zIndex,
        transition,
        WebkitTapHighlightColor: "transparent",
        touchAction: allowDrag ? "pan-y" : "manipulation",
      }}
    >
      <BookFace
        media={leaf.front}
        back={false}
        radius={radius}
        frosted={frosted}
        frostColor={frostColor}
        frostBlur={frostBlur}
        frostMat={frostMat}
        solidSurface={solidSurface}
        grounded={index === total - 1}
        playing={frontPlaying || (dragging && leaf.front.kind === "video")}
      />
      <BookFace
        media={leaf.back}
        back
        radius={radius}
        frosted={frosted}
        frostColor={frostColor}
        frostBlur={frostBlur}
        frostMat={frostMat}
        solidSurface={solidSurface}
        grounded={index === 0}
        playing={backPlaying || (dragging && leaf.back.kind === "video")}
      />
    </div>
  );
}

export function BookGallery({
  pages,
  pageWidth = 250,
  pageHeight = 350,
  cornerRadius = 22,
  perspective = 1000,
  click = true,
  drag = true,
  autoFlip = false,
  interval = 2.5,
  pauseOnHover = true,
  surface = "solid",
  surfaceFrost = "rgba(255, 255, 255, 0.16)",
  surfaceBlur = 18,
  surfaceMat = 10,
  glow = false,
  glowColor = "rgba(255, 208, 160, 0.9)",
  glowStrength = 0.55,
  glowSpread = 1,
  background,
  backgroundImage,
  backgroundImageOpacity = 1,
  overlayColor,
  overlayOpacity,
  title = "",
  titleColor = "#FFFFFF",
  titleFontFamily = '"Inter Display", Inter, system-ui, sans-serif',
  titleFontSize = 120,
  titleFontWeight = 400,
  titleLineHeight = 0.9,
  titleLetterSpacing = "-0.04em",
  hint = null,
  hintColor,
  hintFontFamily = '"Unbounded", "Inter Display", system-ui, sans-serif',
  hintFontSize = 16,
  theme = "system",
  ariaLabel = "Book gallery",
  className = "",
}: BookGalleryProps) {
  const root = useRef<HTMLDivElement>(null);
  const leaves = useMemo<PageLeaf[]>(
    () =>
      pages.map((page, index) => ({
        front: toFaceMedia(
          page.frontImage,
          page.frontVideo,
          page.frontAlt || `Page ${index + 1} front`,
        ),
        back: toFaceMedia(
          page.backImage,
          page.backVideo,
          page.backAlt || `Page ${index + 1} back`,
        ),
      })),
    [pages],
  );
  const count = leaves.length;

  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(
    theme === "light" ? "light" : theme === "dark" ? "dark" : "light",
  );

  useEffect(() => {
    if (theme !== "system") {
      setResolvedTheme(theme);
      return;
    }
    const target = root.current;
    if (!target) return;
    const resolve = () => setResolvedTheme(resolveBookGalleryTheme(theme, target));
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

  const [calm, setCalm] = useState(false);
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setCalm(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const [inView, setInView] = useState(false);
  const [documentVisible, setDocumentVisible] = useState(true);
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.05 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (typeof document === "undefined") return;
    const update = () => setDocumentVisible(document.visibilityState !== "hidden");
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  const active = inView && documentVisible;

  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    let frame = 0;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      const w = node.clientWidth || rect.width;
      const h = node.clientHeight || rect.height;
      setSize((previous) =>
        Math.abs(previous.w - w) < 0.5 && Math.abs(previous.h - h) < 0.5
          ? previous
          : { w, h },
      );
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    measure();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(schedule);
      observer.observe(node);
    }
    window.addEventListener("resize", schedule);
    window.addEventListener("orientationchange", schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("orientationchange", schedule);
    };
  }, []);

  const [state, dispatch] = useReducer(galleryReducer, count, createGalleryState);
  const [hovering, setHovering] = useState(false);
  const [interacting, setInteracting] = useState(false);

  useEffect(() => {
    dispatch({ kind: "fit", count });
  }, [count]);

  const handleFlip = useCallback((index: number) => {
    dispatch({ kind: "toggle", index });
  }, []);
  const lastRelease = useRef(0);
  const handleRelease = useCallback((index: number, open: boolean) => {
    lastRelease.current = Date.now();
    dispatch({ kind: "release", index, open });
  }, []);
  const handleBackgroundClick = useCallback(() => {
    if (Date.now() - lastRelease.current < RELEASE_GUARD_MS) return;
    dispatch({ kind: "shutAll" });
  }, []);

  const intervalMs = clamp(finiteOr(interval, 2.5), 0.8, 30) * 1000;
  useEffect(() => {
    if (
      !autoFlip ||
      !active ||
      calm ||
      count === 0 ||
      interacting ||
      (pauseOnHover && hovering)
    ) {
      return;
    }
    const timer = setTimeout(() => dispatch({ kind: "advance" }), intervalMs);
    return () => clearTimeout(timer);
  }, [
    autoFlip,
    active,
    calm,
    count,
    interacting,
    pauseOnHover,
    hovering,
    intervalMs,
    state.open,
  ]);

  const width = clamp(finiteOr(pageWidth, 250), 40, 2000);
  const height = clamp(finiteOr(pageHeight, 350), 40, 2000);
  const radius = clamp(finiteOr(cornerRadius, 22), 0, 400);
  const camera = clamp(finiteOr(perspective, 1000), 100, 10000);
  const frosted = surface === "frosted";
  const frost = surfaceFrost;
  const blur = clamp(finiteOr(surfaceBlur, 18), 0, 60);
  const mat = clamp(finiteOr(surfaceMat, 10), 0, 60);
  const glowOpacity = clamp(finiteOr(glowStrength, 0.55), 0, 1);
  const spread = clamp(finiteOr(glowSpread, 1), 0.3, 2.5);

  const anyOpen = state.open.some(Boolean);
  const firstClosed = state.open.indexOf(false);
  const lastOpen = state.open.lastIndexOf(true);
  const duration = calm ? 0 : TRANSITION_MS;
  const drift = anyOpen ? width / 2 : 0;
  const playingAllowed = active && !calm;

  const cardScale =
    !size.w || !size.h
      ? 1
      : clamp(
          Math.min((size.w * 0.88) / (width * 2), (size.h * 0.8) / height),
          0.32,
          1.75,
        );
  const textScale =
    !size.w || !size.h
      ? 1
      : clamp(Math.min(size.w, size.h * 1.4) / TITLE_SCALE_BASE, 0.32, 2.4);
  const glowWidth = (anyOpen ? 2.3 : 1.35) * width * spread;
  const glowHeight = height * 0.32 * spread;

  const overlayDefaults = defaultOverlay[resolvedTheme];
  const resolvedOverlayColor = overlayColor ?? overlayDefaults.color;
  const resolvedOverlayOpacity = clamp(
    finiteOr(overlayOpacity, overlayDefaults.opacity),
    0,
    1,
  );
  const showHint = hint !== null && hint !== "";

  return (
    <div
      ref={root}
      role="region"
      aria-label={ariaLabel}
      className={`dvu-book-gallery ${className}`}
      onClick={handleBackgroundClick}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        isolation: "isolate",
        background: background ?? defaultBackgrounds[resolvedTheme],
      }}
    >
      <style>{styles}</style>
      {backgroundImage ? (
        <img
          src={backgroundImage}
          alt=""
          aria-hidden="true"
          draggable={false}
          style={{
            ...baseLayer,
            ...mediaStyle,
            position: "absolute",
            opacity: clamp(finiteOr(backgroundImageOpacity, 1), 0, 1),
            zIndex: 0,
          }}
        />
      ) : null}
      <div
        aria-hidden="true"
        style={{
          ...baseLayer,
          zIndex: 1,
          pointerEvents: "none",
          background: resolvedOverlayColor,
          opacity: resolvedOverlayOpacity,
        }}
      />
      {title ? (
        <div
          aria-hidden="true"
          style={{
            ...baseLayer,
            zIndex: 2,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 4%",
            pointerEvents: "none",
            mixBlendMode: "difference",
          }}
        >
          <div
            style={{
              fontFamily: titleFontFamily,
              fontSize: scaleFontSize(titleFontSize, textScale),
              fontWeight: titleFontWeight,
              lineHeight: titleLineHeight,
              letterSpacing: titleLetterSpacing,
              color: titleColor,
              margin: 0,
              textAlign: "center",
              whiteSpace: "pre-wrap",
              overflowWrap: "break-word",
              maxWidth: "100%",
              userSelect: "none",
            }}
          >
            {title}
          </div>
        </div>
      ) : null}
      {showHint ? (
        <p
          style={{
            position: "absolute",
            left: "50%",
            top: 13,
            transform: "translateX(-50%)",
            zIndex: 4,
            margin: 0,
            color: hintColor ?? defaultHintColors[resolvedTheme],
            fontFamily: hintFontFamily,
            fontSize: hintFontSize,
            fontWeight: 300,
            lineHeight: 1.2,
            letterSpacing: 0,
            whiteSpace: "pre-wrap",
            textAlign: "center",
            maxWidth: "calc(100% - 24px)",
            userSelect: "none",
            pointerEvents: "none",
          }}
        >
          {hint}
        </p>
      ) : null}
      {count > 0 ? (
        <div
          style={{
            ...baseLayer,
            zIndex: 3,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              position: "relative",
              width,
              height,
              flexShrink: 0,
              transform: `scale(${cardScale})`,
              transformOrigin: "50% 50%",
            }}
          >
            {glow ? (
              <>
                <div
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: width / 2 - glowWidth / 2,
                    top: height - glowHeight * 0.42,
                    width: glowWidth,
                    height: glowHeight,
                    background: `radial-gradient(closest-side, ${glowColor}, transparent)`,
                    opacity: glowOpacity,
                    pointerEvents: "none",
                    transition: `left ${duration}ms ${EASE}, width ${duration}ms ${EASE}`,
                  }}
                />
                <div
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: width / 2 - glowWidth * 0.36,
                    top: height - 6,
                    width: glowWidth * 0.72,
                    height: 16,
                    background:
                      "radial-gradient(closest-side, rgba(0,0,0,0.55), transparent)",
                    pointerEvents: "none",
                    transition: `left ${duration}ms ${EASE}, width ${duration}ms ${EASE}`,
                  }}
                />
              </>
            ) : null}
            <div
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setHovering(true);
              }}
              onPointerLeave={() => setHovering(false)}
              onPointerDownCapture={() => setInteracting(true)}
              onPointerUpCapture={() => setInteracting(false)}
              onPointerCancelCapture={() => setInteracting(false)}
              style={{
                position: "relative",
                width,
                height,
                perspective: camera,
                perspectiveOrigin: "0% 50%",
                transform: `translateX(${drift}px)`,
                transition: `transform ${duration}ms ${EASE} ${calm ? 0 : state.driftLag}ms`,
                pointerEvents: "auto",
              }}
            >
              {leaves.map((leaf, index) => (
                <BookPage
                  key={index}
                  leaf={leaf}
                  index={index}
                  total={count}
                  open={Boolean(state.open[index])}
                  lag={state.lag[index] ?? 0}
                  width={width}
                  height={height}
                  radius={radius}
                  calm={calm}
                  frosted={frosted}
                  frostColor={frost}
                  frostBlur={blur}
                  frostMat={mat}
                  solidSurface={solidSurfaces[resolvedTheme]}
                  allowClick={click}
                  allowDrag={drag}
                  frontPlaying={
                    playingAllowed && !state.open[index] && index === firstClosed
                  }
                  backPlaying={
                    playingAllowed && Boolean(state.open[index]) && index === lastOpen
                  }
                  onFlip={handleFlip}
                  onRelease={handleRelease}
                />
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
