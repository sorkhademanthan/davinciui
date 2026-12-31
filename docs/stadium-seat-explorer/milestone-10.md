# Milestone 10 — Atmosphere, lighting and spatial recording (started)

## Implemented

- Imported PBR canopy and facade emissive materials respond to daylight, sunset and night presets using their authored intensity. This preserves the existing stadium light scene, seat camera and model fallback, rather than leaving static GLB shells with mismatched glow. Lighting is visually motivated, not photometrically calibrated against a measured stadium.
- Optional `audioSpatial` (default false in the reusable component, enabled in the demo) enhances an authorized, user-provided same-origin recording. The Sound menu exposes Stadium acoustics, repeat and volume; playback remains explicit and disabled when no recording is supplied. Local file uploads remain in the browser.
- Lightweight stereo mix approximates the listener's orientation and distance from a fixed supporter reference, with bounded pan, level and short stereo room reflection. This is not a measured Camp Nou impulse response, multichannel reconstruction, separate crowd/drum stems or physically accurate acoustic simulation. With acoustics off the mix is flat. The Web Audio graph is created only on Play and nodes are released on teardown; immediate stop mutes the graph.
- No anthem, crowd recording, music or drum track was sourced, synthesized or bundled. The reverb is a generated DSP filter applied only to an existing recording. The supplied recording can be plugged in using the existing audio file picker or optional same-origin `audioSrc`. The recording must be cleared for the intended use and redistribution.

## Verification

