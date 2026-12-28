"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const scenes = ["Fireside", "Forest brook", "Night garden"] as const;
type Scene = (typeof scenes)[number];

// Generate stereo ambience locally. Wrap individual events over the loop
// boundary so a crackle or a chirp can finish naturally after playback wraps.
function renderScene(ctx: AudioContext, scene: Scene) {
  const rate = 24000;
  const length = rate * 16;
  const buffer = ctx.createBuffer(2, length, rate);
  const fire = scene === "Fireside";
  const water = scene === "Forest brook";
  const noise = () => Math.random() * 2 - 1;
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    let low = 0,
      mid = 0,
      gust = 0;
    for (let i = 0; i < length; i++) {
      const n = noise();
      low += (n - low) * 0.024;
      mid += (n - mid) * 0.31;
      gust += (noise() - gust) * 0.0004;
      const bed = fire
        ? low * 0.35 + mid * 0.025
        : water
          ? mid * 0.11 + n * 0.014
          : low * 0.18 + mid * 0.018;
      // Taper just the noise floor, retaining a continuous layer of detail.
      samples[i] =
        bed *
        (0.84 + Math.min(0.4, Math.max(-0.4, gust * 14))) *
        Math.min(1, i / 180, (length - 1 - i) / 180);
    }
    const events = fire ? 265 : water ? 530 : 44;
    for (let event = 0; event < events; event++) {
      const start = Math.floor(Math.random() * length);
      const span = Math.floor(
        rate *
          (fire
            ? 0.006 + Math.random() * 0.045
            : water
              ? 0.03 + Math.random() * 0.09
              : 0.26 + Math.random() * 0.48),
      );
      const pitch = fire
        ? 350 + Math.random() * 1450
        : water
          ? 280 + Math.random() ** 2 * 1250
          : 3100 + Math.random() * 1150;
      const level =
        (fire ? 0.17 : water ? 0.043 : 0.014) *
        (0.18 + 0.82 * Math.random() ** 2);
      let phase = 0;
      for (let j = 0; j < span; j++) {
        const t = j / span;
        phase +=
          ((2 * Math.PI * pitch) / rate) *
          (fire
            ? 1 - 0.36 * t
            : water
              ? 1 + 0.7 * t
              : 1 + 0.018 * Math.sin(j * 0.004));
        const wave = fire
          ? noise() * 0.75 + Math.sin(phase) * 0.55
          : Math.sin(phase);
        const env = fire
          ? Math.min(1, j / 6) * Math.exp(-7 * t)
          : water
            ? Math.sin(Math.PI * t) * Math.exp(-2 * t)
            : Math.sin(Math.PI * t) * Math.sin(j * 0.0028) ** 8;
        const pos = (start + j) % length;
        samples[pos] = samples[pos]! + level * env * wave;
      }
    }
  }
  return buffer;
}

function createSound() {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = 0.55;
  master.gain.value = 0;
  master.connect(analyser).connect(ctx.destination);
  const cache = new Map<Scene, AudioBuffer>();
  let active:
    | { scene: Scene; source: AudioBufferSourceNode; gain: GainNode }
    | undefined;
  function select(scene: Scene) {
    if (active?.scene === scene) return;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    const buffer = cache.get(scene) ?? renderScene(ctx, scene);
    cache.set(scene, buffer);
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain).connect(master);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    const now = ctx.currentTime;
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, now, 0.08);
    source.start();
    if (active) {
      active.gain.gain.setTargetAtTime(0, now, 0.06);
      active.source.stop(now + 0.4);
    }
    active = { scene, source, gain };
  }
  return { ctx, master, analyser, select };
}

export function useAmbience() {
  const engine = useRef<ReturnType<typeof createSound> | null>(null);
  const [index, setIndex] = useState(0);
  const [level, setLevel] = useState(64);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const scene = scenes[index]!;
  useEffect(
    () => () => {
      void engine.current?.ctx.close();
      engine.current = null;
    },
    [],
  );
  useEffect(() => {
    const sound = engine.current;
    if (!sound) return;
    const { ctx, master } = sound;
    if (playing) sound.select(scene);
    master.gain.setTargetAtTime(
      playing ? level / 100 : 0,
      ctx.currentTime,
      0.028,
    );
    if (!playing) {
      const timeout = setTimeout(() => void ctx.suspend(), 220);
      return () => clearTimeout(timeout);
    }
  }, [playing, scene, level]);
  function toggle() {
    if (playing) {
      setPlaying(false);
      return;
    }
    try {
      const sound = (engine.current ??= createSound());
      setError(false);
      setPlaying(true);
      void sound.ctx.resume().catch(() => {
        setPlaying(false);
        setError(true);
      });
    } catch {
      setError(true);
    }
  }
  const getAnalyser = useCallback(() => engine.current?.analyser, []);
  return {
    scene,
    index,
    level,
    setLevel,
    playing,
    toggle,
    error,
    getAnalyser,
    previous: () => setIndex((i) => (i + scenes.length - 1) % scenes.length),
    next: () => setIndex((i) => (i + 1) % scenes.length),
  };
}
