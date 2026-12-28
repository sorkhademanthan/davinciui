"use client";

import * as React from "react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  LockKeyhole,
  Pause,
  Play,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import {
  OrbitDashboard,
  ORBIT_LAYOUT_SIZES,
  orbitTourTarget,
  type OrbitLayout,
} from "./orbit-dashboard";

export type TourStep = {
  title: string;
  description: string;
  /** Percentages of the original screen, measured from the top left. */
  area: readonly [left: number, top: number, width: number, height: number];
  hotspot?: readonly [x: number, y: number];
  zoom?: number;
  image?: { src: string; alt: string };
  link?: { href: string; label: string };
};

export const orbitSteps: TourStep[] = [
  {
    title: "Choose a show",
    description:
      "Switch podcasts here. Each show has its own audience, episodes and listening history.",
    area: [0.6, 11, 16.3, 11.5],
    hotspot: [15.6, 12.8],
    zoom: 2.25,
  },
  {
    title: "Follow listener growth",
    description:
      "The solid line tracks this month’s listeners. Compare it with the dotted line to see when a new episode brought people in.",
    area: [19.8, 13.3, 51, 50.9],
    hotspot: [61.5, 32],
    zoom: 1.3,
  },
  {
    title: "Find your strongest channel",
    description:
      "Spotify accounts for nearly half of all plays. Put its listening link first in your next newsletter.",
    area: [72.5, 13.3, 25.2, 50.9],
    hotspot: [93, 25],
    zoom: 1.75,
  },
  {
    title: "Compare episodes",
    description:
      "See which stories people play most. This month’s lead episode has over 12,000 plays.",
    area: [19.8, 67.5, 51, 29],
    hotspot: [55, 74],
    zoom: 1.35,
  },
  {
    title: "Plan your release",
    description:
      "Your biggest audience is in the United States. Try a morning release there and compare the first day’s plays.",
    area: [72.5, 67.5, 25.2, 29],
    hotspot: [94, 74],
    zoom: 2,
  },
  {
    title: "Share a report",
    description:
      "Choose a date range, then export a snapshot of your audience for the team or a sponsor.",
    area: [73.8, 2, 24.7, 9.2],
    hotspot: [88, 6.5],
    zoom: 2.4,
  },
];