- Browser: no recording supplied, Play sound disabled; Stadium acoustics toggles independently while sound remains off. Live night seat view reported lighting preset night and finite pan/wet values; switching to daylight kept both imported assets and all 22 players ready. Rig and crowd animation continued normally; reduced motion disabled continuous crowd animation.
- Mocked regression: no real audio was played or fetched; verified no graph or media play before explicit start, camera pan inversion, bounded wet/gain, flat mix, mute and teardown.
- Review: [Night matchday](http://localhost:3000/demo/stadium-seat-explorer), [Daylight rig detail](http://localhost:3000/demo/stadium-seat-explorer?character=rig&inspection=player-detail&environment=daylight&crowd=0), [Acoustics disabled](http://localhost:3000/demo/stadium-seat-explorer?acoustics=off).

- TypeScript, targeted ESLint, documentation/registry validators, asset budget, exact installable-source parity and full Next.js production webpack build (713 static pages) passed. Expanded headless integration scenarios were added but not independently executed.

## Remaining

1. User to provide the authorized recording; check loop seams, levels, clipping, browser playback and interruption on physical devices. If cleared separate crowd/drum stems become available, mix them independently. No actual recording or subjective audio listening test was possible here.
2. Match an approved venue model and real reference lighting with accurate material albedo/roughness, sky/HDR environment, lamp positions, exposure, pitch and roof shadows. No measured illuminance or HDR capture supplied.
3. Benchmark high/low quality on physical desktop/mobile GPUs; consider baked lighting, further crowd and far-player LOD, texture compression and mesh optimization. The browser telemetry is useful for regression, not a physical-device performance certification.
4. Validate authorized source/provenance and production redistribution rights for all assets, perform accessibility/browser checks and capture final review media before release.

No deployment or merge.


## Lighting and physical-hardware continuation — 25 December 2026

### Visual calibration

- Replaced the LDR gradient sky with original 512×256 linear half-float HDR environment radiance. Sun direction is aligned to each preset's directional light; sunset warmth varies by azimuth, subtle directional cloud structure adds depth, and night uses a subdued twilight horizon. ACES exposure, direct-to-ambient ratio, LED beam/penumbra, shadow contrast and roof/facade response are individually tuned.
- Night LED intensity is reduced and retuned for a naturally deeper grass albedo and weaker artificial grass emission. Pitch mowing contrast and grain are refined; roof underside has a diffuse, localized warm bounce approximation that follows the inner rim and lamp banks. Lamp halos are smaller. Daylight and golden hour retain directional architectural shadows; night no longer allocates or samples an unnecessary solar shadow map. Performance uses a 1,024px daytime map compared with high's 2,048px.
- Live daylight, golden-hour and floodlit night reviewed. This is a reference-inspired **visual** calibration, not photometric reconstruction. No on-site lux readings, measured IES distributions, color-calibrated photographs, scanned player assets or HDR capture of the actual venue were supplied.

### Rendering cost

- Crowd split into 72 cullable batches (two adjacent stadium sections per tier), each with occupancy ranks sorted out of the original deterministic global shuffle. Every density occupies the same IDs as before, including camera exclusion and near-LOD replacements. High keeps existing 6-sided torso; Performance uses a 4-sided torso. Distant Performance seats use an 8-triangle shell instead of 24, with front/back ray picking retained. Seat IDs, camera geometry and high nearby detail are unchanged.
- Avoid duplicate skeletal pose calculations per player per animation step. Both explicit quality profiles now target **30 rendered FPS maximum** while the camera is still (previously high 24 and Performance 20); motion reduction/offscreen behavior remains unchanged.
- Optional `performanceDiagnostics` (off by default) collects local rolling up to 240 active draw intervals after 2.5 seconds of warm-up, p50/p95 frame intervals, CPU submission p95, nonblocking disjoint GPU timer samples where supported and GPU identity when exposed. The benchmark resets on scene/profile changes, movement, hidden tab or offscreen pause. No renderer identity is requested in normal mode. The demo's separate benchmark panel displays live metrics and exports JSON locally.

### Measured physical Apple M4 desktop hardware

Browser reported **ANGLE Metal Renderer: Apple M4**. All scenarios use the same upper Gol Sud seat, night preset except the explicit daylight row, 90% crowd (80,697 spectators), 22 skinned players, both detailed imported GLBs, no audio. In-app viewport was 710×746, device DPR 2. Compact uses a 390px container on this same Mac, **not a physical smartphone**. Metrics are short rolling snapshots, not thermal endurance.

| Scenario | Render buffer | Submitted triangles | Draw calls | Rendered FPS (30 cap) | Frame interval p95 | GPU render p95 | CPU submission p95 | Interval samples |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Performance baseline | 710×418 | 5,549,732 | 660 | old 20 FPS cap | not sampled | not sampled | not sampled | — |
| Performance final | 710×418 | 3,383,268 | 784 | 30.0 | 35.1ms | 15.4ms | 5.3ms | 240 |
| High final | 1,065×627 | 6,538,804 | 784 | 30.0 | 37.2ms | 16.5ms | 6.7ms | 240 |
| Compact Auto final | 390×373 | 3,144,228 | 751 | 30.0 | 34.6ms | 13.3ms | 5.3ms | 240 |
| Performance daylight | 710×418 | 3,379,428 | 772 | 30.0 | 35.2ms | 16.5ms | 3.4ms | 240 |

Performance mode submits **39.0% fewer triangles** than the baseline. Culling adds draw calls (660 → 784); pairing sections reduced the intermediate count of 900. The prior baseline had 55.8ms rolling draw interval and 7.5ms rolling CPU submission, not p95; FPS caps changed, so these are not an uncapped apples-to-apples FPS speedup. Compact: no horizontal overflow, Auto reason compact, 220 near spectators; high uses 900. Real GPU timer query support confirmed. No GPU memory or battery estimate is inferred from counts.

### Review and physical-device QA

- [Interactive matchday](http://localhost:3000/demo/stadium-seat-explorer)
- [Golden hour](http://localhost:3000/demo/stadium-seat-explorer?model=detail&inspection=upper-goal&environment=sunset&crowd=90&match=1)
- [Daylight lower goal](http://localhost:3000/demo/stadium-seat-explorer?model=detail&inspection=lower-goal&environment=daylight&crowd=90&match=1&quality=performance)
- [Performance benchmark](http://localhost:3000/demo/stadium-seat-explorer?model=detail&seat=3-12-12-13&stage=view&crowd=90&match=1&quality=performance&character=rig&benchmark=1)
- [High benchmark](http://localhost:3000/demo/stadium-seat-explorer?model=detail&seat=3-12-12-13&stage=view&crowd=90&match=1&quality=high&character=rig&benchmark=1)
- [Compact container benchmark (desktop GPU)](http://localhost:3000/demo/stadium-seat-explorer?model=detail&seat=3-12-12-13&stage=view&crowd=90&match=1&quality=auto&character=rig&benchmark=1&benchmarkViewport=compact)

On each actual device open the benchmark route on a reachable test deployment (or local server reachable on the same network), keep the seated scene visible and still for 15–30 seconds, export JSON, repeat with both qualities and day/night. Test mobile Safari/iOS, Android Chrome, integrated-GPU Windows and a high-DPI desktop. Check touch interaction and frame cadence while moving camera/changing seats, reduce motion, hidden-tab pause, resize, WebGL context loss, 5–10 minute sustained activity, heat/battery, and static fallback. Target roughly 30 rendered FPS and p95 frame interval under 42ms at rest in Performance, with no crashes. Actual mobile/Windows hardware, thermal and full cross-browser acceptance remain untested.

Verified live 90% → 50% → zero crowd occupancy, zero occupied batches when empty, night → daylight shadow size 1,024 and all 22 players retained. Pure tests exercise all 89,664 shuffled ranks at every occupancy level, compact seat ray picking from both sides, HDR radiance and half-float textures, percentile and mocked GPU query lifecycle. Expanded headless harness has new regression cases; targeted scenarios were exercised directly in the live browser. Audio untouched and silent.

Final verification: web TypeScript, targeted UI/web ESLint, pure regression tests, docs/registry validators (164 items / 140 documented slugs), public asset budget (1.5 MB), exact registry-source parity, and full Next.js webpack production build (713 static pages) passed. Default night demo restored with sound off. No commit, merge, push or deployment.

## Supplied-recording soundscape — 30 December 2026

Four recordings supplied by the project owner are in the ignored `tmp/audio/` directory. `python3 scripts/prepare-stadium-audio.py` reproduces the derived files in `tmp/audio/optimized/` using FFmpeg and FFprobe; originals are unchanged. No recording is fetched from a third party or shipped in the registry/public assets.

| Layer | Source | Original bytes | Optimized bytes | Duration |
|---|---|---:|---:|---:|
| Crowd | itmightgetloud / Philipp Feit, Sound of Sankt Pauli, Freesound 829453 | 18,164,920 | 460,635 | 57.50s |
| Drums | Felix Blume, soccer fans in a small stadium in Chile, Freesound 500250 | 63,855,748 | 348,621 | 43.50s |
| Goal | jordiroquer, Barça goal 04 2006, Freesound 148153 | 595,208 | 184,573 | 23.00s |
| Anthem | User-provided Cant del Barça crowd recording (Camp Nou, 2022) | 729,693 | 462,674 | 46.18s |
| Total | | 83,345,569 | 1,456,503 | |

98.25% byte reduction, stereo MP3 at 64kbps (anthem 80kbps). Crowd and drums are trimmed and wrap-crossfaded over 1.5 seconds; goal fades out over 1.5 seconds, anthem keeps its full supplied duration. Normalization targets -22 LUFS for beds, -18 for goal and -19 for anthem, with -2 dB true-peak target prior to encoding. Sources: [crowd](https://freesound.org/people/itmightgetloud/sounds/829453/), [drums](https://freesound.org/people/felix.blume/sounds/500250/), [goal (CC BY 4.0 attribution)](https://freesound.org/people/jordiroquer/sounds/148153/) ([license](https://creativecommons.org/licenses/by/4.0/)). Crowd/drums are illustrative recordings from other venues. No redistribution clearance is assumed for incidental songs or the anthem; preserve attribution and obtain the relevant rights before public inclusion.

Development-only endpoint resolves the four exact track names with a loopback-host check, a per-file size cap, range responses and no-store caching. For private preview bind the dev server to localhost: `WATCHPACK_POLLING=true pnpm --filter web dev --hostname 127.0.0.1`. In production the endpoint returns 404 and the default demo has no bundled recordings. The component accepts an optional same-origin `audioSoundscape` prop for licensed assets and retains `audioSrc` and local-file upload. Explicit Play starts crowd/drums and a one-shot anthem. Cues duck beds; goal ducks anthem; occupancy affects level; sound pauses when hidden. Replay anthem/goal manually, or change `goalEventId` from actual host goal events. The existing illustrative passing animation does not emit a scored-goal event.

Verification: all architecture and mocked audio tests passed (including no autoplay, headroom, repeat, cue ducking, occupancy, same-origin validation, teardown); targeted ESLint, docs/registry validation, public asset budget and exact installable-source parity passed. Local HTTP: 200, valid range 206 and unknown track 404. Live browser: default Sound off with all four recordings available, deliberate Play reached Matchday sound on, Replay anthem enabled, goal reaction reached Replay goal, drums toggled, Pause restored sound off. Subjective listening/mix approval and true mobile-browser playback remain pending. No production build, commit, push or deployment in this pass.
