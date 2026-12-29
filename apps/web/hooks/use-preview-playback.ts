"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

// All preview cards share one set of browser listeners. Avoid hundreds of
// visibility, network and reduced-motion listeners in the component grid.
const VISIBLE = 1;
const MOTION_ALLOWED = 2;
const AUTO_ALLOWED = 4;
const subscribers = new Set<() => void>();
type Connection = EventTarget & { saveData?: boolean; effectiveType?: string };

function connection() {
  return (navigator as Navigator & { connection?: Connection }).connection;
}

function snapshot() {
  const visible = document.visibilityState === "visible";
  const motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const network = connection();
  const constrained = network?.saveData || ["slow-2g", "2g"].includes(network?.effectiveType ?? "");
  return (visible ? VISIBLE : 0) | (motion ? MOTION_ALLOWED : 0) | (!constrained ? AUTO_ALLOWED : 0);
}

let stopListening: (() => void) | undefined;
function subscribe(listener: () => void) {
  subscribers.add(listener);
  if (subscribers.size === 1) {
    const notify = () => subscribers.forEach((callback) => callback());
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const network = connection();
    document.addEventListener("visibilitychange", notify);
    media.addEventListener("change", notify);
    network?.addEventListener("change", notify);
    stopListening = () => {
      document.removeEventListener("visibilitychange", notify);
      media.removeEventListener("change", notify);
      network?.removeEventListener("change", notify);
    };
  }
  return () => {
    subscribers.delete(listener);
    if (subscribers.size === 0) {
      stopListening?.();
      stopListening = undefined;
    }
  };
}

const serverSnapshot = () => 0;
export function usePreviewPlayback(requested: boolean, sourceKey: string, explicit = false) {
  const state = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const motionAllowed = Boolean(state & MOTION_ALLOWED);
  const permitted = Boolean(state & VISIBLE) && motionAllowed && (explicit || Boolean(state & AUTO_ALLOWED));
  const active = requested && permitted && Boolean(sourceKey);
  const [readyKey, setReadyKey] = useState<string | null>(null);

  // Briefly crossing a card should not start a media request. An intentional
  // touch activation starts immediately, even with data saver enabled.
  useEffect(() => {
    if (!active || explicit) return;
    const timer = window.setTimeout(() => setReadyKey(sourceKey), 180);
    return () => {
      window.clearTimeout(timer);
      setReadyKey(null);
    };
  }, [active, sourceKey, explicit]);

  return {
    shouldPlay: active && (explicit || readyKey === sourceKey),
    motionAllowed,
  };
}
