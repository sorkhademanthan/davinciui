import "server-only";
import { statSync } from "node:fs";
import { resolve } from "node:path";
import type { StadiumSoundscape } from "@workspace/ui/components/stadium-seat-explorer";

const TRACKS = ["crowd", "drums", "goal", "anthem"] as const;
const MAX_BYTES = 1_500_000;

// Only the four optimized, user-supplied files are eligible. Nothing in
// tmp/audio is served by Next's public directory or included in the registry.
export function getLocalStadiumAudio(track: string) {
  if (
    process.env.NODE_ENV !== "development" ||
    !TRACKS.some((name) => name === track)
  )
    return undefined;
  for (const root of [process.cwd(), resolve(process.cwd(), "../..")]) {
    const path = resolve(root, "tmp/audio/optimized", track + ".mp3");
    try {
      const stat = statSync(path);
      if (stat.isFile() && stat.size > 0 && stat.size <= MAX_BYTES)
        return { path, size: stat.size };
    } catch {
      // The local recording is optional.
    }
  }
  return undefined;
}

export function getLocalStadiumSoundscape(): StadiumSoundscape | undefined {
  if (!getLocalStadiumAudio("crowd")) return undefined;
  const url = (track: (typeof TRACKS)[number]) =>
    getLocalStadiumAudio(track)
      ? "/api/stadium-local-audio/" + track
      : undefined;
  return {
    crowd: "/api/stadium-local-audio/crowd",
    drums: url("drums"),
    goal: url("goal"),
    anthem: url("anthem"),
  };
}
