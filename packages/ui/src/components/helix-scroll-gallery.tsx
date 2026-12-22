"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

export interface HelixImage {
  src: string;
  alt: string;
}

export type HelixTheme = "light" | "dark" | "system";

export interface HelixScrollGalleryProps {
  images: readonly HelixImage[];
  cardWidth?: number;
  cardHeight?: number;
  cornerRadius?: number;
  spacing?: number;
  radius?: number;
  turns?: number;
  rotationSpeed?: number;
  smoothing?: number;
  perspective?: number;
  /** Follow the surrounding page theme, or force a colour scheme. */
  theme?: HelixTheme;
  /** Any CSS background, including transparent. Defaults to the resolved theme background. */
  background?: string;
  className?: string;
}

const defaultBackgrounds = { light: "#eeeae2", dark: "#141312" } as const;
const defaultCardBackgrounds = { light: "#373330", dark: "#24211f" } as const;

/** Read the page colour scheme without requiring a theme provider. */
function resolveHelixTheme(
  theme: HelixTheme,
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
.dvu-helix { position:relative; background:var(--helix-bg); }
.dvu-helix-stage { position:sticky; top:0; height:100svh; overflow:hidden; perspective:var(--helix-camera); }
.dvu-helix-card { position:absolute; top:50%; left:50%; margin:0; overflow:hidden; background:var(--helix-card-bg); }
.dvu-helix img { display:block; width:100%; height:100%; object-fit:cover; }
.dvu-helix-stage::after { content:""; position:absolute; inset:0; pointer-events:none; background:linear-gradient(to bottom,var(--helix-bg),transparent 12%,transparent 88%,var(--helix-bg)); transform:translateZ(0); z-index:10000; }
.dvu-helix-list { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
@media (prefers-reduced-motion:reduce) {
  .dvu-helix { height:auto!important; }
  .dvu-helix-stage { display:none; }
  .dvu-helix-list { position:static; width:auto; height:auto; clip-path:none; display:grid; grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr)); gap:1rem; padding:1rem; margin:0; list-style:none; }
  .dvu-helix-list img { aspect-ratio:4/5; height:auto; border-radius:var(--helix-corner); }
}`;

export function HelixScrollGallery({
  images,
  cardWidth = 174,
  cardHeight = 210,
  cornerRadius = 8,
  spacing = 62,
  radius = 218,
  turns = 1.25,
  rotationSpeed = 1,
  smoothing = 95,
  perspective = 1400,
  theme = "system",
  background,
  className = "",
}: HelixScrollGalleryProps) {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(
    theme === "light" ? "light" : theme === "dark" ? "dark" : "light",
  );
  const count = images.length;
  const step = (2 * Math.PI * Math.max(0.05, turns)) / Math.max(1, count);
  const rise = Math.max(1, spacing);
  // Repeated neighbours continue the ribbon beyond the first and last photographs.
  const padding = count > 1 ? Math.min(24, Math.ceil(1000 / rise)) : 0;
  const distance =
    (Math.max(0, count - 1) * 240) / Math.max(0.05, rotationSpeed);

  useEffect(() => {
    if (theme !== "system") {
      setResolvedTheme(theme);
      return;
    }
    const target = root.current;
    if (!target) return;
    const resolve = () => setResolvedTheme(resolveHelixTheme(theme, target));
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
    const section = root.current;
    const viewport = stage.current;
    if (!section || !viewport || !count) return;
    const cards = Array.from(viewport.children) as HTMLElement[];
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      last = 0,
      current = 0,
      scale = 1,
      camera = 1;
    let visible = true;

    function draw(now: number) {
      frame = 0;
      const range = section!.offsetHeight - viewport!.offsetHeight;
      const progress =
        range > 0
          ? Math.max(
              0,
              Math.min(1, -section!.getBoundingClientRect().top / range),
            )
          : 0;
      const target = progress * (count - 1);
      const elapsed = last ? now - last : 16;
      last = now;
      current +=
        (target - current) *
        (smoothing > 0 ? -Math.expm1(-elapsed / smoothing) : 1);
      if (Math.abs(target - current) < 0.0005) current = target;
      const orbit = count === 1 ? 0 : Math.max(0, radius) * scale;
      cards.forEach((card, index) => {
        const offset = index - padding - current;
        const y = offset * rise * scale;
        const angle = offset * step;
        const depth = Math.cos(angle);
        const z = depth * orbit;
        const x = Math.sin(angle) * orbit;
        const slope = orbit ? Math.atan((rise * scale) / (orbit * step)) : 0;
        card.style.transform = `translate(-50%,-50%) translate3d(${x}px,${y}px,${z}px) rotateY(${angle}rad) skewY(${slope}rad)`;
        card.style.zIndex = String(Math.round(1000 + 900 * depth));
        card.style.filter = `brightness(${0.69 + 0.31 * depth})`;
      });
      if (current !== target) frame = requestAnimationFrame(draw);
      else last = 0;
    }
    function schedule() {
      if (visible && !motion.matches && !frame)
        frame = requestAnimationFrame(draw);
    }
    function resize() {
      scale = Math.min(
        1,
        viewport!.clientWidth /
          (2.7 * Math.max(0, radius) + Math.max(1, cardWidth)),
        viewport!.clientHeight / (2 * Math.max(1, cardHeight)),
      );
      camera = Math.max(perspective, Math.max(0, radius) * 2.5, 1) * scale;
      viewport!.style.perspective = `${camera}px`;
      for (const card of cards) {
        card.style.width = `${Math.max(1, cardWidth) * scale}px`;
        card.style.height = `${Math.max(1, cardHeight) * scale}px`;
      }
      schedule();
    }
    const size = new ResizeObserver(resize);
    size.observe(viewport);
    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible) schedule();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
        last = 0;
      }
    });
    observer.observe(section);
    resize();
    window.addEventListener("scroll", schedule, {
      passive: true,
      capture: true,
    });
    motion.addEventListener("change", resize);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      observer.disconnect();
      motion.removeEventListener("change", resize);
      window.removeEventListener("scroll", schedule, true);
    };
  }, [
    count,
    padding,
    rise,
    step,
    radius,
    smoothing,
    perspective,
    cardWidth,
    cardHeight,
    distance,
  ]);

  if (!count) return null;
  return (
    <section
      ref={root}
      aria-label="Image gallery"
      className={`dvu-helix ${className}`}
      style={
        {
          height: `calc(100svh + ${distance}px)`,
          "--helix-bg": background ?? defaultBackgrounds[resolvedTheme],
          "--helix-card-bg": defaultCardBackgrounds[resolvedTheme],
          "--helix-corner": `${cornerRadius}px`,
          "--helix-camera": `${perspective}px`,
        } as CSSProperties
      }
    >
      <style>{styles}</style>
      <div ref={stage} className="dvu-helix-stage" aria-hidden="true">
        {Array.from({ length: count + 2 * padding }, (_, slot) => {
          const index = (((slot - padding) % count) + count) % count;
          return (
            <figure
              key={slot}
              className="dvu-helix-card"
              style={{ borderRadius: cornerRadius }}
            >
              <img src={images[index]!.src} alt="" draggable={false} />
            </figure>
          );
        })}
      </div>
      <ul className="dvu-helix-list">
        {images.map((image, i) => (
          <li key={i}>
            <img src={image.src} alt={image.alt} loading="lazy" />
          </li>
        ))}
      </ul>
    </section>
  );
}
