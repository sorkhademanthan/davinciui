# Pitchside refinement 04 — Modular advertising LED boards

## Architecture and visual design

- Replaced the previous four flat textured panels and backface copies with 188 original 2 m modular cabinets: 56 per touchline, 38 per goal line. Each screen is 0.9 m tall; cabinets have dark seams, a protective top cap, chassis and rear electronics covers, ventilation slots, mounting plate, status indicator, feet, angled brackets and ballast. Existing front plane locations remain at z ±38.25 m and x ±56.8 m; corner gaps avoid overlapping cabinets. Model hardware is illustrative, not a venue survey.
- Four original editorial campaigns (Camp Nou, Beyond the Stands, The Beautiful Game, Football Is Culture) in a single generated 1024 × 512 RGBA atlas. No third-party sponsor artwork, external images, network transfers or per-frame texture uploads. Cabinet-local UV and per-instance offset preserve readable campaign alignment across connected screens.
- Shader-based ~10 mm LED matrix and module seams, derivative-based distance fading to avoid high-frequency shimmer. Shared emission and diffuse response calibrated visually for three environment presets; no strobing. Seven-second holds and 1.25-second eased crossfades synchronized across boards.
- Shared campaign color and environment-dependent strength drive a short-range, inward-only diffuse light-spill approximation on the turf and grass blades. This is not real-time ray-traced illumination, occlusion or measured luminance in nits.
- Shared instanced geometry/materials: 40,984 model triangles across 11 batches (before other scene draws). Atlas is 2 MiB raw RGBA, before mipmaps. No added GLBs or per-cabinet light sources. Boards-only idle animation capped at 12 FPS; existing match/crowd cadence takes priority. Motion stops in reduced-motion or inspection mode, and the existing render lifecycle suspends updates offscreen/hidden.
- Added LED boards close-up jump point; eight total viewpoints. Existing dugout/field markings, navigation bounds and upper-tier ribbons remain unchanged.

## Verification

- `node scripts/test-stadium-led.mjs`: 188 unique positions, inward normals, continuous offsets, corner and technical-area clearance, close-up safety, loop continuity, eased blend, static behavior and environment/ground-spill parameters.
- Turf, dugout, pitchside, full stadium architecture checks, release/registry parity, TypeScript, targeted ESLint and diff check passed.
- Live browser: inspected the original approach, opposite touchline and new LED close-up in floodlit, daylight and golden-hour presets. Observed campaigns 0, 1 and 2 and consistent preset values. In explicit performance/reduced-motion mode, campaign index 0 and blend 0 remained static. No browser console warnings/errors observed.
- Matchday preview reported 33.3 ms displayed frame interval (existing 30 FPS target), not a sustained GPU benchmark or comparison against the prior model. Rear hardware is modeled but not inspected with a dedicated behind-board camera; access remains intentionally restricted.
- Physical device profiling, reference-specific appearance, pixel pitch calibration and light-spill occlusion/photometry are future realism checks. No commits, deployment or asset purchases.
