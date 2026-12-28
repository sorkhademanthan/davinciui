"use client";

import { useState, useRef, useEffect, useId, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flame,
  MoonStar,
  Waves,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Volume2,
  VolumeX,
  Wind,
} from "lucide-react";
import { useAmbience } from "./sound";
import { styles } from "./styles";

type FocusDeckProps = {
  minutes?: number;
  storageKey?: string;
  onComplete?: (minutes: number) => void;
  className?: string;
};

const pad = (n: number) => String(n).padStart(2, "0");
const format = (s: number) => pad(Math.floor(s / 60)) + ":" + pad(s % 60);
const duration = (m: number) =>
  Number.isFinite(m) ? Math.min(90, Math.max(1, Math.round(m))) : 25;
function dayNumber(date: Date) {
  return (
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  );
}
type RecordDay = { day: number; streak: number; count: number };
function load(key: string): RecordDay {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    if (
      saved &&
      [saved.day, saved.streak, saved.count].every(Number.isSafeInteger)
    )
      return saved;
  } catch {
    /* Storage is optional in private windows. */
  }
  return { day: -1, streak: 0, count: 0 };
}

function Dial({
  remaining,
  total,
  breathing,
  running,
}: {
  remaining: number;
  total: number;
  breathing: boolean;
  running: boolean;
}) {
  const elapsed = total - remaining;
  const step = elapsed % 19;
  const fraction = remaining / total;
  const phase = step < 4 ? "Inhale" : step < 11 ? "Hold" : "Exhale";
  const scale = step < 4 ? step / 4 : step < 11 ? 1 : (19 - step) / 8;
  return (
    <div className="fd-dial" data-breathing={breathing}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        {Array.from({ length: 60 }, (_, i) => (
          <path
            key={i}
            d={
              i % 15 === 0
                ? "M100 8v12"
                : i % 5 === 0
                  ? "M100 10v7"
                  : "M100 11v3"
            }
            transform={`rotate(${i * 6} 100 100)`}
            stroke="currentColor"
            opacity={i % 15 === 0 ? 0.8 : 0.26}
            strokeWidth={i % 5 === 0 ? 1.5 : 1}
          />
        ))}
        <circle
          cx="100"
          cy="100"
          r="77"
          fill="none"
          stroke="currentColor"
          opacity=".09"
          strokeWidth="4"
        />
        <circle
          cx="100"
          cy="100"
          r="77"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="4"
          strokeLinecap="round"
          pathLength="1"
          strokeDasharray={`${fraction} 1`}
          transform="rotate(-90 100 100)"
        />
        {!breathing && (
          <g transform={`rotate(${360 * fraction} 100 100)`}>
            <path
              d="M100 100V31"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="1.7"
              opacity=".72"
            />
            <circle cx="100" cy="23" r="4.3" fill="var(--accent)" />
          </g>
        )}
      </svg>
      {breathing ? (
        <div
          className="fd-orb"
          style={{ transform: `scale(${0.38 + 0.62 * scale})` }}
        />
      ) : (
        <div className="fd-pin" />
      )}
      <div className="fd-readout" aria-live={breathing ? "polite" : "off"}>
        <span role="timer">
          {breathing
            ? remaining === 0
              ? "Done"
              : running
                ? phase
                : "Breathe"
            : format(remaining)}
        </span>
        <small>
          {breathing
            ? `Cycle ${Math.min(6, Math.floor(elapsed / 19) + 1)} / 6`
            : `of ${total / 60} min`}
        </small>
      </div>
    </div>
  );
}

