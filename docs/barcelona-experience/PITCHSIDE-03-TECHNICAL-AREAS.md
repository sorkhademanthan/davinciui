# Pitchside refinement 03 — Technical area markings

## Design and implementation

- Two dashed white technical-area perimeters on the dugout touchline only. Each uses the modeled shelter's 13 m width plus one metre beyond either end and a front paint edge one metre outside the touchline, following [IFAB Law 1.9](https://www.theifab.com/laws/latest/the-field-of-play/#the-technical-area). The modeled shelter is illustrative; this is not competition certification or a surveyed Camp Nou plan.
- Centerline bounds: x = ±12 m centers, 7.45 m half-width; z = 35.05–37.65 m. The 10 cm stroke occupies a 15.00 × 2.70 m outer footprint. Rear edge stays inside the existing 38.25 m board plane. Dashed stroke length 55 cm, with 15 horizontal and three depth intervals, rounded joined corner dashes. Stroke width, cadence and rear boundary are artistic implementation choices.
- Analytic signed-distance paint function in the existing turf material and near-camera grass blade material, with derivative-based antialiasing, grain, lighting and roughness. No added textures, geometry, instances, or draw calls. No changes to camera or movement constraints. Shared dugout constants also drive grass exclusion around the platforms.
- Existing field markings and default seat explorer remain intact. Stylized clay inspection retains its previous schematic appearance; realistic daylight appearance supports all environment lighting modes.

## Verification

- Extended `scripts/test-stadium-turf.mjs` checks placement, clearances, generated shader constants, corner dashes, gaps, symmetry, absence of paint on the opposite touchline and between shelters.
- Dugout, pitchside navigation, stadium architecture, release/registry, TypeScript and targeted ESLint checks passed.
- Live local browser reviewed home in floodlit mode, away in daylight, and colored overhead plan; no shader errors or console warnings observed in pitchside. Preview left on the home shelter.
- Physical device GPU profiling and venue-specific reference verification remain pending. No new assets, commits or deployment.
