"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import * as THREE from "three";

export interface ArcflowItem {
  src: string;
  title: string;
  subtitle?: string;
  type?: "image" | "video";
  poster?: string;
  href?: string;
  alt?: string;
}

export type ArcflowTheme = "light" | "dark" | "system";

export interface ArcflowGalleryProps {
  items: readonly ArcflowItem[];
  cardWidth?: number;
  cardHeight?: number;
  gap?: number;
  cornerRadius?: number;
  curvature?: number;
  smoothing?: number;
  drift?: number;
  intro?: boolean;
  /** Follow the surrounding page theme, or force a colour scheme. */
  theme?: ArcflowTheme;
  /** Any CSS background, including transparent. Defaults to the resolved theme background. */
  background?: string;
  captionStyle?: CSSProperties;
  className?: string;
}

const defaultBackgrounds = { light: "#f1f3f4", dark: "#142025" } as const;
const defaultForegrounds = { light: "#1c2423", dark: "#edece7" } as const;
const defaultDialogBackgrounds = { light: "#f8f9f9", dark: "#101619" } as const;
const defaultDialogForegrounds = { light: "#17201f", dark: "#f7f6f1" } as const;

function resolveArcflowTheme(
  theme: ArcflowTheme,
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

const vertexShader = `
  uniform vec2 size;
  uniform float center, viewportWidth, curvature, lift;
  varying vec2 mediaUV;
  void main() {
    mediaUV = uv;
    vec2 p = position.xy * size;
    p.x += center;
    float eccentricity = p.x / (viewportWidth * .5);
    p.y *= 1. + curvature * eccentricity * eccentricity;
    p.y += lift;
    gl_Position = projectionMatrix * vec4(p, -1., 1.);
  }`;
const fragmentShader = `
  uniform sampler2D picture;
  uniform vec2 size, cover;
  uniform float radius, opacity;
  varying vec2 mediaUV;
  void main() {
    vec2 p = abs((mediaUV - .5) * size) - size * .5 + radius;
    float d = length(max(p, 0.)) + min(max(p.x, p.y), 0.) - radius;
    if(d > 0.) discard;
    gl_FragColor = texture2D(picture, (mediaUV - .5) * cover + .5);
    gl_FragColor.a *= opacity;
    #include <colorspace_fragment>
  }`;
const wrap = (n: number, length: number) => ((n % length) + length) % length;
const introDuration = 3650;
function transition(time: number, start: number, duration: number) {
  const t = Math.min(1, Math.max(0, (time - start) / duration));
  return t * t * (3 - 2 * t);
}
const css = `
.af-gallery { display:grid; grid-template-rows:minmax(0,1fr); height:100%; min-height:280px; overflow:hidden; color:var(--af-fg); }
.af-stage { position:relative; overflow:hidden; touch-action:pan-y; user-select:none; cursor:grab; }
.af-stage:active { cursor:grabbing; }
.af-stage canvas { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; }
.af-card { visibility:hidden; position:absolute; top:50%; left:50%; padding:0; border:0; overflow:hidden; background:transparent; cursor:inherit; }
.af-card img,.af-card video { display:block; width:100%; height:100%; object-fit:cover; pointer-events:none; }
.af-caption { flex:1; min-width:0; }
.af-caption strong,.af-caption small { display:block; }
.af-dialog button { background:transparent; border:1px solid currentColor; color:inherit; border-radius:100px; padding:7px 14px; cursor:pointer; }
.af-dialog[open] { position:fixed; inset:0; margin:0; width:100%; height:100dvh; max-width:none; max-height:none; padding:clamp(16px,4vw,52px); border:0; box-sizing:border-box; background:var(--af-dialog-bg); color:var(--af-dialog-fg); display:grid; grid-template-rows:auto minmax(0,1fr) auto; gap:16px; }
.af-dialog button { justify-self:end; }
.af-dialog img,.af-dialog video { width:100%; height:100%; object-fit:contain; min-height:0; }
.af-dialog footer { display:flex; align-items:center; gap:20px; }
.af-dialog a { color:inherit; }
`;

export function ArcflowGallery({
  items,
  cardWidth = 290,
  cardHeight = 310,
  gap = 18,
  cornerRadius = 12,
  curvature = 0.55,
  smoothing = 90,
  drift = 0.12,
  intro = true,
  theme = "system",
  background,
  captionStyle,
  className = "",
}: ArcflowGalleryProps) {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const origin = useRef<DOMRect | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const navigate = useRef<(step: number) => void>(() => {});
  const openItem = useRef<(index: number) => void>(() => {});
  const [active, setActive] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const item = selected === null ? undefined : items[selected];
  const caption = items[active] ?? items[0];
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
    const resolve = () => setResolvedTheme(resolveArcflowTheme(theme, target));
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
    const modal = dialog.current;
    if (item && modal && !modal.open) {
      modal.showModal();
      const media = modal.querySelector<HTMLElement>("img,video");
      const start = origin.current;
      if (
        media &&
        start &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        const end = media.getBoundingClientRect();
        const dx = start.left + start.width / 2 - end.left - end.width / 2;
        const dy = start.top + start.height / 2 - end.top - end.height / 2;
        media.animate(
          [
            {
              transform: `translate(${dx}px,${dy}px) scale(${Math.min(start.width / end.width, start.height / end.height)})`,
              opacity: 0.78,
            },
            { transform: "none", opacity: 1 },
          ],
          { duration: 460, easing: "cubic-bezier(.2,.75,.16,1)" },
        );
      }
    }
    if (!item && modal?.open) modal.close();
  }, [item]);

  useEffect(() => {
    const host = stage.current,
      surface = canvas.current;
    if (!host || !surface || !items.length) return;
    const buttons = Array.from(
      host.querySelectorAll<HTMLButtonElement>(".af-card"),
    );
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let renderer: THREE.WebGLRenderer | undefined;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: surface,
        alpha: true,
        powerPreference: "high-performance",
        antialias: true,
      });
    } catch {
      /* HTML media provide the fallback. */
    }
    renderer?.setPixelRatio(Math.min(devicePixelRatio, 2));
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    const geometry = new THREE.PlaneGeometry(1, 1, 32, 2);
    const cards = buttons.map((button) => {
      const media = button.firstElementChild as
        | HTMLImageElement
        | HTMLVideoElement;
      const video = media instanceof HTMLVideoElement;
      const texture = video
        ? new THREE.VideoTexture(media)
        : new THREE.Texture(media);
      texture.colorSpace = THREE.SRGBColorSpace;
      const uniforms = {
        picture: { value: texture },
        size: { value: new THREE.Vector2() },
        cover: { value: new THREE.Vector2(1, 1) },
        radius: { value: 0 },
        center: { value: 0 },
        viewportWidth: { value: 1 },
        curvature: { value: 0 },
        lift: { value: 0 },
        opacity: { value: 1 },
      };
      const material = new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        vertexShader,
        fragmentShader,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      scene.add(mesh);
      return { button, media, video, texture, mesh, uniforms, loaded: false };
    });
    let width = 0,
      height = 0,
      w = 0,
      h = 0,
      pitch = 1,
      target = 0,
      position = 0,
      velocity = 0;
    let frame = 0,
      last = 0,
      elapsed = 0,
      visible = true,
      hover = false,
      focus = false;
    let pointer: number | null = null,
      startX = 0,
      lastX = 0,
      moved = false,
      lastMove = 0;
    let activeIndex = -1;
    const count = items.length;
    let waiting = 0;
    let started = false;
    const bend = Math.max(-0.7, Math.min(2, curvature));
    function resize() {
      width = host!.clientWidth;
      height = host!.clientHeight;
      w = Math.max(1, Math.min(cardWidth, width * 0.66));
      h = Math.max(
        1,
        Math.min(
          (cardHeight * w) / Math.max(1, cardWidth),
          (height * 0.8) / (1 + Math.max(0, curvature)),
        ),
      );
      pitch = w + Math.max(0, gap);
      for (const { button, uniforms } of cards) {
        button.style.width = w + "px";
        button.style.height = h + "px";
        uniforms.size.value.set(w, h);
        uniforms.viewportWidth.value = Math.max(1, width);
        uniforms.radius.value = Math.max(
          0,
          Math.min(cornerRadius, w / 2, h / 2),
        );
        uniforms.curvature.value = bend;
      }
      renderer?.setSize(width, height, false);
      camera.left = -width / 2;
      camera.right = width / 2;
      camera.top = height / 2;
      camera.bottom = -height / 2;
      camera.updateProjectionMatrix();
    }
    function tick(time: number) {
      frame = 0;
      if (!visible) return;
      const dt = last ? Math.min(50, time - last) : 16;
      last = time;

      const reduced = motion.matches,
        paused = dialog.current?.open;
      if (!intro || reduced || count === 1) elapsed = introDuration;
      if (elapsed < introDuration && !started) {
        waiting += dt;
        const available = cards
          .slice(0, count)
          .filter(({ media }) =>
            media instanceof HTMLVideoElement
              ? media.readyState >= 2
              : media.complete && media.naturalWidth > 0,
          ).length;
        started =
          width > 0 &&
          height > 0 &&
          (available >= Math.min(count, 3) ||
            (waiting > 1600 && available > 0));
      }
      if (started && !paused) elapsed = Math.min(introDuration, elapsed + dt);
      const entering = elapsed < introDuration;
      const spread = transition(elapsed, 2790, 860);
      const orbitRadius =
        Math.min(width * 0.28, height * 0.235) *
        (1 - transition(elapsed, 1970, 520));
      // The cards stay upright as their centers orbit, then settle together.
      const rotation =
        1.65 * Math.PI * (1 - (1 - Math.min(1, elapsed / 2030)) ** 3);
      const thumb = Math.min(w * 0.36, width * 0.18, height * 0.16);
      if (!entering && !paused && pointer === null && count > 1) {
        if (!hover && !focus && !reduced) target += (drift * dt) / 1000;
        const decay = Math.exp(-dt / 300);
        target += velocity * 300 * (1 - decay);
        velocity *= decay;
      }
      position +=
        (target - position) *
        (reduced || smoothing <= 0
          ? 1
          : -Math.expm1(
              -dt / (pointer === null ? smoothing : Math.min(28, smoothing)),
            ));
      const center = position;
      const nearest = wrap(Math.round(center), count);
      if (nearest !== activeIndex) {
        activeIndex = nearest;
        setActive(nearest);
      }
      cards.forEach((card, index) => {
        const ribbonX =
          (wrap(index - center + cards.length / 2, cards.length) -
            cards.length / 2) *
          pitch;
        const slot = index / cards.length;
        const angle = slot * Math.PI * 2 + rotation;
        const reveal = entering ? transition(elapsed, slot * 510, 210) : 1;
        const x =
          spread * ribbonX + (1 - spread) * Math.cos(angle) * orbitRadius;
        const y = (1 - spread) * Math.sin(angle) * orbitRadius;
        const cw = thumb + (w - thumb) * spread,
          ch = thumb + (h - thumb) * spread;
        const onScreen = reveal > 0 && Math.abs(x) < (width + cw) / 2 + 10;
        const { button, media, uniforms } = card;
        const video = media instanceof HTMLVideoElement;
        const mw = video ? media.videoWidth : media.naturalWidth;
        const mh = video ? media.videoHeight : media.naturalHeight;
        const ready =
          !!renderer &&
          media.crossOrigin === "anonymous" &&
          mw > 0 &&
          mh > 0 &&
          (video ? media.readyState >= 2 : media.complete);
        if (ready && !card.loaded) {
          card.texture.needsUpdate = true;
          card.loaded = true;
        }

        const stretch = 1 + bend * spread * (x / Math.max(1, width / 2)) ** 2;
        card.mesh.visible = onScreen && ready;
        button.style.visibility = onScreen ? "visible" : "hidden";
        if (!onScreen && !video) return;
        button.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) scale(${cw / w},${(ch / h) * Math.max(0.2, stretch)})`;
        media.style.opacity = ready ? "0" : String(reveal);

        if (video) {
          const play = onScreen && !paused && !reduced;
          if (play && media.paused && media.readyState >= 2)
            void media.play().catch(() => {});
          if (!play && !media.paused) media.pause();
        }
        if (!card.mesh.visible) return;
        uniforms.center.value = x;
        uniforms.lift.value = -y;
        uniforms.curvature.value = spread * bend;
        uniforms.size.value.set(cw, ch);
        uniforms.opacity.value = reveal;
        card.mesh.renderOrder = index === 0 ? cards.length : index;
        const ratio = cw / ch / (mw / mh);
        uniforms.cover.value.set(Math.min(1, ratio), Math.min(1, 1 / ratio));
      });
      renderer?.render(scene, camera);
      frame = requestAnimationFrame(tick);
    }
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      pointer = e.pointerId;
      startX = lastX = e.clientX;
      lastMove = e.timeStamp;
      moved = false;
      velocity = 0;
      target = position;
    };
    const move = (e: PointerEvent) => {
      if (pointer !== e.pointerId || count < 2) return;
      if (!moved && Math.abs(e.clientX - startX) < 5) return;
      if (!moved) host!.setPointerCapture(e.pointerId);
      elapsed = introDuration;
      moved = true;
      const delta = (lastX - e.clientX) / pitch;
      target += delta;
      const sampleTime = Math.max(1, e.timeStamp - lastMove);
      const sample = Math.max(-0.012, Math.min(0.012, delta / sampleTime));
      velocity += (sample - velocity) * -Math.expm1(-sampleTime / 42);
      lastX = e.clientX;
      lastMove = e.timeStamp;
    };
    const up = (e: PointerEvent) => {
      if (pointer !== e.pointerId) return;
      pointer = null;
      if (
        motion.matches ||
        e.type === "pointercancel" ||
        e.timeStamp - lastMove > 100
      )
        velocity = 0;
    };
    const click = (e: MouseEvent) => {
      if (moved) {
        moved = false;
        return;
      }
      const button = (e.target as Element).closest<HTMLButtonElement>(
        ".af-card",
      );
      if (button) {
        openItem.current(Number(button.dataset.index));
        origin.current = button.getBoundingClientRect();
      }
    };
    navigate.current = (step) => {
      if (count < 2) return;
      elapsed = introDuration;
      target = Math.round(target) + step;
      velocity = 0;
    };
    openItem.current = (index) => {
      velocity = 0;
      target = position;
      origin.current =
        cards
          .find(
            ({ button }) =>
              Number(button.dataset.index) === index &&
              button.style.visibility === "visible",
          )
          ?.button.getBoundingClientRect() ?? null;
      host.focus({ preventScroll: true });
      setSelected(index);
    };
    const wheel = (e: WheelEvent) => {
      if (count < 2) return;
      const delta =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!delta) return;
      e.preventDefault();
      elapsed = introDuration;
      target +=
        (delta * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1)) /
        pitch;
      velocity = 0;
    };
    const enter = () => {
        hover = true;
      },
      leave = () => {
        hover = false;
      },
      focusIn = () => {
        focus = true;
      },
      focusOut = () => {
        focus = false;
      };
    const lost = (e: Event) => {
      e.preventDefault();
      renderer?.dispose();
      renderer = undefined;
    };
    const size = new ResizeObserver(resize);
    size.observe(host);
    resize();
    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      if (visible && !frame) {
        last = 0;
        frame = requestAnimationFrame(tick);
      }
      if (!visible) {
        cancelAnimationFrame(frame);
        frame = 0;
        cards.forEach(({ media }) => {
          if (media instanceof HTMLVideoElement) media.pause();
        });
      }
    });
    observer.observe(host);
    const events = {
      pointerdown: down,
      pointermove: move,
      pointerup: up,
      pointercancel: up,
      lostpointercapture: up,
      click,
      wheel,
      pointerenter: enter,
      pointerleave: leave,
      focusin: focusIn,
      focusout: focusOut,
    };
    for (const [name, fn] of Object.entries(events))
      host.addEventListener(name, fn as EventListener, {
        passive: name !== "wheel",
      });
    surface.addEventListener("webglcontextlost", lost);
    return () => {
      size.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
      for (const [name, fn] of Object.entries(events))
        host.removeEventListener(name, fn as EventListener);
      surface.removeEventListener("webglcontextlost", lost);
      cards.forEach(({ texture, mesh, media }) => {
        texture.dispose();
        mesh.material.dispose();
        if (media instanceof HTMLVideoElement) media.pause();
      });
      geometry.dispose();
      renderer?.dispose();
    };
  }, [
    items,
    cardWidth,
    cardHeight,
    gap,
    cornerRadius,
    curvature,
    smoothing,
    drift,
    intro,
  ]);

  function retryWithoutCors(media: HTMLImageElement | HTMLVideoElement) {
    if (media.crossOrigin !== "anonymous") return;
    media.removeAttribute("crossorigin");
    const src = media.getAttribute("src");
    if (src) media.src = src;
  }
  if (!caption) return null;
  const copies = items.length === 1 ? 1 : Math.ceil(9 / items.length);
  return (
    <section
      ref={root}
      className={`af-gallery ${className}`}
      style={
        {
          background: background ?? defaultBackgrounds[resolvedTheme],
          "--af-fg": defaultForegrounds[resolvedTheme],
          "--af-dialog-bg": defaultDialogBackgrounds[resolvedTheme],
          "--af-dialog-fg": defaultDialogForegrounds[resolvedTheme],
          colorScheme: resolvedTheme,
        } as CSSProperties
      }
      aria-label="Arcflow gallery"
    >
      <style>{css}</style>
      <div
        className="af-stage"
        ref={stage}
        tabIndex={0}
        role="region"
        aria-label="Media carousel. Scroll, drag, or use arrow keys to browse; press Enter or click a card to expand."
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            navigate.current(e.key === "ArrowRight" ? 1 : -1);
          }
          if (e.key === "Enter") {
            e.preventDefault();
            openItem.current(items.indexOf(caption));
          }
        }}
      >
        {Array.from({ length: items.length * copies }, (_, i) => {
          const index = i % items.length,
            entry = items[index]!;
          return (
            <button
              key={i}
              className="af-card"
              data-index={index}
              tabIndex={-1}
              aria-hidden="true"
              type="button"
              style={{ borderRadius: cornerRadius }}
            >
              {entry.type === "video" ? (
                <video
                  key={entry.src}
                  crossOrigin="anonymous"
                  onError={(e) => retryWithoutCors(e.currentTarget)}
                  src={entry.src}
                  poster={entry.poster}
                  preload="auto"
                  playsInline
                  muted
                  loop
                />
              ) : (
                <img
                  crossOrigin="anonymous"
                  onError={(e) => retryWithoutCors(e.currentTarget)}
                  src={entry.src}
                  alt=""
                  draggable={false}
                />
              )}
            </button>
          );
        })}
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      <dialog
        className="af-dialog"
        ref={dialog}
        aria-label={item?.title}
        onClose={() => setSelected(null)}
      >
        {item && (
          <>
            <button
              type="button"
              autoFocus
              onClick={() => dialog.current?.close()}
            >
              Close
            </button>
            {item.type === "video" ? (
              <video
                src={item.src}
                poster={item.poster}
                controls
                playsInline
                autoPlay
              />
            ) : (
              <img src={item.src} alt={item.alt ?? item.title} />
            )}
            <footer>
              <div className="af-caption" style={captionStyle}>
                <strong>{item.title}</strong>
                <small>{item.subtitle}</small>
              </div>
              {item.href && <a href={item.href}>View project ↗</a>}
            </footer>
          </>
        )}
      </dialog>
    </section>
  );
}