// A stack of fine contours folds into a ribbon. Bass lifts the first crest,
// and high-frequency transients pull the second crest in the other direction.
function contour(
  i: number,
  phase: number,
  low: number,
  high: number,
  index: number,
) {
  const t = i / 31;
  const a = phase + t * 2.7 + index * 0.8;
  const b = phase * 0.79 - t * 2.9 + index;
  // Keep the server and browser paths identical across math implementations.
  const y = (70 + Math.sin(a) * 8 + t * 18).toFixed(2);
  const first = (33 + Math.cos(a) * (18 + low * 11) + t * 35).toFixed(2);
  const second = (104 + Math.sin(b) * (18 + high * 10) - t * 41).toFixed(2);
  return `M-8 ${y} C22 ${(90 - t * 38).toFixed(2)} 24 ${first} 52 ${first} S85 ${second} 106 ${second} S129 ${(63 + t * 35).toFixed(2)} 155 ${(58 + t * 14).toFixed(2)}`;
}

function SoundArt({
  playing,
  index,
  getAnalyser,
}: {
  playing: boolean;
  index: number;
  getAnalyser: () => AnalyserNode | undefined;
}) {
  const id = useId();
  const group = useRef<SVGGElement>(null);
  useEffect(() => {
    const analyser = getAnalyser();
    const lines = group.current?.children;
    if (!analyser || !lines || !playing) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const bins = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0,
      previous = 0,
      phase = 0;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (now - previous < 32) return;
      const dt = Math.min(0.06, (now - previous) / 1000);
      previous = now;
      analyser.getByteFrequencyData(bins);
      let low = 0,
        high = 0;
      for (let i = 1; i < 110; i++) {
        if (i < 14) low = Math.max(low, bins[i]!);
        else high = Math.max(high, bins[i]!);
      }
      phase += dt * (1.15 + high / 90);
      for (let i = 0; i < lines.length; i++) {
        lines[i]!.setAttribute(
          "d",
          contour(i, phase, low / 200, high / 180, index),
        );
      }
    };
    function sync() {
      cancelAnimationFrame(frame);
      if (!reduced.matches) frame = requestAnimationFrame(draw);
    }
    sync();
    reduced.addEventListener("change", sync);
    return () => {
      cancelAnimationFrame(frame);
      reduced.removeEventListener("change", sync);
    };
  }, [playing, index, getAnalyser]);
  return (
    <div className="fd-art" aria-hidden="true">
      <svg viewBox="0 0 144 144" fill="none">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2=".2">
            <stop stopColor="var(--wave-a)" />
            <stop offset=".47" stopColor="var(--wave-b)" />
            <stop offset="1" stopColor="var(--wave-c)" />
          </linearGradient>
        </defs>
        <g ref={group} stroke={`url(#${id})`} strokeWidth=".95">
          {Array.from({ length: 32 }, (_, i) => (
            <path
              key={i}
              d={contour(i, 0, 0, 0, index)}
              opacity={0.46 + (0.5 * i) / 31}
            />
          ))}
        </g>
      </svg>
      <div className="fd-dots">
        {[0, 1, 2].map((n) => (
          <i key={n} data-current={index === n} />
        ))}
      </div>
    </div>
  );
}

export default function FocusDeck(props: FocusDeckProps) {
  return <Deck {...props} />;
}

// The catalog uses the same geometry without timers, audio or nested buttons.
export function FocusDeckCover() {
  return <Deck still />;
}

