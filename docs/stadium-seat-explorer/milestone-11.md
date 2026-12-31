# Milestone 11 — reference-driven realism

## 11.1 — Architectural model refinement

Status: **implemented and locally verified, 31 December 2026**. This is an original, concept-inspired web model of the renovated Camp Nou, not a surveyed or officially licensed architectural digital twin. No paid model, external meshes, render images, or new recordings were added. All changes remain on `feat/stadium-seat-explorer`; the local M10 audio work is retained.

### Architectural reference study

The [IDOM stadium project](https://www.idom.com/en/project/new-camp-nou/) identifies the new third stand, two hospitality levels, and three public open-air perimeter terraces. Its [upper stand concept](https://www.idom.com/wp-content/uploads/2023/08/View-07.jpg), [lower tier concept](https://www.idom.com/wp-content/uploads/2023/08/View-08.jpg) and [perimeter concourse concept](https://www.idom.com/wp-content/uploads/2023/08/View-09.jpg) were reviewed alongside the earlier user-supplied architectural references. [IDOM's roof engineering description](https://www.idom.com/en/project/cable-roof-for-futur-camp-nou/) informs the next roof phase: the front membrane, rigid rear cladding, cable net and up-to-90-m cantilevers. References inform the shape and spatial relationships; the original images are not used as textures and are not redistributed.

The goal is the renovated stadium concept, not an assertion of the current as-built state. The reference concepts include a 360-degree screen whereas earlier user references depict discrete screens; 11.1 retains the existing original three-screen configuration until the roof/display specification is explicitly settled.

### Geometry delivered

| Feature          | Model implementation                                                                                                                                                                                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Perimeter        | Three independently modeled open concourses at 8.5, 22.1 and 39.2 m, plus a non-public service rim at 54 m. Chamfered slab edges, low curbs, rails, recessed soffit ribs, and independent columns articulate the exterior.                                                                        |
| Upper façade     | Slopes from model depth 58.3 m at its base (height 41 m) to 63.45 m at its top (height 52.1 m). The third terrace gains a 5.7 m modeled recess at the base of the glazing; top envelope is unchanged.                                                                                             |
| Bowl             | Closed chamfered tier nosing profiles sit below the treads, creating visible slab depth and shadow lines without adding an obstruction at seated-eye height.                                                                                                                                      |
| Hospitality      | Two stacked bands at 23.0–26.9 m and 27.2–31.0 m with individually separated, recessed panes, piers, framing, soffits, thick floor slabs and pitch-facing blue ribbon bands; 144 bays per level.                                                                                                  |
| Circulation      | 48 recessed portal thresholds, side reveals, and soffits occupy existing aisle openings, without moving chairs or closing off the modeled entrance.                                                                                                                                               |
| Asset continuity | Procedural, detailed and fixture façade geometry share the same sloped glazing helper. Permanent structural detail remains visible with or without optional imported assets. The existing canopy GLB is unchanged, as are the seat map, camera, interaction, players and local audio integration. |

All numbers other than the sourced base dimensions in [Milestone 1](milestone-1.md) are illustrative design estimates in world metres. They are not measurements from construction drawings; the circulation and seating design must not be used for real accessibility, safety, or ticket allocation decisions.

### Review links

- [Normal interactive matchday](http://localhost:3000/demo/stadium-seat-explorer)
- [Daylight exterior, detailed façade](http://localhost:3000/demo/stadium-seat-explorer?inspection=exterior&appearance=daylight&model=detail)
- [Upper goal, occupied night interior](http://localhost:3000/demo/stadium-seat-explorer?inspection=upper-goal&appearance=daylight&model=detail&crowd=90&match=1&environment=night)
- [Neutral geometry, middle Tribuna](http://localhost:3000/demo/stadium-seat-explorer?inspection=middle-tribuna&appearance=clay)
- [Procedural fallback exterior](http://localhost:3000/demo/stadium-seat-explorer?inspection=exterior&appearance=daylight)
- [QA fixture exterior](http://localhost:3000/demo/stadium-seat-explorer?inspection=exterior&appearance=daylight&model=sample)

The fixed inspection views support Save view. The first three links were checked in the live browser. The night scene clearly exposes both hospitality bands and the roof outline; the daylight exterior distinguishes the recessed glazing, terrace slab edges, and separate rails. The remaining links are available for comparisons, not independently visually accepted in this pass.

### Asset and compatibility checks

| Asset                       |     Bytes | Triangles |
| --------------------------- | --------: | --------: |
| Detailed canopy (unchanged) |   512,932 |    15,678 |
| Detailed façade (revised)   |   648,708 |    13,056 |
| Total                       | 1,161,640 |    28,734 |

Simplified façade fixture: 127,080 bytes. Manifest includes content hashes and original asset provenance. No public file exceeds the repository's 1.5 MB limit. Reproduce from the root:

```sh
node scripts/generate-stadium-architecture-fixtures.mjs
node scripts/generate-stadium-detailed-assets.mjs
node scripts/test-stadium-architecture.mjs
pnpm --filter web exec tsc --noEmit
pnpm validate:registry
pnpm validate:docs
pnpm check:assets
```

- All 89,664 IDs decode to their original coordinates and the pre-M11.1 SHA-256 fingerprint of every seat and seated-eye coordinate (to five decimal places) is unchanged.
- 36,096 new-detail triangles checked for finite vertices, normals and nondegenerate triangles. Portal geometry stays on the two inset aisle sides and within the modeled vertical aperture. All 288 hospitality bays are generated; the three open terraces and upper glazing recess pass geometry checks.
- 108 representative rays from seated eyes to pitch centre pass checks against the **new tier lips and glazing**. This is not a complete sightline certification. Existing camera-path regression passes 4,320 sampled travel paths, and original roof coverage/clearance checks pass.
- All existing architecture, character, material, GLB, camera, crowd, performance-monitor and mocked audio regressions still pass.
- Web TypeScript, targeted ESLint, registry (164 items), docs (140 slugs), asset budget, and installable source parity pass.
- Browser review: exterior and occupied upper-goal fixed view render both detailed GLBs; normal demo uses the rigged 22 footballers and 80,697 spectators at 90% crowd, with sound off. Next seat updates Seat 13 to Seat 14 and no browser errors were reported. In the 1280 × 720 review viewport, the normal matchday submits about 6.18 million triangles / 765 draw calls; the upper-goal fixed view about 6.67 million / 801. These are instantaneous render counts, not a new FPS benchmark or a physical-device acceptance test.

### Remaining work and decision gates

- **11.2 — Roof structural detail:** study the compression/tension ring, spoke and cable connections, edge fittings, membrane panel segmentation, underside support and roof shadow patterns. Preserve the calibrated dimensions and test the new structure against seating and pitch visibility. Retain original triple screens until the visual specification is agreed.
- **11.3 — Material and lighting fidelity:** obtain or generate suitable original/CC0 surface textures, use PBR maps and environmental lighting, and calibrate concrete, fabric, steel, glass, seats and field to the selected reference atmosphere.
- **11.4 — Character and spectator fidelity:** improve close human proportions, surface detail, fabric, animation diversity and crowd LOD. Existing rigged players and crowds remain illustrative.
- **11.5 — Release acceptance:** profile new geometry on actual lower-powered desktop and physical phone hardware, repeat visual/camera/keyboard/fallback tests, production build, license review (including all supplied recordings), bounded download size and production audio configuration.

  11.1 is a completed engineering increment, **not photorealistic release acceptance**. Representative images are still noticeably stylized, especially roof details, spectator faces and materials. Exact as-built architectural dimensions, current seat inventory, measured lighting, authorized detailed model, and audio redistribution rights are unavailable. No new device benchmark, full headless integration run or production build was performed during 11.1. Do not distribute the local supplied anthem files; production audio continues to require explicit authorization. No commit, merge, push, or deployment.

Proceed with 11.2 only after review of 11.1.

## 11.2 — Realistic roof engineering visualisation

Status: **implemented and locally verified, 31 December 2026**. The aim is a credible visual interpretation of the renovated stadium's cable-supported roof in the existing reusable WebGL component. It is not a structural design, stress/deflection calculation, fabrication drawing, safety assessment, or as-built architectural model.

### Design reference and modelling decisions

- [FC Barcelona / Espai Barça](https://espaibarca.fcbarcelona.com/en/spaces/future-spotify-camp-nou) publishes a planned cable tension structure of approximately 48,000 m².
- [IDOM, Advanced Basic Design of Futur Camp Nou's cable roof](https://www.idom.com/en/project/cable-roof-for-futur-camp-nou/) describes cantilevers up to 90 m, a lightweight front membrane, rear rigid cladding for photovoltaic generation, and integration with the new third stand.
- [Robert Bird Group / SJ Group](https://www.sjgroup.com/projects/spotify-camp-nou/) describes the planned cable-net roof and structural detailing across the bowl.
- [DAC Arquitectura, From Beams to the Bicycle Wheel](https://www.dacarquitectura.com/en/blog/from-beams-to-the-bicycle-wheel/) explains the continuous external compression ring and suspended internal ring linked by tensioned cables.
- [October 2026 report on the compression ring](https://www.barcablaugranes.com/barcelona-la-liga/134299/reaches-major-camp-nou-milestone-as-roof-frame-takes-shape) describes 123 outer box sections and 46 perimeter supports. This is secondary reporting, not a shop-drawing source. We retain the approximate support count and use the reported sectional count for visible splice indications.

The model retains the original visual envelope and existing roof coordinates. For the detailed cable topology, 92 radial bays (two per 46 supports), two modeled cable runs per bay, inner frame chords, 0.72 m maximum visual membrane scallop, and all dimensions of sockets, clamps, pins, rails and hanger rods are **project estimates**, not actual venue specifications. The modeled inner and outer ring profiles are not solved for preload or force equilibrium. The original three-screen configuration is retained even though IDOM's earlier concept describes a continuous video display. No third-party drawings, render images, logos, models or recordings have been incorporated as roof assets.

### Delivered geometry

| Element                        | Implementation                                                                                                                                                                                                                                                                                                                         |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Roof surface                   | 92 independent curved front membrane grids with eight transverse subdivisions per bay; 92 rear rigid cladding grids, separately textured external and underside skins, watertight matching angular boundaries, continuous UVs. The actual modeled top skin area is 48,629 m², within 1.31% of the club's published approximate target. |
| Compression ring               | Closed bevel-edged box sweep at the calibrated 832.16 m centreline. 123 model splice locations with thin top/side plates.                                                                                                                                                                                                              |
| Tension ring and service frame | Separate closed upper/lower inner chords, rear chord, open diagonal/radial webs and grated access walkway. This is an illustrative support frame, not a claim about the number of engineered load-bearing tension rings.                                                                                                               |
| Spokes                         | 184 upper/lower radial cable runs, 16 connected segments per run. Lower sag and upper arc converge at shared ring centreline coordinates.                                                                                                                                                                                              |
| Connections                    | 368 endpoint sockets, 368 pins, 736 local cable clamps and 368 linking rods, plus modeled ring fittings, equivalent bearing/foot plates and 46 roof columns. Column bases sit on the existing upper service rim, behind the final seating row.                                                                                         |
| Secondary structure            | Panel-matched transverse purlins, radial seam profiles, eave supports, railings and 368 open walkway slats. Rear solar modules align to the panel angular phase and stay clear of the compression ring.                                                                                                                                |
| Fixture interfaces             | The existing 24 four-head LED banks and three original screens remain in place; their supports terminate at the new chord coordinates rather than floating above the roof.                                                                                                                                                             |
| Asset contract                 | Permanent ring and cable geometry remains procedural regardless of imported canopy skin. The fixture and detailed canopy GLBs share the new panel geometry; native fallback uses the same silhouette. Structure inspection hides both imported and fallback skins, including during asset failure.                                     |

The 10,274 repeated structural members are grouped into instanced batches, rather than separate draw calls per member. Panel geometries are indexed; additional detail is concentrated at the roof and does not replace the seat map, crowd LOD, or existing audio engine.

### Final asset sizes

| Asset                                  |     Bytes | Triangles |
| -------------------------------------- | --------: | --------: |
| Detailed canopy                        | 1,085,748 |    34,814 |
| Detailed façade (unchanged from M11.1) |   648,708 |    13,056 |
| Total optional detailed shells         | 1,734,456 |    47,870 |
| Canopy QA fixture                      |   441,560 |    16,192 |
| Façade QA fixture (unchanged)          |   127,080 |     3,072 |

The canopy is larger than the 512,932-byte M11.1 version because it contains the additional curved, indexed panel surfaces and separate underside PBR material; every individual file remains below the repository's 1.5 MB public-file limit. Manifest hash / provenance and original PBR texture generation are included. The structural members are generated in the reusable component and are not duplicated in the GLB download.

### Review the roof

- [Roof underside, golden hour](http://localhost:3000/demo/stadium-seat-explorer?inspection=roof-underside&appearance=daylight&model=detail&environment=sunset) — angled upward from a fixed upper-tier seat to see the curved fabric, rear cladding, cable pairs and their connecting hardware.
- [Roof structure with skins hidden](http://localhost:3000/demo/stadium-seat-explorer?inspection=roof-structure&appearance=daylight&model=detail&environment=daylight) — full cable net and rings; both GLBs may load, with canopy skin intentionally not rendered.
- [Neutral geometry cutaway](http://localhost:3000/demo/stadium-seat-explorer?inspection=roof-structure&appearance=clay) — geometry-only comparison.
- [Daylight finished exterior](http://localhost:3000/demo/stadium-seat-explorer?inspection=exterior&appearance=daylight&model=detail&environment=daylight) — visible membrane bays, rigid cladding, solar panels, outer ring and open terraces.
- [Normal interactive matchday](http://localhost:3000/demo/stadium-seat-explorer)
- [Procedural skin, upper-tier roof view](http://localhost:3000/demo/stadium-seat-explorer?inspection=roof-underside&appearance=daylight) — no external model required.
- [Canopy loading failure, roof structure](http://localhost:3000/demo/stadium-seat-explorer?inspection=roof-structure&appearance=daylight&model=missing) — verify the permanent structure survives a missing imported shell.

All listed view types were reviewed in the running browser; the final imported, procedural and missing-model states were explicitly observed. Save view remains available for fixed inspections. The **roof-underside** review is intentionally roof-focused, not a full-pitch seated sightline.

### Engineering regression and measured performance

- All 89,664 original seat/eye coordinate fingerprints preserved, and all existing 4,320 modeled camera travel paths pass. All M11.1 exterior and hospitality geometry tests pass.
- Test 32,384 top/underside panel triangles and 23,552 closed compression/chord triangles for finite geometry, nondegenerate triangles, matching seams, consistently oriented normals and closed-ring winding. The 184 cable paths have connected endpoints at ring positions; all 10,274 repeated members are finite, bounded and nondegenerate. Pitch opening checked in a grid.
- 324 sample rays from seats towards pitch centre and two pitch corners do not intersect the new skin/ring meshes or the oriented conservative bounds of the repeated structural members. A conservative analytical check across all seat IDs reports minimum modeled vertical cable/skin separation of 5.91 m above seated eye. These are **visual geometry regression checks only**; no guarantee of unobstructed views for every seat or actual structural clearance/compliance is implied.
- GLB fixture/detailed asset validation, manifest hashes, same-origin URL handling, character, camera, crowd, lighting, audio and GPU-monitor regressions pass. Browser checks confirm both GLBs ready, 22 rigged players, 80,697 spectators at 90% crowd, next-seat navigation, no autoplay, cutaway with loaded and missing canopy, and visible procedural canopy. No browser errors observed.
- Final local Apple M4 GPU benchmark: 788×746 viewport, fixed upper Gol Sud seat (section 313, row 12, seat 13), night, 90% occupancy, 22 rigged players, both detailed shells, sound off. Collected 240 active interval and 240 GPU timer samples per profile; existing intentional 30 rendered FPS cap.

| Profile     | Render buffer | Submitted triangles | Draw calls | Rendered FPS | Frame p95 | GPU p95 | CPU submission p95 |
| ----------- | ------------- | ------------------: | ---------: | -----------: | --------: | ------: | -----------------: |
| Performance | 488×746       |           2,942,180 |        714 |         30.0 |    34.6ms |  12.9ms |              4.7ms |
| High        | 732×1119      |           5,660,060 |        714 |         30.0 |    34.3ms |  13.3ms |              4.6ms |

These are short local snapshots at the observed render sizes with the existing frame cap, not an uncapped FPS comparison, physical-phone/Windows/thermal certification, or exact apples-to-apples comparison to M10's different viewport. Benchmarks remain opt-in.

Reproduction (project root):

```sh
node scripts/generate-stadium-architecture-fixtures.mjs
node scripts/generate-stadium-detailed-assets.mjs
node scripts/test-stadium-architecture.mjs
pnpm --filter @workspace/ui exec eslint src/components/stadium-seat-explorer.tsx --max-warnings 0
pnpm --filter web exec eslint app/demo/stadium-seat-explorer/page.tsx components/docs/stadium-seat-explorer.tsx --max-warnings 0
pnpm --filter web exec tsc --noEmit
pnpm validate:registry
pnpm validate:docs
pnpm check:assets
git diff --check
```

The full headless integration script now contains M11.2 scenarios and updated counts. `node scripts/test-stadium-integration.mjs` was attempted, but Chrome aborted at launch in this execution environment (SIGABRT; EPERM on process cleanup), before running scenarios. The browser tests above were exercised directly instead. Run the expanded script from the local terminal for the full automated suite during release QA. No full production build was performed in this increment.

### Handoff and limitations

The user can review the local experience without acquiring a paid model. The next milestone is **11.3: material and lighting fidelity**, especially daylight membrane transmission appearance, realistic lighting bounce and steel/concrete/fabric surface quality. Despite much more detailed roof geometry, the renders are still stylized compared with reference photography or architectural visualizations. No exact fabric tension, measured cable sections, engineering analysis, approved CAD, optical material measurements, or actual current-state survey is available. Preserve the original three scoreboards until a specific visual/display decision is made. Full multi-device/browser release checks and private audio use/redistribution permissions remain separate work. Local user-provided M10 recordings remain untouched. No commit, push, merge, or deployment.

## 11.3 — Realistic material response and lighting

**Implemented and locally reviewed, 31 December 2026.** This pass improves the original architecture and its material response, not its dimensions or seat mapping. It is a real-time, reference-inspired visual calibration, not an assertion of photographic accuracy.

### References and visual assumptions

- [IDOM — Cable roof for the future Camp Nou](https://www.idom.com/en/project/cable-roof-for-futur-camp-nou/): the lightweight front membrane and rigid rear roof carrying photovoltaics inform the separation of material roles.
- [Birdair — Tensile architecture: energy use and lighting](https://www.birdair.com/technology/tensile-architecture/energy-use-lighting/): industry context for diffuse daylight transmission through PTFE-coated fiberglass fabrics (typical 10–21% transmission). The model uses **14% as a visual assumption**; neither that material specification nor the percentage is verified for this stadium.
- All pixels, meshes, and shaders in this pass are authored in the project. No downloaded photograph, model, HDRI, change to the supplied recordings, or additional runtime dependency.

### Material system

| Surface                 | Implemented response                                                                                                                                                                                                   |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fabric                  | Warm-neutral woven color, fine warp/weft normal variation, subtle seam relief and nonmetallic roughness. Sun-dependent backscatter and diffuse sky influence on the underside.                                         |
| Concrete                | Multiscale aggregate, pores and mottling; directionally neutral normals and high variable roughness. Material detail spans the tiers, steps, walls, fascia and structure.                                              |
| Steel                   | Directional brushed micro-detail, metallic reflectance and moderate roughness for rails, cables, frames and compression structure.                                                                                     |
| Rigid cladding / soffit | Separate corrugation and metallic/roughness profiles, limited reflected warm light beneath the roof, no membrane transmission.                                                                                         |
| Glazing                 | Dielectric glass between metallic frames, low pane roughness, environment reflections, warm per-bay/per-floor room-light variation at night. Opaque approximation; no ray-traced refraction or interior room geometry. |
| Turf                    | Directional blade normals, alternating mowing roughness, richer greens, deterministic patch variation, wear and unchanged pitch geometry/markings. No artificial full-pitch emission.                                  |
| Photovoltaics           | Blue-black cell grid and metallic/roughness texture, protected from the concept night-color overlay.                                                                                                                   |

The eight surface types share deterministic, tileable 128×128 PBR source data. Runtime textures use sRGB base/emissive channels and linear normal and packed metallic/roughness channels. The detailed GLB generator uses the same function and deduplicates identical embedded texture slots within each asset. Role metadata explicitly identifies the fabric, soffit and glazing so metal panels and solar modules are not treated as transmissive. The runtime's procedural path uses the same source maps.

### Lighting

- Daylight, golden hour and night retain the existing analytic HDR environment, direct sun position, exposure and four LED light banks, with tuned sky color, indirect-light balance, grass color and lamp halos. Day/night preset changes update shared uniforms rather than rebuilding materials each frame.
- An approximate projected superellipse shell mask admits a portion of sun energy to deck and pitch surfaces under the fabric. Open sky and rigid roof areas are excluded from this transmission term. It is disabled during cutaway inspection, roof hiding and night conditions. The fabric surface itself remains opaque and shades with a diffuse backscatter approximation, not alpha transparency.
- A separate night soffit bounce term and per-room glazing radiance preserve a lit stadium without treating the solar modules as luminous fabric.
- The model is deliberately not a ray-traced global illumination solver, surveyed fabric reflectance measurement, glazing refraction simulation, or calibrated LED lux model.

### Asset and geometry budget

| Asset           |     Bytes | Triangles |
| --------------- | --------: | --------: |
| Detailed canopy | 1,147,148 |    34,814 |
| Detailed façade |   658,256 |    13,056 |
| Combined detail | 1,805,404 |    47,870 |

Combined detail increased by 70,948 bytes (~4.1%) from M11.2. Each file remains below the 1.5 MB repository limit. All 89,664 seat/eye fingerprints, 10,274 roof members, 4,320 camera paths and existing architecture/player/crowd/audio regressions pass unchanged. The original fixtures are unchanged from M11.2.

### Review links

- [Daylight matchday](http://localhost:3000/demo/stadium-seat-explorer?inspection=upper-goal&appearance=daylight&model=detail&environment=daylight&crowd=90&match=1)
- [Sunset fabric and solid soffit](http://localhost:3000/demo/stadium-seat-explorer?inspection=roof-underside&appearance=daylight&model=detail&environment=sunset)
- [Daylight exterior](http://localhost:3000/demo/stadium-seat-explorer?inspection=exterior&appearance=daylight&model=detail&environment=daylight)
- [Night matchday](http://localhost:3000/demo/stadium-seat-explorer?inspection=upper-goal&appearance=daylight&model=detail&environment=night&crowd=90&match=1)
- [Procedural fallback](http://localhost:3000/demo/stadium-seat-explorer?inspection=roof-underside&appearance=daylight&environment=sunset)
- [Cutaway (transmission disabled)](http://localhost:3000/demo/stadium-seat-explorer?inspection=roof-structure&appearance=daylight&model=detail&environment=daylight)

Reviewed all six view types in the live browser, including the final daylight and night material revision. Both GLBs ready in detail mode; procedural sunset and hidden-skin cutaway checked. No browser WebGL console errors observed. Night matchday remains at 80,697 spectators and 22 rigged players with audio off by default.

### Local verification and performance

At the same seat and viewport as the M11.2 test, sound off, night, 90% crowd, 22 rigged players and both detailed shells, Apple M4 / ANGLE Metal, 240 frame and 240 GPU timer samples:

| Profile     | Render buffer | Triangles | Draw calls | FPS (capped) | Frame p95 | GPU p95 | CPU p95 |
| ----------- | ------------- | --------: | ---------: | -----------: | --------: | ------: | ------: |
| Performance | 488×746       | 2,942,180 |        714 |         30.0 |   33.9 ms | 20.4 ms |  4.1 ms |
| High        | 732×1119      | 5,660,060 |        714 |         30.0 |   33.7 ms | 12.9 ms |  2.9 ms |

These short runs confirm the existing 30 FPS target locally, not uncapped performance. Performance GPU p95 rose from 12.9 ms to 20.4 ms in this sample, while High remained near the previous 13.3 ms; the counterintuitive differences warrant repeated warm runs and thermal/device QA before making a performance claim. Both profiles keep the previous geometry/draw-call counts.

- Pure tests additionally validate deterministic surface buffers, opaque alpha, normal length/encoding, glass versus nonmetallic material factors, role metadata, embedded normal maps, asset hashes and bounded illuminated-mask behavior.
- Targeted ESLint, web TypeScript, registry/docs validation, public-file budget, registry source parity and diff cleanliness passed.
- Full headless browser script expanded with material revision, transmission and cutaway checks. Direct browser checks instead of full automated suite; previous environment blocked headless Chrome launch. No production build or physical mobile, Windows, long-duration or cross-browser certification this pass.

### Next recommended work

11.4: photorealistic human/crowd and player material assets, kit cloth, facial/hair detail and lighting LOD; retain all IDs and rig/motion contracts. Real venue optical material measurements, licensed photogrammetry/architecture, exact realistic humans, full release QA and user permission for redistribution of recordings remain outstanding. This pass does not publish or alter audio.

## 11.4 — Human asset fidelity, kit and crowd LOD

**Implemented and reviewed locally, 31 December 2026.** This is an original authored real-time character upgrade, not a photogrammetry scan or recreation of identifiable players. References to "realistic" below mean a more anatomically detailed and materially coherent visual representation; the close portraits remain visibly stylized.

### Player implementation

- A reusable metre-scale continuous head surface sculpts the jaw, cheeks, nose bridge and tip, eye sockets, and chin. Thin colored face patches conform to its actual surface (eyes, pupils, brows, mouth and nostrils); these replace the earlier floating facial spheres. The scalp-conforming hair generator provides six silhouetted styles, including taper, cropped curls, side sweep, long hair, tied back, and buzz. Per-player head proportions and complexion are varied deterministically.
- The regenerated GLB adds fitted mesh folds, rounded shoulder/neck/elbow/knee junctions with blended rig weights, shaped hands with an opposed thumb and relaxed fingers, laces, a rounded outsole and studs. All 15 rig joints, bind positions, role names, IK-driven match trajectories and player-number contract are preserved.
- Five additional shared PBR tile types (skin, kit fabric, hair, leather and knit) provide subtle normal and roughness variation. Jerseys are original generic prints, with no club crest, sponsorship or copied proprietary kit pattern. The skin-specific diffuse term is an illustrative soft light response, not a measured epidermal scattering solution.
- Player LOD: original v2 GLB instances within 44 m (High) or 30 m (Performance) use the loaded full mesh; beyond the threshold they use compact instanced torso, head, shorts, arms, socks and boots with the same match/IK pose. A 5 m exit hysteresis avoids switching repeatedly around a boundary. Shadows and player count remain intact; visible detailed/compact counts are separately exposed. Only the original v2 asset opts into this LOD; third-party compatible rigs retain their authored appearance.
- Missing/invalid GLB continues to use the existing original procedural character renderer. All 22 players remain visible.

| Player asset       |   Bytes | Triangles | Bind joints |
| ------------------ | ------: | --------: | ----------: |
| M9 original rig    | 410,660 |     8,012 |          15 |
| M11.4 sculpted rig | 695,908 |    13,536 |          15 |

The 695,908-byte original asset is 285,248 bytes larger (~69.5%) but remains under the 1.5 MB public-file budget and the 18,000-triangle player decode cap. One asset and six shared hair geometries are reused rather than downloading separate models per player. The manifest includes SHA-256, source and visual revision.

### Spectator implementation

- Exact occupancy ranks and reserved seat remain unchanged. Deterministic body proportions, head pose, six shared hair batches, six garment variation categories, generic red/blue striped shirts, solid clothing, fabric stitches and occasional draped knitted scarves reduce visual repetition without per-person materials.
- **Hero:** first 64 (High) or 24 (Performance) closest occupied seats use higher-resolution facial/nose/eye geometry. Medium detail stays within the existing 900/220 near budgets. Adjacent crowd chunks use an inexpensive rounded head proxy, while distant chunks retain compact instancing; all changes preserve their physical seat coordinate.
- Seat-local fixed-length supporter arm poses retain the existing four gesture types and 96/36 animation caps. Subtle phase variation, wrist/sleeve overlap, head yaw, posture and asynchronous GPU crowd sway improve individuality without adding 90,000 CPU animation updates. Reduced-motion mode continues to disable animated crowd movement.
- PBR fabric/hair/skin maps and baked anatomical geometry improve closeups, but the procedurally generated human models still do not equal photorealistic scanned humans.

### Live review

- [Player full body](http://localhost:3000/demo/stadium-seat-explorer?inspection=player-detail&appearance=daylight&model=detail&character=rig&environment=daylight)
- [New player portrait](http://localhost:3000/demo/stadium-seat-explorer?inspection=player-portrait&appearance=daylight&model=detail&character=rig&environment=daylight)
- [Crowd from seated viewpoint](http://localhost:3000/demo/stadium-seat-explorer?inspection=crowd-detail&appearance=daylight&model=detail&environment=daylight&crowd=90)
- [New front-facing crowd portrait](http://localhost:3000/demo/stadium-seat-explorer?inspection=crowd-portrait&appearance=daylight&model=detail&environment=daylight&crowd=90)
- [Normal matchday](http://localhost:3000/demo/stadium-seat-explorer)
- [Invalid rig fallback](http://localhost:3000/demo/stadium-seat-explorer?inspection=player-detail&appearance=daylight&character=invalid)

Locally reviewed both new portrait cameras, close crowd, full-body valid and invalid player assets and both matchday quality profiles. The crowd portrait showed 806 near spectators, 64 hero heads, all six hairstyles, six rounded-head chunks and 80,697 spectators. The player portrait loaded all 22 rigs with 19 near and three compact models at the observed fixed camera. At the upper-tier benchmark seat all 22 players were represented by compact LOD while their full shared rig asset was ready. No new browser shader/runtime errors remained after the initial development syntax error was fixed. Final live reduced-motion check showed no animated supporters or crowd shader motion, audio off, 22 compact players and 24 hero heads at Performance; toggling crowd 90% → 0% → 90% restored 80,697 spectators and all six hair styles without losing player state.

### Local performance and regression

Apple M4 / ANGLE Metal, same upper-tier seat/render dimensions/night/90% occupancy as M11.3, both detail shells, 22 players, 240 frame and 240 GPU timer samples:

| Profile     | Render buffer | Triangles | Draw calls | FPS (capped) | Frame p95 | GPU p95 | CPU p95 |
| ----------- | ------------- | --------: | ---------: | -----------: | --------: | ------: | ------: |
| Performance | 488×746       | 3,059,594 |        579 |         30.0 |   35.2 ms | 12.7 ms |  4.9 ms |
| High        | 732×1119      | 6,396,466 |        579 |         30.0 |   34.8 ms | 13.9 ms |  4.9 ms |

Both retain the existing cap. Draw calls decreased 714 → 579 (~18.9%). Triangles increased 4.0% and 13.0% respectively because near people carry additional detail. Performance GPU p95 improved from M11.3's 20.4 ms observation, High increased from 12.9 ms to 13.9 ms; this is a short local comparison, not thermal or multi-device certification. The final shoulder UV adjustment does not change triangle counts or the upper-tier compact representation.

Pure regressions cover the 13 shared PBR map types, finite human mesh bounds/normals, six hairstyle/garment categories across all 89,664 stable seat identities, player LOD hysteresis, original rig manifest and role/bind contract, 16,384 supporter arm poses, 10,560 player arm poses and 5,280 rig poses. All prior architecture, lighting, audio, 89,664 seat and eye fingerprints and 4,320 camera path regressions remain preserved. The expanded browser harness includes the two new portrait inspections and detailed/compact sum check; direct browser checks were performed instead of rerunning the previously blocked headless launcher.

**Remaining for production-grade photorealism:** licensed high-fidelity artist-made or scanned humans, retargeted motion capture, calibrated material/lighting/eye shading, artist clothing topology, and full physical mobile/Windows/cross-browser/thermal checks. User-supplied recordings unchanged, and no new recording or asset rights implied. No commit, merge, push, or deployment. Recommended next: **11.5 integrated realism and production QA** — validate the new models across viewpoints/lighting, physical devices and release budgets before deciding whether licensed replacement human assets are needed.

## 11.5 — Integrated realism and production-readiness gate

**Scope:** integrate and harden the original 11.1–11.4 assets in the actual seated experience; do not claim a surveyed stadium or photogrammetric humans.

- Crowd excitement now follows the continuously varying, simulated ball location and flight. It subtly scales bounded supporter swaying and arm lift, and resets to zero with match activity off or reduced/fixed motion. It does not synthesize a goal or trigger the anthem. The shared turf normal intensity is decreased to reduce the overly coarse close-range surface. All previously calibrated seat/eye coordinates, architecture, player trajectories, independent lighting presets and the explicit opt-in audio controls are preserved.
- Embedded BIN chunk lengths and buffer-view ranges are checked against the actual GLB bytes, not only the JSON declarations. PNG, JPEG and WebP headers are checked before image decoding, with per-image/aggregate pixel limits matching the existing post-decode caps (architecture: 4096 px / 24 Mi pixels; player: 2048 px / 8 Mi pixels). Unknown or malformed image headers and animated extended WebP are rejected; validation is defense in depth, not a general-purpose untrusted-file security guarantee.
- Each renderer retains at most 6 MiB of validated GLB bytes in an LRU; no decoded GPU model is cached. Invalid model/rig releases its entry; disposal clears the cache. Retrying/re-enabling a successful asset reuses its validated bytes, while failed assets stay retryable. On the settled reduced/static frame, rig LOD is recomputed using the final camera, not the preceding travel frame. Automatic performance adjustment excludes active asset loading and camera travel and gets a warm-up window after an asset or lighting change.
- Opt-in benchmark now reports rolling p50/p95 and GPU timer when available, plus total session intervals, elapsed sampling time, percentage of intervals >50 ms, max interval, first rendered frame, and baseline/peak geometry/texture/program counts. Scenario transitions/pause reset the session; counts are not GPU memory bytes, and first frame is renderer-local elapsed time, not browser LCP. The JSON report schema is version 2.
- The release script verifies exact SHA-256 and byte counts of all five original GLBs, no unexpected files in the public stadium-assets directory, 1.5 MB cap per asset, 3 MB default scene cap, exact installable registry parity, and private audio untracked/ignored. Default scene: **2,501,312 bytes** for two detailed shells and character (2.39 MiB), before the library JS and other resources. QA fixtures are not part of the default payload.

### Reproducible release checks

```bash
pnpm test:stadium
pnpm check:stadium-release
pnpm --filter @workspace/ui exec eslint src/components/stadium-seat-explorer.tsx --max-warnings 0
pnpm --filter web exec eslint app/demo/stadium-seat-explorer/stadium-benchmark.tsx
pnpm --filter web exec tsc --noEmit
pnpm validate:docs
pnpm validate:registry
pnpm check:assets
node scripts/test-stadium-integration.mjs
NEXT_TELEMETRY_DISABLED=1 pnpm --filter web exec next build --webpack
```

### Manual review and device acceptance

- [Default matchday](http://localhost:3000/demo/stadium-seat-explorer): night, crowd, detailed shell and players; choose daylight and golden hour, toggle player activity and crowd density, and move to neighboring seats. Confirm sound is initially off.
- [Reduced-motion review](http://localhost:3000/demo/stadium-seat-explorer?model=detail&character=rig&stage=view&seat=3-12-12-13&crowd=90&match=1&motion=reduce&quality=performance): confirm no animated supporters or shader motion, no engagement pulse, 22 representations.
- [Missing canopy fallback](http://localhost:3000/demo/stadium-seat-explorer?model=missing&character=rig): confirm fallback shell and intact seating, independent ready façade.
- [Performance benchmark](http://localhost:3000/demo/stadium-seat-explorer?benchmark=1&quality=performance&model=detail&character=rig&environment=night&crowd=90&match=1&stage=view&seat=3-12-12-13): remain seated with the camera still and page visible, wait 60s after warm-up, then export JSON. Repeat with `quality=high` and the same scene/view/resolution.
- On real iPhone/Safari, Android/Chrome and a Windows integrated-GPU device, repeat cold loading, both performance settings, seat navigation, touch drag/pinch, inventory, context loss/retry and reduced motion. Record browser/device, resolution, session duration, frame p95, slow intervals, resource-count drift, and perceptual responsiveness. Run a longer 10–15-minute session to check thermal/battery behavior. Target stable 30 FPS capped cadence (approx. 33.3 ms), no sustained >50 ms intervals or unexplained increasing resource counts; record deviations rather than treating this desktop observation as universal certification.

### External release gates

- Detailed artistic/photogrammetric assets and measured optical calibration are still unavailable; current stadium and human assets are original, illustrative approximations. No redistribution rights for the supplied crowd/anthem recordings are assumed; they remain in private gitignored development storage and the production local-audio route is designed to return not found. A public release with those recordings needs explicit rights to the recording and underlying music as applicable. No ticket backend or live attendance data is implied.
- Physical-device and cross-browser QA, authorized audio release, and final visual approval remain manual acceptance gates, not claimed by the automated suite.

### Verified results (31 December 2026)

- Live matchday (638 × 746 CSS viewport): both detailed shells and player asset ready, 80,697 spectators / 22 players. Night → daylight → golden hour changed lighting without changing occupancy or player count. Match off → on produced one cache hit and no additional miss, retained 2,501,312 cached bytes, and preserved the exact camera coordinates. No browser error/warning recorded during the benchmark.
- A sustained stationary Performance sample on Apple M4 / ANGLE Metal, 638 × 418 render buffer (night, 90% occupancy, upper tier, user-adjusted yaw 0.435, pitch 0.285, zoom 0.800): **105.0 s, 3,151 total intervals**, rolling 240 frame/GPU samples, 30.0 FPS (capped), 35.5 ms interval p95, 5.5 ms CPU submission p95, 15.1 ms GPU p95, longest interval 44.8 ms, 0.0% over 50 ms; 3,611,790 triangles / 649 draw calls at the reported view. Baseline → peak geometry 402 → 402, textures 83 → 83, programs 38 → 38. Renderer first frame 667.1 ms in that run. Camera was moved before this stationary sample; warm-up/session reset correctly. Build work ran concurrently during part of the session; this is a real local browser observation, not a controlled comparative benchmark or physical-device thermal certification.
- All pure tests (including 6,000 engagement samples, excited fixed-length arm poses, binary/image preflight, LRU, 60-second synthetic monitor lifecycle, original seat/camera and animation contracts), web TypeScript, targeted UI/web ESLint, docs (140 pages), registry (164 entries), public-file budget, release script and diff check passed. Full production webpack build compiled successfully, generated 713 static pages, and exited zero.
- Production server on temporary port 3001: demo and player GLB HTTP 200; local crowd and anthem routes HTTP 404. Actual browser production smoke at 1280 × 720 loaded all three assets, 22 compact players and 80,697 spectators; reduced motion disabled gestures, shader motion and engagement, sound remained off, no horizontal overflow or console errors. Next seat changed seat 13 → 14 and exact eye position while keeping all 22 players. Missing canopy loaded its procedural fallback with visible skin, ready façade and ready rig; cache retained only the 822,988 bytes of successfully loaded assets.
- Expanded headless browser regression harness was attempted, but sandboxed local Chrome aborted during launch before running assertions (SIGABRT/EPERM). The above direct browser observations substitute for specific integration checks; the entire headless suite and cross-browser/physical-device matrix are still not certified.

**Disposition:** milestone 11.5 engineering/desktop validation complete within the original illustrative scope; external release gates remain open. No commit, merge, push or deployment.
