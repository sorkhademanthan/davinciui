# Pitchside refinement 02 — Dugout architecture

## Design and geometry

- Two original 13 × 2 m modeled technical areas, with 12 individually sculpted padded seats per shelter. These dimensions follow the existing illustrative scene's navigation envelope; they are not surveyed venue measurements.
- Continuous curved canopy profile, sampled into eight independent transparent glazing bays per shelter, side panels, nine tubular support ribs per shelter, longitudinal rails, end mullions, kick plates, mounting plates and individual bolts.
- Beveled platform, nonslip floor, three front-edge grip strips, steel pedestal frames, separate seat-pan and backrest lofts, bolster cushions, soft headrests, armrest supports and seam channels. Navy/garnet home upholstery and quieter slate/blue away upholstery are original material choices, not documented team furniture.
- Reused procedural PBR textures with intentionally matte upholstery, physically based glazing with view-angle opacity, and inexpensive soft contact shading. No additional asset downloads or proprietary club graphics. Glazing approximates polycarbonate rather than using a second full transmission render.
- All geometry shares the existing scene resource tracking and disposal. Repeated components are instanced; 84,292 submitted model triangles across 32 instanced batches for both shelters (not including shadow passes). Existing default seat and pitchside routes are preserved.
- Two additional close-up jump points in the Viewpoint selector; seven total stops. Navigation continues to stop outside the shelter envelope. The model is not yet an enterable interior.

## Verification

- `node scripts/test-stadium-dugout.mjs` checks seat separation and bounds, canopy shape and bay count, attribute and normal validity, cushion orientation and caps, beveled part dimensions and safe close-up camera poses.
- `node scripts/test-stadium-pitchside.mjs`, `node scripts/test-stadium-turf.mjs`, `pnpm test:stadium`, `pnpm check:stadium-release`, TypeScript, targeted ESLint and diff whitespace checks passed. Installable registry mirrors the source.
- Live preview inspected from both approaches, including floodlit and daylight settings, and refined home close-up. No browser console warnings/errors observed. Observed displayed frame interval about 33.3 ms in the capped matchday preview; this is not a sustained GPU benchmark. Original seat explorer route opened successfully.
- No new external assets, audio changes, commits or deployment.

## Remaining production work

- Verify approved architectural references and actual furniture materials before describing this as a faithful Camp Nou reconstruction. Current model is an original illustrative design.
- Physical mobile/desktop GPU testing and long-session profiling; calibrate glazing reflections, environmental lighting, material details and quality-specific geometry if warranted.
- Extend safe movement and interaction only when implementing an enterable technical area. Keep existing collision bounds until then.
