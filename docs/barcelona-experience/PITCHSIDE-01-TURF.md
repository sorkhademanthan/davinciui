# Pitchside refinement 01 — Turf

## Implementation
- Original deterministic 256×256 RGBA data texture (256 KiB raw before mipmaps) for grass grain, two normal-slope channels and broad patch variation. World-space sampling across a continuous lawn replaces stretched pitch/apron UVs. No external assets or network requests.
- Alternating 7.5 m mowing bands with subtle view-dependent nap, multi-scale tonal variation, localized wear, roughness, world-space normal response and a restrained sky-fill approximation. The existing daylight, golden-hour and floodlit lighting presets remain intact.
- Continuous field-level geometry avoids the former 5.5 cm apron/field height seam. The existing clay inspection still uses the schematic texture.
- Derivative-antialiased analytic field paint: 105 × 68 m playing rectangle, modeled 12 cm markings, center circle, halfway line, penalty and goal areas, penalty arcs, corner arcs and 22 cm spots. Paint follows the same world coordinates as the geometric grass.
- Original gently curved tapered grass blades, 16–38 mm tall, with root shading and softened upright-normal lighting. Stable world-aligned 1 m tiles are refreshed when the camera changes cell or quality; single active instanced draw call, fixed 169-tile ceiling, fades with distance, receives existing stadium shadows, no expensive per-blade cast-shadow pass. Conservative barriers exclude benches/bounds. No grass geometry is allocated for normal seat and plan views.
- High LOD: 18×18 clumps per tile, 3 blades per clump, 3 triangles per blade, 6 m fade radius. Performance: 13×13, 3.3 m radius. Both geometries are cached and disposed with the stadium; reuse one instanced mesh. Surface material remains beyond the fade radius.

## QA
- `node scripts/test-stadium-turf.mjs`: deterministic grain, marking dimensions, grass geometry, bounded stable tiles and both LOD budgets.
- `pnpm test:stadium`: previous architecture/camera/player/asset/audio checks passed. `pnpm check:stadium-release`, TypeScript and registry parity passed.
- Live browser: reviewed night, daylight and golden hour, close downward camera, high-quality 1440×900-like desktop, opposite touchline navigation and overhead field markings. No WebGL shader errors observed. Default halfway position submitted 443,232 blade triangles high (152 tiles) and 104,949 performance (69 tiles); overhead uses zero. Observed ~33 ms displayed frame interval in local matchday preview, which is capped at 30 FPS, not a sustained device benchmark. No additional GLBs or audio.
- Fixed the existing daylight pitchside heading contrast while reviewing presets.

## Remaining fidelity and release work
This is an original physically inspired turf approximation, not measured material of the actual Camp Nou or a photo scan. Geometry depicts a representative subset of blades; fine detail is shader-based. Physical mobile GPU/thermal tests, extended benchmarks, and final color calibration with approved reference assets remain. Next: detailed dugout architecture, then movement/collision refinement. No commit or deployment.
