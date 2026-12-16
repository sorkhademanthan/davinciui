"use client";
import { useState } from "react";
import {
  AtomicGlobe,
  type GlobeTheme,
} from "@workspace/ui/components/atomic-globe";

export default function AtomicGlobeDemo() {
  const [theme, setTheme] = useState<GlobeTheme>("midnight");
  const dark = theme === "midnight" || theme === "aurora" || theme === "atlas";
  return (
    <main className="relative h-dvh w-full overflow-hidden">
      <AtomicGlobe key={theme} theme={theme} />
      <div
        role="group"
        aria-label="Globe theme"
        className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1 rounded-full border p-1 text-xs shadow-sm"
        style={{
          background: dark ? "#0b131be8" : "#ffffffeb",
          color: dark ? "#e0e7ec" : "#262b32",
          borderColor: dark ? "#ffffff24" : "#0000001f",
        }}
      >
        {(["midnight", "aurora", "daylight", "paper", "atlas"] as const).map(
          (value) => (
            <button
              type="button"
              key={value}
              aria-pressed={value === theme}
              onClick={() => setTheme(value)}
              className="cursor-pointer rounded-full px-2 sm:px-3 py-2 capitalize"
              style={
                value === theme
                  ? {
                      background: dark ? "#edf2f5" : "#262b32",
                      color: dark ? "#10202b" : "#fff",
                    }
                  : undefined
              }
            >
              {value}
            </button>
          ),
        )}
      </div>
    </main>
  );
}
