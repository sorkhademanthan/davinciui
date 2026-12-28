"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sprout,
  Sun,
} from "lucide-react";
import { mountAlpineScene } from "./alpine-scene";

export type AlpineLink = { label: string; href: string };
export type AlpineFooterProps = {
  wordmark?: string;
  heading?: string;
  action?: AlpineLink;
  groups?: readonly { title: string; links: readonly AlpineLink[] }[];
  legal?: readonly AlpineLink[];
  credit?: ReactNode;
  density?: number;
  className?: string;
  onBackToTop?: () => void;
};

const repo = "https://github.com/sorkhademanthan/davinciui";
export const alpineGroups = [
  {
    title: "Explore",
    links: [
      { label: "Components", href: "/experience/components" },
      { label: "Blocks", href: "/blocks" },
      { label: "MCP server", href: "/docs/mcp" },
      { label: "About", href: "/about" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Documentation", href: "/docs" },
      { label: "Installation", href: "/docs/installation" },
      { label: "Theming", href: "/docs/theming" },
      { label: "Guides", href: "/docs/guides" },
    ],
  },
  {
    title: "Community",
    links: [
      { label: "GitHub", href: repo },
      { label: "X / Twitter", href: "https://x.com/ManthanSorkhade" },
      {
        label: "LinkedIn",
        href: "https://www.linkedin.com/in/sorkhademanthan/",
      },
      { label: "Sponsors", href: "/sponsors" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Report a bug", href: repo + "/issues/new" },
      { label: "Request a feature", href: repo + "/issues/new" },
      { label: "Email us", href: "mailto:sorkhademanthan@gmail.com" },
    ],
  },
];
const defaultLegal = [
  { label: "Privacy", href: "/privacy-policy" },
  { label: "Terms", href: "/terms-of-service" },
];

function AlpineAnchor({ link }: { link: AlpineLink }) {
  const external = /^https?:/.test(link.href);
  return (
    <a
      href={link.href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="group/link inline-flex items-center gap-1 rounded-sm py-1.5 leading-tight"
    >
      <span className="relative after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-current motion-safe:after:transition-transform group-hover/link:after:scale-x-100">
        {link.label}
      </span>
      {external && (
        <ArrowUpRight
          aria-hidden
          className="size-3 opacity-60 motion-safe:transition-transform group-hover/link:-translate-y-0.5 group-hover/link:translate-x-0.5"
        />
      )}
    </a>
  );
}

type Scene = ReturnType<typeof mountAlpineScene>;

export function AlpinePanorama({
  wordmark = "DAVINCIUI",
  density = 1,
  still = false,
  night,
  onToggle,
  sceneRef,
}: {
  wordmark?: string;
  density?: number;
  still?: boolean;
  night?: boolean;
  onToggle?: () => void;
  sceneRef?: { current: Scene };
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene>(undefined);
  const last = useRef<number | null>(null);
  const word = Array.from(wordmark.trim().toUpperCase() || "DAVINCIUI")
    .slice(0, 16)
    .join("");
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let disposed = false;
    const init = () => {
      if (disposed) return;
      const renderer = mountAlpineScene(el, word, density, still);
      scene.current = renderer;
      if (sceneRef) sceneRef.current = renderer;
      if (el.closest('[data-alpine-playback="paused"]')) renderer?.pause(true);
      if (el.closest('[data-alpine-forest="full"]')) renderer?.fill(true);
      renderer?.setNight(
        el.closest("[data-alpine-night]")?.getAttribute("data-alpine-night") ===
          "true" ||
          (still && !!el.closest(".dark")),
      );
    };
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        near.disconnect();
        if (document.fonts.status === "loaded") init();
        else void document.fonts.ready.then(init);
      },
      { rootMargin: "350px" },
    );
    near.observe(el);
    return () => {
      disposed = true;
      near.disconnect();
      scene.current?.destroy();
      scene.current = undefined;
      if (sceneRef) sceneRef.current = undefined;
    };
  }, [word, density, still, sceneRef]);

  useEffect(() => {
    if (!still) {
      scene.current?.setNight(!!night);
      return;
    }
    const el = canvas.current;
    const watch = new MutationObserver(() =>
      scene.current?.setNight(!!el?.closest(".dark")),
    );
    watch.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => watch.disconnect();
  }, [night, still]);
  function paint(event: React.PointerEvent) {
    if (still) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    scene.current?.paint(last.current ?? x, x);
    last.current = x;
  }
  return (
    <div
      className="relative w-full touch-pan-y touch-pinch-zoom select-none"
      onPointerMove={paint}
      onPointerDown={paint}
      onPointerLeave={() => {
        last.current = null;
      }}
      onPointerCancel={() => {
        last.current = null;
      }}
    >
      <canvas
        ref={canvas}
        className="block w-full"
        style={{
          height: still
            ? "34.73cqw"
            : "max(var(--alpine-height, 38cqw), 225px)",
        }}
        aria-hidden="true"
      />
      {onToggle && (
        <button
          type="button"
          onClick={onToggle}
          aria-label={night ? "Switch to day" : "Switch to night"}
          title={night ? "Switch to day" : "Switch to night"}
          className="absolute left-[75.28%] min-h-11 min-w-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full outline-offset-4 transition-shadow hover:shadow-[0_0_32px_8px_#fff5]"
          style={{
            top: "max(28.2%, calc(54% - 8.96cqw))",
            width: "max(9.3cqw, 44px)",
            aspectRatio: "1",
          }}
        />
      )}
    </div>
  );
}

