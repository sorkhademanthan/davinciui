# Milestone 5 — rendering performance and component-library readiness

Status: **implementation complete within the browser/demo performance scope**. This milestone focuses on reducing rendering cost and exposing predictable component integration options, not claiming a hardware FPS result.

## Implemented

- Partitioned the 89,664 instanced seats into 144 tier/section meshes. Contiguous global IDs map into each block and back during ray picking; spectator placement, material colors and selected seat transforms still use the exact same matrices. Three.js can frustum-cull blocks independently.
- In empty seated views, only the selected and adjacent sections (at most 3,120 chairs in High) use detailed seat shells and local supports, instead of every chair in the arena. Performance uses only the selected section. Occupied views retain simplified chairs.
- Configurable `quality`: `auto` (default; high at stage widths of 600px or more, performance below), `high`, and `performance`. Fixed inspections default to High. Performance limits DPR to 1, caps settled match and marker rendering at 20 FPS, and prioritizes the closest 220 detailed crowd instances. High uses the existing DPR ceiling (default maxPixelRatio 1.5, configurable to 2), 24 FPS, and up to 1,500 detailed local spectators. Total occupancy and seat positions are unchanged.
- Stop scheduled frames offscreen/hidden and reset elapsed time after idle. Expose canvas telemetry for profile, DPR, rendered frames, detailed seat blocks, near spectators, triangles and draw calls.
- Integration props: `quality`, `reduceMotion` (always respects OS preference), and `staticPreview`. Documentation and installable registry source are synchronized.

## Reproducible browser review

- Default: http://localhost:3000/demo/stadium-seat-explorer
- High: http://localhost:3000/demo/stadium-seat-explorer?environment=night&crowd=75&match=1&inspection=upper-corner&quality=high
- Performance: http://localhost:3000/demo/stadium-seat-explorer?environment=night&crowd=75&match=1&inspection=upper-corner&quality=performance
- Reduced motion: http://localhost:3000/demo/stadium-seat-explorer?motion=reduce
- Static: http://localhost:3000/demo/stadium-seat-explorer?static=1

Same upper-corner night camera, 75% occupancy, 22 players, in-app browser (actual submitted triangles, not GPU FPS):

| Metric | M3 baseline | M5 High | M5 Performance |
| --- | ---: | ---: | ---: |
| Spectators | 67,247 | 67,247 | 67,247 |
| Near spectators | 907 | 907 | 220 |
| Triangles | 6,297,602 | 5,909,442 | 4,811,616 |
| Draw calls | 553 | 679 | 679 |
| DPR | 1.5 | 1.5 | 1.0 |

Performance submits about 18.6% fewer triangles than the current High profile and about 23.6% fewer than the prior milestone baseline. At the same CSS canvas size, DPR 1 vs 1.5 means approximately 55.6% fewer framebuffer pixels. Draw calls increased due to section partitioning; these counts are not actual frame-rate/memory/battery benchmarks. The empty upper rear-seat review submitted about 2.85M triangles with 3,120 detailed chairs rather than using detailed geometry for all 89,664 chairs. A lower first-row mobile preview used 308 detailed chairs in one section and submitted about 1.66M triangles.

## Verification

Architecture/seat IDs, match choreography, 4,320 transition paths, keyboard navigation and profile tests passed. Targeted ESLint, TypeScript, docs/registry/asset validation, exact registry source verification and the production webpack build (713 pages) passed.

## Closeout — batching, adaptive quality and deferred initialization

- The 144 aisle meshes are now 36 four-section batches with byte-identical position, normal and UV data. Portal backs and frames use six tier-level instanced meshes instead of 192 individual meshes. Pickable decks and seat identities are untouched. Coarser culling trades some additional submitted triangles for fewer calls.
- Auto starts in the width-based profile. In a wide interactive scene after a startup/resize grace period, 18 sustained slow RAF samples (42 ms or greater, decaying on faster samples) switch to Performance for the rest of that renderer session. Idle/hidden/offscreen sampling is reset; explicit High/Performance, fixed cameras and reduced-motion mode are not changed by the heuristic. This is intentionally one-way to avoid quality oscillation.
- Offscreen instances defer creating the WebGL context and constructing the scene until their first positive viewport intersection. After initialization, offscreen render loops suspend as before. Latest props and seat selection are applied upon initialization.
- Canvas telemetry includes `data-setup-ms` (synchronous scene construction, not all shader/crowd initialization), `data-submit-ms` (smoothed CPU-side render calls, not GPU timestamps), `data-frame-interval-ms` (recent render submission interval, 0 after gaps), `data-geometries`, `data-textures`, and `data-quality-reason`. Counts are not GPU byte estimates or real display FPS.
- Same 75% occupied upper-corner night inspection, 1440×900 viewport, current browser DPR 1.0: High 6,169,354 triangles / 498 draw calls; Performance 5,071,528 triangles / 498 calls; 67,247 spectators and 22 players in each. At the narrower 710×746 review viewport High was 5,934,490 triangles / 472 calls at DPR 1.5. Compared with the previous recorded 679 calls, the wide review now submits approximately 27% fewer calls; viewport/frustum and DPR affect comparability. Performance submits ~18% fewer triangles than current High. The original table above is retained as the prior closeout baseline, not an identical-hardware benchmark.
- Live verification: a 1440×800 two-instance page had one ready canvas and a second waiting host at y=828. Scrolling to the second via its seat action created its canvas with the latest seat/stage; the first instance remained independent. 390×844 direct seat initial state used the compact Performance profile with no document overflow.

## Final build verification

Pure architecture/camera/inventory/quality checks, targeted ESLint, TypeScript, formatting, docs/registry/asset validation, exact single-file registry source and final production webpack build (713 pages) passed.

## Remaining real-device validation

Desktop and mobile physical GPU frame times, memory/battery and pinch testing remain hardware-dependent. The new focused browser harness covers forced context loss/retry, offscreen initialization, two-instance embedding and emulated multitouch. The local sandbox blocked headless Chrome startup, so the harness is supplied for a device/CI run, not marked passed. Live in-app browser verified actual `WEBGL_lose_context` via the opt-in integration diagnostic, fallback with zero canvases, preservation of local confirmation, and successful Retry 3D returning to the same seat. No captured page errors. Initial context-creation failure and emulated multitouch remain harness/CI checks. No deployment or merge without approval.

Continue with [Milestone 6](milestone-6.md).
