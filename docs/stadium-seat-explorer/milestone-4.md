# Milestone 4 — camera and seat interaction

Status: **completed within the procedural demo interaction scope**. Device and production profiling continues in [Milestone 5](milestone-5.md).

## What changed

- Drag to orbit the overview and section, and drag to look around from the selected eye-height position. Scroll or pinch to zoom, with stage-specific yaw, pitch and zoom limits. Section camera stays above the rear tier and exterior facade.
- Native Camera disclosure offers labelled directional, zoom and reset buttons as keyboard alternatives. The seated camera rotates its look target and changes its lens rather than moving the eye position.
- Seat entry and departure follow eased cubic paths with quaternion orientation blending. Rear middle-tier seats descend in the open bowl before gliding beneath the modeled hospitality overhang. Interrupted transitions use the current rendered position rather than teleporting. Canopy is hidden in transit and restored at the final view; reduced motion snaps immediately.
- Three nearby rows are available in a horizontally scrollable button map; choosing a seat updates the same section/row/seat state and 3D highlight as the native selects. The map scrolls the active seat into view. Previous/next seat buttons allow comparison without leaving the seated view and are disabled at row boundaries.
- The engine differentiates a drag from a click/tap and guards pointer cancellation. The seat map uses a single tab stop with arrow and Home/End navigation; stage changes move focus to the new panel heading. Camera keyboard shortcuts and Escape are available in the open disclosure. Multiple component instances have distinct accessible group IDs. A new scene, section or seated seat resets the camera offsets. Environmental changes preserve offsets, selection and local confirmation. Fixed inspections omit controls. Static mode and WebGL failure expose native seat choices, honest review labels, and a local confirmation flow; rendering failures provide a Retry 3D action.

## Checks

- Pure tests: stage-specific camera clamps, normalized direction length, camera reset conditions, nearby-row bounds, geometry/seat IDs and match choreography.
- Live browser: overview rotation/zoom/reset; selected row 9 seat 12 through the map; entered seated preview; look-right and zoom-in preserved the exact eye anchor; next seat changed eye anchor and reset offsets; local confirmation worked. Section drag changed camera offsets without picking another seat. Switching to 75% crowd, floodlit night and activity retained the seated selection, confirmation and camera offsets; reported 67,247 spectators and 22 players.
- 390×844 and 1440×900 viewports: no document-level horizontal overflow. Mobile map scrolled to seat 26; next seat disabled at row end. Desktop section controls fit in the panel. Mouse drag tested; actual multitouch pinch and wheel input not independently benchmarked.
- Type check, targeted ESLint, docs/registry/asset validation and exact installable source copy passed. Production webpack build passed (713 pages). The automated browser capture script includes new camera/neighbor checks; headless Chrome startup was restricted previously, so these interaction results are from the live browser. Earlier dev-server reconnect/hot-reload warnings were visible in the accumulated console history; they did not prevent the tested flow.

## Closeout verification (2026-12-24)

- 4,320 sampled edge/mid-row entry paths and their reverse paths across all 48 sections and three tiers cleared the conservative modeled tier/hospitality envelopes (minimum sampled clearance 0.37m). This is a model-space sample check, not an exhaustive collision or real-world sightline guarantee.
- Live browser: mouse-picked a section and then a specific seat through the partitioned mesh IDs; arrow-key selection moved focus to Row 39 Seat 25 and retained one seat-map tab stop. Keyboard camera look/zoom/reset/Escape and wheel zoom worked, with unchanged seated eye anchor. Last-seat buttons correctly disabled; rapid exit/re-entry settled on the expected seat.
- Rear middle-tier row 26 seat 20 arrived at the exact eye position (99.332, 22.600, 12.336), with pitch visible below the overhang; exit returned to section view. Lower row 1 and upper row 39 also reviewed.
- 390×844 and 1440×900 browser viewport checks found no document overflow. Mobile map keyboard End selected the last seat and autoscrolled; automatic quality adapted on resize. Forced reduced-motion demo showed no in-flight transition, fixed eye position during look controls, and stable frame count at rest. Forced static demo confirmed a seat with zero WebGL canvases and no errors during the tested flow.
- Targeted ESLint, TypeScript, docs and registry validation, asset checks, exact registry source synchronization and production webpack build (713 pages) passed.
- The forced WebGL-creation failure/retry path is implemented and added to the browser capture test; not independently run in the live browser. Actual multitouch pinch, assistive-technology combinations and GPU timing on physical devices remain release QA. No booking integration, deployment or branch merge.

Continue with [Milestone 5](milestone-5.md).
