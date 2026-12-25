# Milestone 1 — architectural study

Status: **calibrated architectural milestone**, released for the daylight material pass. Not a surveyed or ticketing-grade model. No merge or commit has been made. The stage intentionally renders clay geometry, not a match-night simulation.

## Reference basis

- FC Barcelona, [future Spotify Camp Nou](https://espaibarca.fcbarcelona.com/en/spaces/future-spotify-camp-nou) and [new experience](https://espaibarca.fcbarcelona.com/en/a-new-experience): approximately 105,000 capacity, 48,000 m² tensile roof, double hospitality level, covered stands and open terraces.
- Robert Bird Group, [structural design and build appointment](https://www.robertbird.com/rbg-news/robert-bird-group-partner-with-limak-insaat-to-deliver-the-renowned-spotify-camp-nou-stadium-project/): 250 × 220 m published stadium envelope.
- IDOM, [cable roof engineering](https://www.idom.com/en/project/cable-roof-for-futur-camp-nou/) and [stadium project](https://www.idom.com/en/project/new-camp-nou/): cable-supported roof, front membrane/rear rigid cladding, 360° scoreboard concept, reconstructed third tier and double hospitality zone.
- FC Barcelona, [stadium history](https://www.fcbarcelona.com/en/club/facilities/spotify-camp-nou/history): 105 × 68 m pitch.
- Construction director interview, [Şantiye](https://www.santiye.com.tr/turk-yapi-sektorunun-avrupa-daki-buyuk-savasi-spotify-camp-nou-nun-insaatini-proje-direktoru-resit-yildiz-tum-yonleriyle-santiye-icin-ozetledi): reports 46 roof support columns and an approximately 833 m outer compression ring. Treat this as a secondary project-detail reference, not a dimensional construction drawing.
- Visual references: [official Espai Barça project gallery](https://espaibarca.fcbarcelona.com/en/about-the-project), [official interior concept image](https://espaibarca.fcbarcelona.com/assets/themes/1/img/media/1721041434_35%20Bowl%20fondo.thigh.webp), [AS exterior gallery](https://as.com/futbol/fotorrelato/asi-sera-el-nuevo-spotify-camp-nou-tras-la-remodelacion-f/), [official FC Barcelona gallery](https://www.fcbarcelona.cat/ca/fotos/2992006/espai-barca-nou-camp-nou). Concept renders differ from existing construction and are not calibrated camera references. No third-party artwork is bundled.

## Geometry and dimensional provenance

All world units are metres. The one-file installable component centralizes dimensions in ARCHITECTURE and three tier profiles. X is the pitch length; Z is its width. Section 0 is Lateral, 12 Gol Sud, 24 Tribuna, and 36 Gol Nord.

| Parameter | Model | Confidence |
| --- | --- | --- |
| Pitch | 105 × 68 m | Published pitch dimensions; exact in model |
| Stadium envelope | 248 × 216 m model facade; published 250 × 220 m building envelope | Building dimensions are approximate; cladding edge extends beyond the modeled facade |
| Roof coverage | 48,206 m² computed mesh area | +0.43% versus published ~48,000 m²; achieved using an estimated independent eave boundary, not a surveyed cladding profile |
| Roof outer perimeter | 832.16 m compression-ring centreline | -0.10% versus reported 833 m; outer cladding edge (266.7 × 236.7 m) is a separate estimated overhang |
| Roof opening | 122 × 90 m | Estimated, rounded-rectangle profile |
| Roof inner / outer elevations | 54 / 63.5 m | Estimated |
| Roof columns | 46 | Secondary source; position and member profile estimated |
| Cable runs | 92 radial runs in 46 paired bays, schematic lower stabilising cables | Model interpretation of cable-net typology; not load-tested |
| VIP levels | 2 | Verified design concept; exact offsets/heights (23–26.9 and 27.2–31 m) estimated |
| Lower terrace | 22 rows, pitch 0.77 m, rise 0.32 m, rake 22.6° | Estimated |
| Middle terrace | 26 rows, pitch 0.76 m, rise 0.44 m, rake 30.1° | Estimated |
| Upper terrace | 40 rows, pitch 0.70 m, rise 0.53 m, rake 37.1° | Estimated |
| Seat IDs | 89,664 selectable positions | Existing illustrative data preserved, not official 105,000-seat inventory |
| Seated eye height | 1.2 m above tread | Ergonomic modelling assumption, not survey |
| Vomitories / aisles / facade | Schematic | Estimated periodic portal recesses, open floor slabs and supports; not a real circulation plan |

Arc-length parameterization distributes chairs more evenly across each row. Tested centre-to-centre chair spacing ranges: lower 0.483–0.628 m, middle 0.467–0.591 m, upper 0.443–0.583 m; upper front rows remain tight and are not ticketing-grade. Chairs are scaled to retain a gap, and real seating inventory should be substituted before any production use.

## Review cameras

Normal interactive clay demo: http://localhost:3000/demo/stadium-seat-explorer?appearance=clay

| Camera | URL suffix | Qualitative visual review |
| --- | --- | --- |
| Middle Tribuna | `?inspection=middle-tribuna` | Three rakes, two hospitality levels, roof underside and horizontal midfield line visible; square viewport crops goal ends. Wider review viewport recommended. |
| Lower behind goal | `?inspection=lower-goal` | Goal aligns with long pitch axis and opposite stand; canopy/centre opening visible at seated eye height. |
| Upper corner | `?inspection=upper-corner` | Seat-level foreground, angled pitch, continuous upper tier and roof perimeter; clay geometry still lacks detailed roof cladding/seat shapes. |
| Plan | `?inspection=plan` | Roof opening contains pitch; canopy covers seat footprints in numerical tests. Shape broadly resembles public concept; modeled canopy area is calibrated, but exact corner curvature remains unverified. |
| Exterior | `?inspection=exterior` | Layered facade, separate roof profile, perimeter supports and visible roof seams; more regularly spaced and less articulated than the reference exterior. |

Observed all five cameras directly in the browser. Reference images were visually reviewed, but matching calibrated camera pairs and metric comparisons against architectural drawings are not available. This is a qualitative review and **not** an exact reconstruction claim. All five calibrated clay frames are saved as PNGs in `milestone-1/`; the corresponding daylight images are in `milestone-2/`. Additional frames can be downloaded via **Save view** in each fixed-view URL.

## Verification

- `node scripts/test-stadium-architecture.mjs`: checked all 89,664 seat IDs, finite geometry, section orientation, seat spacing, outward normals, pitch/roof envelope, stadium model roof mesh area, simulated canopy coverage and clearance.
- Minimum computed seated-eye to lower cable separation: 6.65 m. Minimum radial margin to roof outer edge: 10.50 m. These are geometric—not structural-code or building-safety—checks.
- `pnpm --filter web typecheck`, component ESLint, documentation validation and registry validation passed.
- Production Next webpack build passed for the calibrated geometry and daylight materials.
- Live browser: all five review views, upper Tribuna selection → section → sightline → demo confirmation. Browser rendered a stacked narrow layout without visibly clipping controls. Full mobile/fallback/console regression remains pending.
- Automated headless capture could not launch Chrome due to the host sandbox restrictions. To generate reproducible 1440 × 900 and mobile screenshots, run from the project root with the dev server active:

  ```sh
  node scripts/capture-stadium-architecture.mjs
  ```

## Calibration closeout and design limitations

- Roof mesh changed from 40,845 m² to 48,206 m² (+0.43% versus the published target). Compression ring centreline and cladding eave are now distinct. Estimated cladding extends ~8 m outside the approximate building envelope; it is a modelling inference, not an independently verified dimension.
- Middle and upper chair spacing improved without changing any of the 89,664 demo IDs. All chair centres remain covered in plan. Tier shapes are illustrative, not a real ticketing or circulation map.
- The detail-level geometry remains an approximation: no as-built BIM, actual seat survey, exact camera coordinates, roof deflection or licensed club graphics were supplied.
- Keep the calibrated neutral geometry selectable with `?appearance=clay`; use the same fixed camera URLs for daylight versus clay review.
- Full reproducible capture remains available via the capture script. All five saved clay screenshots were recaptured after roof and seating calibration.
- Do not merge to main. Proceed to the daylight material pass as authorized by the user; further architectural corrections can use the clay review mode.