function Deck({
  minutes = 25,
  storageKey = "focus-deck-v1",
  className,
  onComplete,
  still = false,
}: FocusDeckProps & { still?: boolean }) {
  const audio = useAmbience();
  const [clock, setClock] = useState<Date | null>(null);
  const [record, setRecord] = useState<RecordDay>({
    day: -1,
    streak: 0,
    count: 0,
  });
  const [length, setLength] = useState(duration(minutes));
  const [breathing, setBreathing] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [left, setLeft] = useState(still ? 972 : length * 60);
  const [extra, setExtra] = useState(0);
  const total = breathing ? 114 : (length + extra) * 60;
  const running = deadline !== null;
  const completed = left === 0;
  const today = clock ? dayNumber(clock) : -1;
  const streak = still ? 6 : today - record.day <= 1 ? record.streak : 0;
  const count = still ? 3 : today === record.day ? record.count : 0;
  const finished = useRef<number | null>(null);
  useEffect(() => {
    if (still) return;
    function tick() {
      setClock(new Date());
    }
    const first = requestAnimationFrame(() => {
      tick();
      setRecord(load(storageKey));
    });
    const interval = setInterval(tick, 1000);
    return () => {
      cancelAnimationFrame(first);
      clearInterval(interval);
    };
  }, [still, storageKey]);

  useEffect(() => {
    if (deadline === null) return;
    function update() {
      if (deadline === null) return;
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds || finished.current === deadline) return;
      finished.current = deadline;
      setDeadline(null);
      if (breathing) return;
      const day = dayNumber(new Date(deadline));
      const saved = load(storageKey);
      const last =
        saved.day > record.day ||
        (saved.day === record.day && saved.count >= record.count)
          ? saved
          : record;
      const next = {
        day,
        streak:
          last.day === day
            ? last.streak
            : last.day === day - 1
              ? last.streak + 1
              : 1,
        count: last.day === day ? last.count + 1 : 1,
      };
      setRecord(next);
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        /* Keep the in-memory streak. */
      }
      onComplete?.(total / 60);
    }
    const timer = setInterval(update, 200);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [deadline, breathing, total, storageKey, record, onComplete]);

  function reset(nextLength = length, nextBreathing = breathing) {
    setDeadline(null);
    setExtra(0);
    setLength(nextLength);
    setBreathing(nextBreathing);
    setLeft(nextBreathing ? 114 : nextLength * 60);
  }
  function toggle() {
    if (running) {
      setDeadline(null);
      return;
    }
    const seconds = completed ? total : left;
    setLeft(seconds);
    setDeadline(Date.now() + seconds * 1000);
  }
  function extend() {
    setExtra(extra + 5);
    setLeft(left + 300);
    if (deadline !== null) setDeadline(deadline + 300000);
  }
  function control(
    label: string,
    action: () => void,
    children: ReactNode,
    cls = "fd-round",
    pressed?: boolean,
  ) {
    return still ? (
      <span className={cls} data-on={pressed}>
        {children}
      </span>
    ) : (
      <button
        type="button"
        className={cls}
        aria-label={label}
        title={label}
        aria-pressed={pressed}
        onClick={action}
      >
        {children}
      </button>
    );
  }
  const action =
    (running
      ? "Pause "
      : completed
        ? "Restart "
        : left < total
          ? "Resume "
          : "Start ") + (breathing ? "breathing" : "focus");
  const date = clock
    ? clock.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      })
    : still
      ? "Tue, Dec 16"
      : "—";
  const time = clock
    ? clock.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    : still
      ? "9:40 AM"
      : "–:––";
  const SoundIcon = [Flame, MoonStar, Waves, Wind][audio.index]!;
  return (
    <div
      className={`fd-root ${className ?? ""}`}
      data-still={still}
      data-scene={audio.index}
    >
      <style>{styles}</style>
      <div className="fd-stage">
        <div className="fd-center">
          <div className="fd-housing fd-raised">
            <div className="fd-head fd-raised">
              <div className="fd-top">
                <div className="fd-clock">
                  <span>{date}</span>
                  {time}
                </div>
                <div className="fd-actions">
                  {control(
                    breathing ? "Focus" : "Breathe",
                    () => reset(length, !breathing),
                    breathing ? <Timer /> : <Wind />,
                    "fd-round",
                    breathing,
                  )}
                  {control("Reset timer", () => reset(), <RotateCcw />)}
                </div>
              </div>
              <div className="fd-strip fd-inset">
                <div>
                  <small>
                    {breathing
                      ? "Breathing guide"
                      : completed
                        ? "Session complete"
                        : "Deep work"}
                  </small>
                  <div className="fd-name">
                    {breathing
                      ? "4 · 7 · 8"
                      : "Session " + pad(count + (completed ? 0 : 1))}
                  </div>
                </div>
                {breathing ? (
                  <small>6 cycles</small>
                ) : (
                  <div className="fd-select fd-raised">
                    {length + extra} min <ChevronDown />
                    {!still && (
                      <select
                        aria-label="Focus duration"
                        value={length + extra}
                        onChange={(event) => reset(Number(event.target.value))}
                      >
                        {Array.from(
                          new Set([
                            5,
                            15,
                            25,
                            45,
                            60,
                            duration(minutes),
                            length + extra,
                          ]),
                        )
                          .sort((a, b) => a - b)
                          .map((m) => (
                            <option key={m} value={m}>
                              {m} min
                            </option>
                          ))}
                      </select>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="fd-console">
              <Dial
                remaining={left}
                total={total}
                breathing={breathing}
                running={running}
              />
              <div className="fd-player">
                <SoundArt
                  playing={audio.playing && audio.level > 0}
                  index={audio.index}
                  getAnalyser={audio.getAnalyser}
                />
                <div className="fd-track-name" aria-live="polite">
                  {audio.error ? "Sound unavailable" : audio.scene}
                </div>
                <div className="fd-controls fd-raised">
                  {control(
                    "Previous sound",
                    audio.previous,
                    <ChevronLeft />,
                    "fd-track",
                  )}
                  {control(
                    audio.playing ? "Pause ambience" : "Play ambience",
                    () => {
                      setQuiet(false);
                      audio.toggle();
                    },
                    audio.playing ? (
                      <Pause fill="currentColor" />
                    ) : (
                      <Play fill="currentColor" />
                    ),
                    "fd-track",
                  )}
                  {control(
                    "Next sound",
                    audio.next,
                    <ChevronRight />,
                    "fd-track",
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="fd-bar fd-raised">
            {control(
              action,
              toggle,
              <>
                {running ? (
                  <Pause fill="currentColor" />
                ) : (
                  <Play fill="currentColor" />
                )}
                {action}
              </>,
              "fd-start",
            )}
            {breathing || completed || total > 85 * 60
              ? control("Reset session", () => reset(), <RotateCcw />)
              : control("Add five minutes", extend, <>+5</>)}
          </div>
        </div>
        <div className="fd-side">
          <div className="fd-streak fd-raised">
            <div className="fd-ring fd-inset">
              <svg viewBox="0 0 80 80" aria-hidden="true">
                {Array.from({ length: 7 }, (_, i) => (
                  <circle
                    key={i}
                    cx="40"
                    cy="40"
                    r="33"
                    stroke={i < streak ? "var(--accent)" : "currentColor"}
                    opacity={i < streak ? 1 : 0.13}
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    fill="none"
                    pathLength="70"
                    strokeDasharray="7 63"
                    transform={`rotate(${-82 + (i * 360) / 7} 40 40)`}
                  />
                ))}
              </svg>
              <strong>{streak}</strong>
            </div>
            <small>Day streak</small>
          </div>
          <div className="fd-quiet fd-raised">
            {quiet ? <VolumeX /> : <Volume2 />}
            Quiet mode
            {control(
              "Quiet mode",
              () => {
                if (audio.playing) audio.toggle();
                setQuiet(!quiet);
              },
              <span />,
              "fd-switch fd-inset",
              quiet,
            )}
          </div>
        </div>
        <div className="fd-volume fd-raised">
          <SoundIcon />
          <strong>{audio.level}%</strong>
          <small>Ambience</small>
          <div className="fd-tube fd-inset">
            <div
              className="fd-fill"
              hidden={audio.level === 0}
              style={{ height: audio.level + "%" }}
            />
            {!still && (
              <input
                type="range"
                min="0"
                max="100"
                aria-label="Ambience volume"
                aria-valuetext={audio.level + "%"}
                value={audio.level}
                onChange={(e) => audio.setLevel(Number(e.target.value))}
              />
            )}
          </div>
        </div>
        {!still && (
          <span className="fd-status" role="status">
            {completed
              ? breathing
                ? "Breathing exercise complete"
                : "Session complete"
              : running
                ? breathing
                  ? "Breathing exercise started"
                  : "Focus started"
                : left < total
                  ? "Paused"
                  : ""}
          </span>
        )}
      </div>
    </div>
  );
}
