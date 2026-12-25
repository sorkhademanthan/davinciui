# Milestone 8 — production architecture asset pipeline

**Status:** first implementation and local browser verification complete. The original, illustrative stadium remains the default. Production architectural assets and physical-device qualification remain open.

## What changed

- Optional, independently loaded static binary glTF shells for the canopy and façade. GLTFLoader and MeshoptDecoder are dynamically imported only if needed. Each slot preserves the procedural counterpart until a model passes validation. Bad, missing, obsolete or failed requests never disable the other valid slot. Retry is available, and reverting to procedural shells removes and disposes imported GPU resources.
- Same-origin embedded assets only; 12 MiB streamed download, 400k triangles, 256 nodes, 128 actual mesh objects, 24 images, and 4096px textures per shell. Static single scene, no external buffer/image URIs, skin, animation, embedded camera or light. A 25-second fetch deadline, stale request guards, bounds checks, and sampled pitch-opening checks protect normal rendering. These are client integration checks, not a guarantee against arbitrary untrusted files; only publish vetted assets.
- Unit/metre alignment uses the existing 105 × 68m pitch at the origin. Existing seat IDs (89,664), tiers, pitch, aisle/deck, cable structure, scoreboard, lamps, camera, inventory, and crowd/player rendering are not replaced. Clay inspection and static previews do not load these optional shells. No audio changes.
- Original deterministic QA fixtures are served at `/stadium-assets/canopy-fixture.glb` (209,816 bytes, 8,832 triangles) and `/stadium-assets/facade-fixture.glb` (126,880 bytes, 3,072 triangles). They reproduce our own simplified geometry only. They are not a detailed Camp Nou model, survey, licensed club artwork or claim of accurate architecture.

## Asset handoff for a 3D artist

