# Milestone 2 — daylight materials and lighting

Status: **completed within the illustrative procedural-rendering scope**, approved to proceed to [Milestone 3](milestone-3.md). The empty daylight and clay inspection modes remain available. No change to the selectable inventory or ticket demo flow. This is not a photographic reconstruction.

## Implementation

- The same calibrated bowl, supports, tier profiles and canopy as [Milestone 1](milestone-1.md). Seat positions and IDs are material-independent.
- Procedural striped turf with fine grain and pitch markings; goal frames and nets; pitch-facing boards with unmirrored letters and solid backs.
- Instanced rounded chair shells with pedestal supports, alternating garnet/navy seat blocks, subtle per-instance shade variation and an original descriptive CAMP NOU seat mosaic.
- Metal railings, layered concrete, glazed hospitality bands, membrane/cladding seams, dark steel roof members and procedural solar modules. The solar layout is illustrative, not an official installation drawing.
- Static directional daylight, hemispheric/sky lighting, procedural environment reflection, tone mapping and selective static shadow casters. Roof visibility invalidates the shadow map; rendering remains on demand after camera motion settles.
- Closeout: added deterministic concrete, fabric and glazing finishes; recessed exterior glass, mullions and terrace rails; paved perimeter with seams; transparent pitch-side shelters and benches; night-ready lamp housings; softer static sunlight shadow filtering. Refit overview cameras using the actual rounded perimeter instead of the conservative box.
- Distant seat geometry uses 24 rather than 56 triangles per chair; seat support detail is shown in empty seated views only. This keeps seat IDs and pick transforms identical, removes approximately 1 million support triangles, and reduces the empty exterior review to roughly 2.7 million rendered triangles (compared with roughly 6.7 million in the detailed empty seated view).
- Exterior glazing clearance is tested against all seating tread and eye-height bands. The upper glass was moved outside the seating rake after finding a row-38 obstruction in the live browser.
- No third-party imagery, logo, sponsor graphics or newly generated audio added. The empty scene remains the default; crowds and pitch activity are opt-in in Milestone 3.

## Review

Run the normal interactive demo at http://localhost:3000/demo/stadium-seat-explorer (daylight by default). Use `?appearance=clay` to inspect the neutral geometry.

| View | Daylight review URL | Captured |
| --- | --- | --- |
| Plan | `?appearance=daylight&inspection=plan` | [PNG](milestone-2/plan.png) |
| Exterior | `?appearance=daylight&inspection=exterior` | [PNG](milestone-2/exterior.png) |
| Middle Tribuna | `?appearance=daylight&inspection=middle-tribuna` | [PNG](milestone-2/middle-tribuna.png) |
| Lower behind goal | `?appearance=daylight&inspection=lower-goal` | [PNG](milestone-2/lower-goal.png) |
| Upper corner | `?appearance=daylight&inspection=upper-corner` | [PNG](milestone-2/upper-corner.png) |

All five final empty daylight frames were recaptured at the same square review viewport as the calibrated clay frames. The gallery poster is a crop of the upper-corner daylight frame.

## Verification

- `node scripts/test-stadium-architecture.mjs` passes, including the roof calibration, 89,664 seat IDs, gap/clearance checks, daylight seat shell winding, solar geometry UVs and area.
- Typecheck, targeted ESLint, docs and installable registry validation, Next production webpack build passed.
- Live browser: all daylight fixed review cameras rendered; goal-side board corrected and rechecked. Tested exterior toggling, Upper → Tribuna → Section 329 → Row 38 → Seat 23 → preview → confirmation; no captured browser errors.
- Live responsive QA at 1440 × 900 and 390 × 844 showed no horizontal overflow; navigation and the atmosphere menu remained usable. This is a desktop-browser viewport test, not a physical mobile GPU benchmark. Automated headless Playwright capture was previously restricted by the host Chrome sandbox; repeat fallback, reduced-motion and physical-device performance checks before release. Run `STADIUM_APPEARANCE=daylight node scripts/capture-stadium-architecture.mjs` with a working Chrome installation.

## Closeout and limitations

This completes the visual material pass for the original procedural demo, not photorealism or an official as-built scan. Additional architectural drawing/camera references, licensed assets, real seat surveys, fine PBR detail and real-device frame-rate profiling remain future improvements; no ticketing-grade sightline guarantee is made. Night lighting and match atmosphere are reviewed separately in [Milestone 3](milestone-3.md).
