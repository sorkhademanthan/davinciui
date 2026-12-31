# Pitchside refinement 07.1 — Broadcast camera operators and equipment

## Experience and placement

- Four original illustrative production stations: two on each long sideline at x ±24.5 m, z ±36.75 m, inside the existing LED board perimeter. They are authored positions, not surveyed Camp Nou broadcast locations.
- Each station has a professional-style box-zoom camera, lens glass, rectangular shade, fluid pan/tilt head, telescoping tripod legs, spreaders, rubber feet, rear viewfinder, tally lamps, control grips, latching road case, cable run and coiled cable. Ground contact shading uses the existing procedural soft-shadow texture.
- Four additional operators share the existing articulated character meshes, with varied appearances, media clothing, original MEDIA labels, headsets and boom microphones. The existing 16 dugout characters and seat occupancy remain unchanged.
- Pan and tilt follow the existing simulated ball position with finite mechanical limits, ±1.08 radians horizontally; the tally selection responds to the ball's pitch quadrant. The monitor is an illustrative viewfinder graphic, not a live camera feed. No recordings, camera permission, proprietary broadcaster assets, or network dependencies are introduced.
- Operator torso/head rotation and two-arm inverse kinematics follow the actual transformed camera control grips. Maximum sampled wrist-to-grip error is 0.0178 m over 6,400 arm solves. Reduced motion retains a stationary sampled pose rather than advancing the match.
- Two new shortcuts: Broadcast camera close-up and Opposite broadcast camera. Thirteen total viewpoints. Match activity toggles equipment and camera operators together; clay/inspection fallback does not expose the new stations.

## Rendering and circulation

- Equipment is built in ten shared instanced material batches, with only the moving camera head batches updated each frame; 17,352 equipment triangles across four stations.
- Existing human pool now submits 113,900 triangles in 25 batches (includes the four operators, headset and bib). Previous pool: 88,180 triangles in 23 batches. Increment for the complete feature is 43,072 submitted model triangles and twelve batches. No additional external payload.
- Swept collision uses conservative footprints for tripod, operator and road case. The direct walking corridor remains continuous at z ±34.75 m. Existing dugout aisle and field boundaries are retained. Visitors can move out of overlapping stations if match activity is enabled while standing inside a footprint.
- Uses existing lighting, adaptive match cadence and disposal registries. Equipment and staff do not submit geometry while match activity is disabled.

## Verification

- New `scripts/test-stadium-broadcast.mjs`: four unique stations/operators, safe positions and viewpoints, bounded pan/tilt, four tally states, 6,400 arm solves, swept station collision and escape, clear touchline path, inactive movement.
- Staff, pitchside (13 stops), dugout, turf, LED, full stadium regression, registry/release parity, TypeScript and targeted ESLint passed. The final material/contact-shadow pass also passed targeted broadcast/release checks.
- Live browser inspected both sidelines, daylight and floodlit night; verified four cameras, four operators, seventeen-thousand equipment triangles, changing pan and tally values, activity-off zero counts, and no console errors at the final close-up.
- Models remain procedural and stylized rather than photorealistic. No physical-device performance certification, no live broadcast render-to-texture feed, and no claim of exact venue equipment. No commit, push or deployment.