export default function AlpineFooter({
  wordmark = "DAVINCIUI",
  heading = "Let’s build together.",
  action = { label: "Get in touch", href: "mailto:sorkhademanthan@gmail.com" },
  groups = alpineGroups,
  legal = defaultLegal,
  credit,
  density = 1,
  className = "",
  onBackToTop,
}: AlpineFooterProps = {}) {
  const root = useRef<HTMLElement>(null);
  const scene = useRef<Scene>(undefined);
  const [night, setNight] = useState(false);
  const [full, setFull] = useState(false);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const el = root.current!;
    let pageNight = !!el.closest(".dark");
    setNight(pageNight);
    function update() {
      // Ignore unrelated class changes, including scroll and focus state.
      const next = !!el.closest(".dark");
      if (next === pageNight) return;
      pageNight = next;
      setNight(next);
    }
    const watch = new MutationObserver(update);
    for (let parent = el.parentElement; parent; parent = parent.parentElement)
      watch.observe(parent, { attributes: true, attributeFilter: ["class"] });
    return () => watch.disconnect();
  }, []);
  function toTop() {
    if (onBackToTop) return onBackToTop();
    window.scrollTo({
      top: 0,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  const control =
    "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full transition-opacity hover:opacity-70";
  return (
    <footer
      ref={root}
      data-alpine-playback={paused ? "paused" : "playing"}
      data-alpine-forest={full ? "full" : "interactive"}
      aria-label={wordmark}
      data-alpine-night={night}
      className={
        "@container relative isolate flex w-full grow flex-col overflow-hidden font-sans motion-safe:transition-colors motion-safe:duration-700 [&_a:focus-visible]:outline-2 [&_button:focus-visible]:outline-2 " +
        className
      }
      style={{
        backgroundColor: night ? "#111933" : "#dce8f2",
        color: night ? "#f8f5ee" : "#132639",
      }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 motion-safe:transition-opacity motion-safe:duration-700"
        style={{
          opacity: night ? 0.52 : 0,
          backgroundImage:
            "radial-gradient(1px 1px at 27px 12px,#fff,transparent),radial-gradient(1.4px 1.4px at 80px 62px,#bcd7fc,transparent),radial-gradient(1px 1px at 142px 15px,#ffc592,transparent)",
          backgroundSize: "119px 141px, 187px 98px, 227px 77px",
        }}
      />
      <div className="mx-auto grid w-full grow content-start gap-8 px-[4cqw] pt-[clamp(2rem,3.6cqw,4.5rem)] pb-4 @min-[940px]:grid-cols-[.92fr_1.35fr] @min-[940px]:pb-0">
        <div>
          <h2 className="text-balance text-[clamp(2rem,4.12cqw,5.5rem)] leading-[1.03] font-semibold tracking-[-.065em]">
            {heading}
          </h2>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium">
            <a
              href={action.href}
              className="group/action inline-flex h-11 items-center gap-3 rounded-full px-5 transition-transform motion-safe:hover:-translate-y-0.5"
              style={{
                background: night ? "#fff7e9" : "#132639",
                color: night ? "#111933" : "#fff",
              }}
            >
              {action.label}
              <ArrowUpRight
                aria-hidden
                className="size-4 motion-safe:transition-transform group-hover/action:rotate-45"
              />
            </a>
            {density > 0 && (
              <button
                type="button"
                className={control}
                onClick={() => {
                  scene.current?.fill(!full);
                  setFull(!full);
                }}
              >
                {full ? (
                  <RotateCcw className="size-4" />
                ) : (
                  <Sprout className="size-4" />
                )}
                {full ? "Clear forest" : "Grow forest"}
              </button>
            )}
          </div>
        </div>
        <nav
          aria-label="Footer navigation"
          className="grid grid-cols-2 gap-x-4 gap-y-5 text-[13px] font-medium @min-[580px]:grid-cols-4 @min-[1120px]:text-[15px]"
        >
          {groups.map((group) => (
            <div key={group.title}>
              <h3 className="mb-2 text-xs font-medium opacity-70 @min-[1120px]:text-sm">
                {group.title}
              </h3>
              <ul>
                {group.links.map((link) => (
                  <li key={link.label}>
                    <AlpineAnchor link={link} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <AlpinePanorama
        wordmark={wordmark}
        density={density}
        sceneRef={scene}
        night={night}
        onToggle={() => setNight(!night)}
      />
      <div
        className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-[3.5cqw] pb-4 pt-1 text-xs font-medium @min-[960px]:text-sm motion-safe:transition-colors motion-safe:duration-700"
        style={{ backgroundColor: night ? "#514572" : "#f6ceaf" }}
      >
        <div className="flex flex-wrap items-center gap-x-2 py-2">
          <span>
            © {new Date().getFullYear()} {wordmark}
          </span>
          {credit}
        </div>
        <div className="flex items-center gap-4 @min-[620px]:gap-6">
          {legal.map((link) => (
            <AlpineAnchor key={link.label} link={link} />
          ))}
        </div>
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => setNight(!night)}
            className={control}
          >
            {night ? <Sun className="size-4" /> : <Moon className="size-4" />}
            {night ? "Day" : "Night"}
          </button>
          <button
            type="button"
            className={control + " motion-reduce:hidden"}
            aria-label={paused ? "Play animation" : "Pause animation"}
            title={paused ? "Play animation" : "Pause animation"}
            onClick={() => {
              scene.current?.pause(!paused);
              setPaused(!paused);
            }}
          >
            {paused ? (
              <Play className="size-4" />
            ) : (
              <Pause className="size-4" />
            )}
          </button>
          <button type="button" onClick={toTop} className={control}>
            Back to top <ArrowUp className="size-4" />
          </button>
        </div>
      </div>
    </footer>
  );
}