export type ProductTourProps = {
  steps?: readonly TourStep[];
  screen?: {
    src: string;
    alt: string;
    width: number;
    height: number;
    darkSrc?: string;
  };
  address?: string;
  frame?: "browser" | "rounded" | "bare";
  marker?: "pulse" | "number" | "plus";
  autoplay?: boolean;
  startInView?: boolean;
  loop?: boolean;
  durationMs?: number;
  accent?: string;
  cardWidth?: number;
  cardRadius?: number;
  className?: string;
  onComplete?: () => void;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
const transition =
  "duration-[680ms] ease-[cubic-bezier(.22,.8,.2,1)] motion-reduce:transition-none";

// Reserve space opposite the target. Keep the spotlight clear of the floating
// card and transform it with the artwork so the two cannot drift during a pan.
// On desktop the card stays beside the screen; the artwork may run past the
// stage edge so wide targets still fit without hiding under the card. The
// tablet and phone layouts dock the card below the stage instead.
function camera(
  step: TourStep | undefined,
  area: readonly [number, number, number, number] | undefined,
  width: number,
  height: number,
  cardWidth: number,
) {
  if (!step || !area || !width || !height)
    return { transform: "none", stacked: false, cardLeft: false, top: 50 };
  const [x, y, w, h] = area;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const cardLeft = cx > 50;
  // Tablet and phone widths dock the card below the screen; desktop keeps it
  // beside the dashboard.
  const baseStacked = width < 820 || height < 320;
  const reserved = baseStacked ? 0 : ((cardWidth + 36) / width) * 100;
  const available = 100 - reserved;
  const zoom = Math.max(
    1,
    Math.min(step.zoom ?? 1.6, (available - 3) / w, 95 / h),
  );
  // A target wider than the free space cannot sit beside the card; dock below.
  const overlaps = !baseStacked && w * zoom > available + 0.01;
  const stacked = baseStacked || overlaps;
  const scale = stacked
    ? Math.max(1, Math.min(step.zoom ?? 1.6, 97 / w, 95 / h))
    : zoom;
  const space = stacked ? 100 : available;
  const room = stacked ? 0 : reserved;
  const ty = clamp(50 - cy * scale, 100 - scale * 100, 0);
  let tx: number;
  if (stacked) {
    tx = clamp(50 - cx * scale, 100 - scale * 100, 0);
  } else if (cardLeft) {
    const center = room + space / 2 - cx * scale;
    const fitLower = room - x * scale;
    const fitUpper = 100 - (x + w) * scale;
    const lower = Math.max(fitLower, 100 - scale * 100);
    tx =
      lower <= fitUpper
        ? clamp(center, lower, fitUpper)
        : clamp(center, fitLower, fitUpper);
  } else {
    const center = space / 2 - cx * scale;
    const fitLower = -x * scale;
    const fitUpper = space - (x + w) * scale;
    const lower = Math.max(fitLower, 100 - scale * 100);
    const upper = Math.min(fitUpper, 0);
    tx =
      lower <= upper
        ? clamp(center, lower, upper)
        : clamp(center, fitLower, fitUpper);
  }

  return {
    transform: `translate(${tx}%,${ty}%) scale(${scale})`,
    stacked,
    cardLeft,
    top: clamp(cy * scale + ty, 40, 60),
  };
}

// Shrink the floating card with the stage so it keeps fitting beside a wide
// target on tablets instead of dropping below the screen at ~965px.
function responsiveCardWidth(width: number, cardWidth: number) {
  const cap = clamp(cardWidth, 240, 500);
  if (!width) return cap;
  return clamp(Math.round(width * 0.46 - 36), 208, cap);
}

const iconButton =
  "grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 disabled:cursor-default disabled:opacity-30 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white";

export default function ProductTour({
  steps = orbitSteps,
  screen,
  address = "studio.orbit.fm/audience",
  frame = "browser",
  marker = "pulse",
  autoplay = true,
  startInView = false,
  loop = false,
  durationMs = 8000,
  accent = "#fa5425",
  cardWidth = 304,
  cardRadius = 18,
  className = "",
  onComplete,
}: ProductTourProps = {}) {
  const [index, setIndex] = React.useState<number | null>(null);
  const [playing, setPlaying] = React.useState(false);
  const [completed, setCompleted] = React.useState(false);
  const [visible, setVisible] = React.useState(false);
  const [size, setSize] = React.useState({ width: 0, height: 0 });
  const stage = React.useRef<HTMLDivElement>(null);
  const panel = React.useRef<HTMLDivElement>(null);
  const startButton = React.useRef<HTMLButtonElement>(null);
  const initiator = React.useRef<HTMLButtonElement | null>(null);
  const progress = React.useRef<HTMLSpanElement>(null);
  const started = React.useRef(false);
  const heading = React.useId();
  const step = index === null ? undefined : steps[index];
  const active = !!step;
  const last = index === steps.length - 1;
  const cardSize = responsiveCardWidth(size.width, cardWidth);
  const responsive = !screen && steps === orbitSteps;
  const layout: OrbitLayout =
    !responsive || !size.width
      ? "desktop"
      : size.width < 520
        ? "mobile"
        : size.width < 820
          ? "tablet"
          : "desktop";
  const target =
    step && index !== null ? orbitTourTarget(layout, index, step) : undefined;
  const { transform, stacked, cardLeft, top } = camera(
    step,
    target?.area,
    size.width,
    size.height,
    cardSize,
  );
  const aspectRatio = screen
    ? screen.width / screen.height
    : ORBIT_LAYOUT_SIZES[layout].width / ORBIT_LAYOUT_SIZES[layout].height;

  React.useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const resize = new ResizeObserver(([entry]) => {
      if (entry)
        setSize({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
    });
    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible(!!entry?.isIntersecting && entry.intersectionRatio >= 0.35);
      },
      { threshold: [0, 0.35] },
    );
    resize.observe(el);
    observer.observe(el);
    return () => {
      resize.disconnect();
      observer.disconnect();
    };
  }, []);

  const start = React.useCallback(
    (at: number, play: boolean, trigger?: HTMLButtonElement) => {
      started.current = true;
      initiator.current = trigger ?? null;
      setIndex(at);
      setPlaying(
        play && !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      );
    },
    [],
  );

  React.useEffect(() => {
    if (
      visible &&
      startInView &&
      steps.length &&
      !started.current &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      start(0, autoplay);
  }, [startInView, visible, start, autoplay, steps.length]);

  React.useEffect(() => {
    if (active && initiator.current)
      panel.current?.focus({ preventScroll: true });
    if (!active && initiator.current) {
      (initiator.current.isConnected
        ? initiator.current
        : startButton.current
      )?.focus({ preventScroll: true });
      initiator.current = null;
    }
  }, [active, stacked]);

  const exit = React.useCallback(
    (done: boolean) => {
      setIndex(null);
      setPlaying(false);
      if (done) {
        setCompleted(true);
        onComplete?.();
      }
    },
    [onComplete],
  );

  React.useEffect(() => {
    if (!panel.current) return;
    panel.current.scrollTop = 0;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const entry = panel.current.animate(
      [
        { opacity: 0, transform: "translateY(8px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 310, easing: "cubic-bezier(.22,.8,.2,1)" },
    );
    return () => entry.cancel();
  }, [index, stacked]);

  // Keep the animation clock off React's render path. Pausing, hiding the
  // document or scrolling away preserves the current segment's elapsed time.
  const clock = React.useRef<Animation | null>(null);
  const advance = React.useCallback(() => {
    if (last && !loop) exit(true);
    else if (last && steps.length === 1) clock.current?.play();
    else setIndex(last ? 0 : (index ?? 0) + 1);
  }, [index, last, loop, exit, steps.length]);
  React.useEffect(() => {
    if (!active || !progress.current) return;
    const animation = progress.current.animate(
      [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
      { duration: Math.max(1000, durationMs), fill: "both" },
    );
    animation.pause();
    clock.current = animation;
    return () => {
      animation.onfinish = null;
      animation.cancel();
      clock.current = null;
    };
  }, [active, index, durationMs]);
  React.useEffect(() => {
    if (clock.current) clock.current.onfinish = advance;
    const sync = () => {
      if (playing && visible && !document.hidden) clock.current?.play();
      else clock.current?.pause();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [active, index, durationMs, playing, visible, advance]);

  function go(to: number) {
    setPlaying(false);
    setIndex(clamp(to, 0, steps.length - 1));
  }

  return (
    <section
      aria-label="Product tour"
      className={`@container w-full px-[clamp(12px,3cqw,52px)] py-6 text-zinc-950 dark:text-zinc-50 ${className}`}
      style={{ "--tour-accent": accent } as React.CSSProperties}
      onKeyDown={(event) => {
        if (!active || event.altKey || event.ctrlKey || event.metaKey) return;
        switch (event.key) {
          case "Escape":
            exit(false);
            break;
          case "ArrowLeft":
            go((index ?? 0) - 1);
            break;
          case "ArrowRight":
            go((index ?? 0) + 1);
            break;
          case " ":
            if ((event.target as HTMLElement).closest("button,a")) return;
            setPlaying((p) => !p);
            break;
          default:
            return;
        }
        event.preventDefault();
      }}
    >
      <div className="mx-auto max-w-[1024px]">
        <div
          className={
            frame === "bare"
              ? ""
              : "overflow-clip rounded-[clamp(12px,1.5cqw,21px)] border border-black/10 bg-white shadow-[0_24px_65px_-24px_#28213145,0_4px_12px_-5px_#28213118] dark:border-white/15 dark:bg-[#242427] dark:shadow-[0_24px_64px_-16px_#0009]"
          }
        >
          {frame === "browser" && (
            <div
              aria-hidden="true"
              className="relative flex h-9 items-center justify-center border-b border-black/[.08] text-zinc-500 @min-[640px]:h-11 dark:border-white/10 dark:text-zinc-400"
            >
              <div className="absolute left-[2%] flex gap-1.5">
                {["#ff625a", "#ffbd44", "#28c840"].map((color) => (
                  <span
                    key={color}
                    className="size-2 rounded-full @min-[640px]:size-2.5"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              <div className="flex h-[60%] w-[60%] max-w-[380px] items-center justify-center gap-1.5 rounded-lg bg-zinc-100 px-2 text-[10px] @min-[640px]:text-xs dark:bg-black/25">
                <LockKeyhole size={11} className="shrink-0" />
                <span className="truncate">{address}</span>
              </div>
            </div>
          )}
          <div
            ref={stage}
            className="relative isolate overflow-clip"
            style={{ aspectRatio }}
          >
            <div
              className={`absolute inset-0 origin-top-left transition-transform ${transition}`}
              style={{ transform }}
              role="img"
              aria-label={screen?.alt ?? "Orbit podcast audience dashboard"}
            >
              {screen ? (
                <div className="size-full">
                  {screen.darkSrc && (
                    <img
                      src={screen.darkSrc}
                      alt=""
                      className="hidden size-full object-fill dark:block"
                    />
                  )}
                  <img
                    src={screen.src}
                    alt=""
                    className={`size-full object-fill ${screen.darkSrc ? "dark:hidden" : ""}`}
                  />
                </div>
              ) : (
                <OrbitDashboard layout={layout} />
              )}
              <div
                className={`pointer-events-none absolute rounded-[min(1.2cqw,12px)] transition-[left,top,width,height,opacity] ${transition}`}
                style={{
                  left: `${target?.area[0] ?? 0}%`,
                  top: `${target?.area[1] ?? 0}%`,
                  width: `${target?.area[2] ?? 100}%`,
                  height: `${target?.area[3] ?? 100}%`,
                  boxShadow:
                    "0 0 0 1.5px var(--tour-accent),0 0 0 300vmax rgb(9 9 14 / 56%)",
                  opacity: active ? 1 : 0,
                }}
              />
            </div>
            {steps.map((item, i) => {
              const { area, hotspot } = orbitTourTarget(layout, i, item);
              const [x, y] = hotspot ?? [
                area[0] + area[2] / 2,
                area[1] + area[3] / 2,
              ];
              const { title } = item;
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={title}
                  title={title}
                  hidden={active}
                  className="group absolute size-9 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-orange-500 @min-[640px]:size-11"
                  style={{ left: `${x}%`, top: `${y}%` }}
                  onClick={(event) => start(i, false, event.currentTarget)}
                >
                  <span
                    className={`relative mx-auto grid place-items-center rounded-full border-2 border-white bg-[var(--tour-accent)] ring-[5px] ring-[color-mix(in_srgb,var(--tour-accent)_18%,transparent)] text-[11px] font-bold text-white shadow-[0_1px_6px_#0003] transition-transform group-hover:scale-125 group-focus-visible:scale-125 ${marker === "pulse" ? "size-3.5 @min-[640px]:size-4" : "size-5 @min-[640px]:size-6"}`}
                  >
                    {marker === "pulse" ? (
                      <span
                        aria-hidden
                        className="absolute -inset-1.5 animate-ping rounded-full bg-[var(--tour-accent)] opacity-25 motion-reduce:animate-none"
                        style={{
                          animationDuration: "2.6s",
                          animationDelay: `${i * -0.4}s`,
                        }}
                      />
                    ) : marker === "plus" ? (
                      <Plus size={14} />
                    ) : (
                      i + 1
                    )}
                  </span>
                </button>
              );
            })}
            {step && !stacked && renderCard(step)}
          </div>
        </div>
        {step && stacked && renderCard(step)}
        {steps.length > 0 && (
          <div className="mt-6 flex min-h-12 items-center justify-center">
            {step && index !== null ? (
              <div
                role="group"
                aria-label="Tour playback"
                className="flex w-full max-w-[400px] items-center gap-3 rounded-full border border-black/10 bg-white p-1.5 shadow-sm dark:border-white/10 dark:bg-zinc-900"
              >
                <button
                  type="button"
                  aria-label={playing ? "Pause tour" : "Play tour"}
                  className={iconButton}
                  onClick={() => setPlaying((p) => !p)}
                >
                  {playing ? (
                    <Pause size={15} fill="currentColor" />
                  ) : (
                    <Play size={15} fill="currentColor" />
                  )}
                </button>
                <div className="flex flex-1">
                  {steps.map(({ title }, i) => (
                    <button
                      type="button"
                      key={i}
                      title={title}
                      aria-label={`Step ${i + 1}: ${title}`}
                      aria-current={i === index ? "step" : undefined}
                      onClick={() => go(i)}
                      className="flex h-9 flex-1 cursor-pointer items-center px-0.5"
                    >
                      <span
                        className={`block h-1 w-full overflow-hidden rounded-full ${i < index ? "bg-[var(--tour-accent)]" : i === index ? "bg-orange-200 dark:bg-orange-900" : "bg-zinc-200 dark:bg-zinc-700"}`}
                      >
                        {i === index && (
                          <span
                            ref={progress}
                            className="block size-full origin-left bg-[var(--tour-accent)]"
                          />
                        )}
                      </span>
                    </button>
                  ))}
                </div>
                <span className="pr-3 font-mono text-xs tabular-nums">
                  {index + 1} / {steps.length}
                </span>
              </div>
            ) : (
              <button
                ref={startButton}
                type="button"
                onClick={(event) => start(0, autoplay, event.currentTarget)}
                className="inline-flex h-12 cursor-pointer items-center gap-2.5 rounded-full bg-zinc-950 px-5 text-sm font-medium text-white shadow-lg transition-transform hover:scale-[1.03] active:scale-[.98] motion-reduce:transform-none dark:bg-white dark:text-zinc-950"
              >
                {completed ? (
                  <RotateCcw size={15} />
                ) : (
                  <Play size={14} fill="currentColor" />
                )}
                {completed ? "Replay tour" : "Start tour"}
                <span className="ml-1 border-l border-current/25 pl-3 text-xs opacity-75">
                  {steps.length} {steps.length === 1 ? "step" : "steps"}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );

  function renderCard(current: TourStep) {
    return (
      <div
        ref={panel}
        tabIndex={-1}
        role="group"
        aria-labelledby={heading}
        className={`border border-black/10 bg-white p-5 shadow-xl outline-none dark:border-white/15 dark:bg-zinc-900 ${stacked ? "relative mt-3 w-full" : "absolute -translate-y-1/2 overflow-y-auto"}`}
        style={{
          borderRadius: cardRadius,
          ...(!stacked && {
            width: cardSize,
            maxHeight: `${Math.min(size.height - 32, (2 * size.height * Math.min(top, 100 - top)) / 100 - 20)}px`,
            top: `${top}%`,
            [cardLeft ? "left" : "right"]: 18,
          }),
        }}
      >
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 font-mono text-xs text-zinc-500 dark:text-zinc-400">
            <span className="size-2 rounded-full bg-[var(--tour-accent)]" />
            {String((index ?? 0) + 1).padStart(2, "0")} /{" "}
            {String(steps.length).padStart(2, "0")}
          </span>
          <button
            type="button"
            aria-label="Exit tour"
            onClick={() => exit(false)}
            className={`${iconButton} -mr-2 -mt-2`}
          >
            <X size={17} />
          </button>
        </div>
        <div aria-live="polite" aria-atomic="true">
          {current.image && (
            <img
              className="mt-3 max-h-28 w-full rounded-lg object-cover"
              src={current.image.src}
              alt={current.image.alt}
            />
          )}
          <h3
            id={heading}
            className="mt-2 text-lg font-semibold leading-tight tracking-tight"
          >
            {current.title}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
            {current.description}
          </p>
          {current.link && (
            <a
              href={current.link.href}
              className="mt-3 inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4"
            >
              {current.link.label}
              <ArrowRight size={14} />
            </a>
          )}
        </div>
        <div className="mt-5 flex items-center justify-between">
          <button
            type="button"
            disabled={!index}
            className="flex h-9 cursor-pointer items-center gap-1 text-sm disabled:invisible"
            onClick={() => go((index ?? 0) - 1)}
          >
            <ChevronLeft size={15} />
            Back
          </button>
          <button
            type="button"
            className="flex h-9 cursor-pointer items-center gap-1 rounded-full bg-zinc-950 px-4 text-sm font-medium text-white hover:opacity-85 dark:bg-white dark:text-zinc-950"
            onClick={() => (last ? exit(true) : go((index ?? 0) + 1))}
          >
            {last ? (
              <>
                Done
                <Check size={15} />
              </>
            ) : (
              <>
                Next
                <ChevronRight size={15} />
              </>
            )}
          </button>
        </div>
      </div>
    );
  }
}