1. Obtain an authorized source model of the intended completed stadium, with permission for redistribution in a public component library. Keep source/put license and attribution in an asset manifest. Clarify intended building phase vs. actual as-built geometry.
2. Work in Blender or equivalent. Use metres (+X pitch length, +Z pitch width, +Y vertical **in exported glTF**, not Blender's native Z-up space). Pitch centre is (0,0,0). Apply object transforms and export separately, preserving world alignment. Use the original fixture GLBs as calibration references; do not rescale them.
3. Export the **canopy cladding** (membrane, underside, outer metal) separately from the **façade glazing/frame/rail** shell. Do not include a duplicate bowl, seats, pitch, roof support lattice/cables, lamps, or scoreboards. Validate offsets from the existing architecture before expanding to new replacement slots.
4. Each shell should be centred within 3m of X/Z origin; horizontal extents X=235–285m and Z=195–255m. Canopy Y=52–70m with at least 2m vertical extent; façade min Y=-5–10m, max Y ≤56m and height ≥35m. Leave the full pitch opening unobstructed. These tolerances are the current illustrative scene's coordinate contract, not official stadium measurements.
5. Bake high-poly surface detail to PBR texture maps (concrete roughness and normal, membrane fabric, brushed metals, glazing); use realistic scale, colour, roughness, metallic values, consistent texel density and non-overlapping UVs as appropriate. Export static self-contained glTF 2.0 binary, triangle primitives, embedded PNG/JPEG/WebP. Uncompressed geometry or Meshopt export supported. Draco and KTX2/BasisU are not yet supported by this integration; use local decoders in a future pass. Verify total byte budget and texture memory as well as individual checks.
6. Host the models on the same origin. The demo fixtures are small enough for the repo's strict 1.5 MB public-file budget; larger approved production assets require a separate reviewed same-origin asset-serving strategy. Never commit purchased or restricted model files unless their license permits this.
7. Compare eye-level and exterior views against authorized reference imagery. Check daylight, sunset, night, seat visibility, lighting, window reflections, loading/failure and actual GPU performance before approving the production assets.

## Usage in an installed component

```tsx
<StadiumSeatExplorer
  architectureAssets={{
    canopy: "/stadium-assets/approved-canopy.glb",
    facade: "/stadium-assets/approved-facade.glb",
  }}
  onArchitectureStatusChange={(status) => {
    // Each slot: procedural | loading | ready | fallback.
    console.log(status);
  }}
/>
```

Supply real, approved files at those example URLs. No props are required for the existing procedural version.

## Review and verification

- [Interactive model preview](http://localhost:3000/demo/stadium-seat-explorer?model=sample)
- [Exterior reference view](http://localhost:3000/demo/stadium-seat-explorer?model=sample&environment=sunset&inspection=exterior&crowd=0)
- [Invalid façade fallback](http://localhost:3000/demo/stadium-seat-explorer?model=partial)
- [Missing canopy fallback](http://localhost:3000/demo/stadium-seat-explorer?model=missing)
- [Live swap QA](http://localhost:3000/demo/stadium-seat-explorer?model=sample&integration=1&debug=1&motion=reduce&crowd=0)

Verified in the in-app browser: 11,904 asset triangles when both are ready; invalid façade left the 8,832-triangle canopy active and Retry reproduced fallback; missing canopy left the 3,072-triangle façade active. Live GLB → procedural → GLB replacement kept the exact camera position and increasing frame count on the existing renderer; verified again from Section 325, Row 19, Seat 15 (selection and eye position unchanged). Static mode had no canvas, and clay mode stayed procedural. Pure tests validate URL policy, fixture headers and budgets, triangle modes, model alignment, open pitch and resource disposal in addition to existing seat/camera/player/audio checks. Web TypeScript, targeted ESLint, docs, registry and asset budgets passed; the full Next.js webpack production build succeeded (713 static pages generated). Regenerate QA assets with `node scripts/generate-stadium-architecture-fixtures.mjs`; regression assertions are in `scripts/test-stadium-architecture.mjs` and the live QA scenario in `scripts/test-stadium-integration.mjs`. The expanded headless suite itself was not run this pass.

## Remaining production gates

- M8 asset acceptance: detailed licensed geometry, measured alignment, actual materials, visual review, and target device profiling. The pipeline is ready for evaluation, not photoreal production certification.
- M9: licensed or original realistic rigged players with animation and crowd LOD/instancing, motion diversity; preserve seat and ball paths.
- M10: verified reference lighting, baked lighting/PBR, audio quality and spatial mix when user provides an authorized recording; silent by default.
- M11: optimised delivery, texture compression, LOD streaming, physical mobile/desktop tests, keyboard/accessibility and WebGL fallback; validate installability, license manifest, build and deployment. Full-production FPS/load-time targets must be measured, not inferred from triangle counts.

No merge, push or deployment.

## Engineering closeout — 24 December

The **engineering portion of M8 is complete** for the original illustrated scene. Replaced the normal demo's optional low-detail shells with original, more detailed PBR assets. Library consumers still get the procedural venue unless they supply model URLs. No official or surveyed architecture was supplied, so approval of a faithful Camp Nou reconstruction remains blocked on an authorized detailed model.

- `canopy-detail.glb`: 512,932 bytes, 15,678 triangles; calibrated membrane, underside, outer metal cladding and solar surfaces. Embedded original woven-fabric base colour, normal and metallic/roughness textures; brushed-metal and solar-cell materials.
- `facade-detail.glb`: 648,300 bytes, 13,056 triangles; multi-level glazing, sill/rail geometry, physical vertical mullions and embedded emissive window, base colour and metallic/roughness maps. Combined assets: 1,161,232 bytes, 28,734 triangles. Both individually meet the 1.5 MB repo asset cap.
- Authored exclusively from the project's geometry and deterministic generated PBR tiles. `apps/web/public/stadium-assets/manifest.json` records hashes, byte sizes, provenance and coordinate contract. Regenerate with `node scripts/generate-stadium-detailed-assets.mjs`; no model or texture downloads.
- Added decoded buffer-view and aggregate texture-pixel guards, including Meshopt decoded lengths, plus anisotropic texture sampling. Existing independent failure, retry, cancellation, cleanup and pitch-opening validation preserved. Night illumination skin now lives outside the swappable shell so imported canopy surfaces do not suppress the pink/blue exterior effect. Existing preset-dependent environment reflections are retained.
- Default local demo automatically loads the two detailed assets. Explicit `model=detail` selects them in inspection and integration routes; `model=sample` remains the compact fixture, `model=procedural` disables the imported shells. Clay/static previews stay procedural. Ready technical status is hidden from the normal seat experience; failures/loading still get a visible status and Retry models.
- Live browser: daylight/golden-hour and night exterior, 90%-occupied seated night preview, both assets ready (28,734 triangles), no horizontal overflow, sound off. Verified canopy lighting persists; detailed shell hot-swap preserved Section 325 / Row 19 / Seat 15 and exact eye point (-8.127,42.540,91.940); invalid façade retained the valid 8,832-triangle canopy and Retry. The camera/seat/inventory system and all 89,664 IDs are unchanged.

Review:
- [Default matchday](http://localhost:3000/demo/stadium-seat-explorer)
- [Detailed daylight exterior](http://localhost:3000/demo/stadium-seat-explorer?model=detail&inspection=exterior&environment=daylight&crowd=0)
- [Detailed night exterior](http://localhost:3000/demo/stadium-seat-explorer?model=detail&inspection=exterior&environment=night&crowd=0)

**Still pending:** a licensed or project-owned accurate architectural model, detailed source materials/lighting reference, and physical-device validation. M11 covers compressed texture/geometry delivery beyond current uncompressed/Meshopt + embedded PNG/JPEG/WebP support, LOD and final performance gates. No external media fetched, no audio changes.

Final engineering verification: full Next.js production webpack build passed, generating 713 static pages.
