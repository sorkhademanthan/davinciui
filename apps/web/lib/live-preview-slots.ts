"use client";

import { isBasicPreviewSlug } from "@/components/docs/previews/basic-component-card-slugs";

export const MAX_CONCURRENT_LIVE_PREVIEWS = 4;
const SLOT_HYSTERESIS_MS = 150;

type Entry = {
  id: symbol;
  slug: string;
  element: HTMLElement;
  distance: number;
  wantsSlot: boolean;
  allowed: boolean;
  exempt: boolean;
  notify: () => void;
};

const entries = new Map<symbol, Entry>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let listenersAttached = false;
let tabVisible =
  typeof document !== "undefined" ? document.visibilityState === "visible" : true;

function viewportDistance(rect: DOMRect): number {
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const vx = window.innerWidth / 2;
  const vy = window.innerHeight / 2;
  return Math.hypot(cx - vx, cy - vy);
}

export function getPreviewDistance(element: HTMLElement): number {
  return viewportDistance(element.getBoundingClientRect());
}

export function isSlotExempt(slug: string): boolean {
  // Basic primitives are cheap DOM/CSS miniatures; exempt from concurrency cap.
  return isBasicPreviewSlug(slug);
}

function scheduleFlush() {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flush();
  }, SLOT_HYSTERESIS_MS);
}

function flush() {
  if (!tabVisible) {
    for (const entry of entries.values()) {
      if (entry.allowed) {
        entry.allowed = false;
        entry.notify();
      }
    }
    return;
  }

  const contenders = [...entries.values()].filter(
    (e) => e.wantsSlot && !e.exempt,
  );
  for (const entry of contenders) {
    entry.distance = getPreviewDistance(entry.element);
  }
  contenders.sort((a, b) => a.distance - b.distance);
  const allowedIds = new Set(
    contenders.slice(0, MAX_CONCURRENT_LIVE_PREVIEWS).map((e) => e.id),
  );

  for (const entry of entries.values()) {
    const nextAllowed = !entry.wantsSlot
      ? false
      : entry.exempt
        ? true
        : allowedIds.has(entry.id);
    if (nextAllowed !== entry.allowed) {
      entry.allowed = nextAllowed;
      entry.notify();
    }
  }
}

function ensureGlobalListeners() {
  if (listenersAttached || typeof window === "undefined") return;
  listenersAttached = true;
  const onViewportChange = () => {
    // Distances are updated by components when they become/stay relevant;
    // re-evaluate priorities with current known distances.
    scheduleFlush();
  };
  const onVisibilityChange = () => {
    if (typeof document === "undefined") return;
    tabVisible = document.visibilityState === "visible";
    scheduleFlush();
  };
  window.addEventListener("scroll", onViewportChange, { passive: true });
  window.addEventListener("resize", onViewportChange, { passive: true });
  document.addEventListener("visibilitychange", onVisibilityChange);
}

export function registerLivePreviewSlot(
  slug: string,
  element: HTMLElement,
  notify: () => void,
): {
  id: symbol;
  update: (wantsSlot: boolean) => void;
  isAllowed: () => boolean;
  unregister: () => void;
} {
  ensureGlobalListeners();
  const id = Symbol("live-preview");
  const entry: Entry = {
    id,
    slug,
    element,
    distance: getPreviewDistance(element),
    wantsSlot: false,
    allowed: false,
    exempt: isSlotExempt(slug),
    notify,
  };
  entries.set(id, entry);

  return {
    id,
    update(wantsSlot: boolean) {
      const current = entries.get(id);
      if (!current) return;
      current.wantsSlot = wantsSlot;
      current.distance = wantsSlot
        ? getPreviewDistance(current.element)
        : Number.POSITIVE_INFINITY;
      scheduleFlush();
    },
    isAllowed() {
      return entries.get(id)?.allowed ?? false;
    },
    unregister() {
      entries.delete(id);
      scheduleFlush();
    },
  };
}
