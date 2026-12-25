# Milestone 3 — matchday atmosphere

Status: **completed within the illustrative matchday scope**. This is an original stylized illustration, not a live fixture, actual attendee count, stadium photometric survey or game simulation.

## Implemented

- **Lighting:** runtime daylight, golden hour and floodlit night presets. Each changes procedural sky/environment reflections, key/fill/hemisphere lighting and select emissive materials. Night adds four broad overlapping spotlights, 92 roof fixture models with subtle halo sprites, illuminated concourse strips and light atmospheric haze. Sun shadows refresh when roof visibility or the sun direction changes. The night rig is approximate and does not cast individually simulated floodlight shadows.
- **Crowd:** independently adjustable 0–100% illustrative occupancy. A deterministic seeded permutation of all 89,664 existing seat IDs gives a stable distribution across density changes. Occupancy meshes are lazily allocated, share the seat transforms, preserve the selected seat as empty and swap in locally detailed smooth human silhouettes around the seated camera. The remaining spectators are low-poly instanced geometry. Shirt/skin/hair colors, ears, hands, occasional scarves and seated posture are varied deterministically.
- **Pitch activity:** optional 22 generic articulated players plus a ball, using a continuous looping 11-node passing sequence with coordinated formations, ball possession, receiving runs, contact shadows and lofted passes. Small nearby spectator posture changes run during match activity. The rest of the crowd stays static. No real player likeness, teams' official graphics, score, fixture, live data or new audio.
- **Performance:** simplified chairs when populated, separate near/distant crowd geometry, no crowd shadow casters, animation capped at approximately 24 rendered FPS after camera settling, no continuous animation in fixed inspection, reduced-motion, offscreen, hidden-tab or exterior views. Empty static views still render on demand. Data attributes on the canvas expose draw calls, triangles, approximate displayed crowd count and player count for QA.
- **Controls:** accessible Atmosphere disclosure with native lighting and occupancy selects and activity checkbox. Changes preserve selection and confirmation state; the geometry and clay mode are untouched. Defaults: daylight, empty, activity off.

## Review

Use http://localhost:3000/demo/stadium-seat-explorer and open **Atmosphere**. For reproducible fixed views:

| Scene | Query suffix | Capture |
| --- | --- | --- |
| Daylight, 90% crowd | `?environment=daylight&crowd=90&match=1&inspection=lower-goal` | [PNG](milestone-3/daylight-crowd90-match-lower-goal.png) |
| Golden hour, 50% crowd | `?environment=sunset&crowd=50&match=1&inspection=middle-tribuna` | [PNG](milestone-3/sunset-crowd50-match-middle-tribuna.png) |
| Floodlit night, 75% crowd | `?environment=night&crowd=75&match=1&inspection=upper-corner` | [PNG](milestone-3/night-crowd75-match-upper-corner.png) |
| Night exterior | `?environment=night&crowd=75&match=1&inspection=exterior` | [PNG](milestone-3/night-crowd75-match-exterior.png) |

The `crowd` query parameter is a percentage (0–100). The component's `initialCrowdDensity` prop instead uses a fraction (0–1); `initialEnvironment` and `initialMatchActivity` seed their respective controls.

## Verification

- Geometry tests: all 89,664 IDs round-trip, deterministic occupancy order is a true permutation, density normalization, seat shell winding, solar geometry, and exterior glazing eye-height clearance. Match sampler tests verify 22 players, field bounds, carrier-to-ball distance and continuity at kick, receive and loop boundaries.
- Fixed lower-goal daylight at 90%: 80,697 visible spectator instances (selected camera seat reserved), 559 near-LOD replacements, 6,095,264 submitted triangles.
- Fixed upper-corner night at 75%: 67,247 spectator instances, 907 near-LOD replacements, 6,297,602 submitted triangles.
- Interactive Tribuna section 329, row 38, seat 23: full occupancy produced 89,663 spectators and 22 players, with a visible pitch and advancing match time. Switched to golden hour and empty seating, disabled activity, confirmed the same seat locally. No captured browser errors.
- Live desktop 1440×900 and mobile-width 390×844 viewport checks passed without horizontal overflow. These are not real-device GPU benchmarks.
- Type check, targeted ESLint, docs/registry/asset validators, registry source equality and production webpack build (713 pages) passed. Refreshed all four fixed matchday captures. The reproducible capture script supports matchday settings: `STADIUM_APPEARANCE=daylight STADIUM_ENVIRONMENT=night STADIUM_CROWD=75 STADIUM_MATCH=1 node scripts/capture-stadium-architecture.mjs`. The browser host previously restricted headless Chrome startup; actual capture images here came from the live in-app browser.

## Remaining limitations

Players, spectators and lighting remain stylized; the match animation is a scripted passing loop, not a simulation or real fixture. Individual floodlight shadows and full crowd animation are not simulated. Higher-detail crowded views submit roughly 6M triangles; profile real mobile GPUs and verify reduced-motion/fallback behavior before production. Camera and seat interaction continuation: [Milestone 4](milestone-4.md). No audio has been added by this pass.
