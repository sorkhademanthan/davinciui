# Milestone 9 — Character and supporter realism (engineering closeout)

**Status:** first engineering pass: near spectator articulation, bounded crowd motion, clothing/hair/face geometry, and fixed-length footballer arm animation. Characters are still original stylized procedural models, not scans, licensed characters, or motion-captured footballers.

## Implementation

- Near crowd: anatomically profiled torso and head, separate shoes and seated shins, faces, scarves, varied hairstyle height/width and roughness, woven cloth bump detail, skin materials and original colour variations. Shared instanced pools for garment sleeves, upper/lower skin arms and hands (the visible far occupant is hidden, not duplicated).
- Four stable seat-ID-derived gestures: rest, clap, cheer and wave. Upper arm 0.22 m and forearm 0.205 m in local character space, animated together with subtle body sway. Only occupied seats outside the 2.5m near-eye radius can perform larger gestures; selected eye/seat remains unoccupied. Gesture cap 96 in high quality and 36 in performance; nearest detailed spectators capped at 900 and 220 respectively to offset higher geometry cost. Distant spectators remained static and cheaply instanced in the first pass, and supporters do not migrate between seats.
- The crowd animates while viewing a seat even if match activity is switched off; reduced motion and fixed inspection cameras stop continuous animation. Flags keep their existing seat attachment. Current crowd telemetry separates gesture candidates from actually animated supporters.
- Players: added fixed 0.25 m upper-arm and 0.235 m forearm two-bone solve, reachable wrist targets, stable elbow pole and aligned hand direction; retains original fixed-length leg solver, match choreography, ball, player placement and team colours. No likenesses or official kit assets.
- Existing seat, camera, ticket inventory and optional recording player are unchanged.

## Review

- [Matchday](http://localhost:3000/demo/stadium-seat-explorer)
- [Close spectator detail](http://localhost:3000/demo/stadium-seat-explorer?model=detail&inspection=crowd-detail&environment=daylight&crowd=90&quality=high)
- [Crowd moving with match off](http://localhost:3000/demo/stadium-seat-explorer?model=detail&seat=3-12-12-13&stage=view&crowd=90&match=0&quality=performance)
- [Reduced motion](http://localhost:3000/demo/stadium-seat-explorer?model=detail&seat=3-12-12-13&stage=view&crowd=90&match=0&quality=performance&motion=reduce)
- [Player detail](http://localhost:3000/demo/stadium-seat-explorer?model=detail&inspection=player-detail&environment=daylight&crowd=0)

Live browser checks: 80,697 spectators at 90% occupancy, 900 near detailed spectators and 96 gesture candidates in high quality; performance 220/36. With match off, crowd time advanced from 0.28s to 8.56s while player count stayed zero; reduced-motion preview showed no continuous crowd time. Player-detail reported all 22 characters and fixed-length limbs. Final 710×746 static crowd detail reported 802 detailed spectators (96 gesture candidates, 0 continuous animation), 5.30M submitted triangles. Final match-off performance run reported 220 detailed fans and 36 actively animated gestures; reduced-motion run 0 animated gestures (36 candidates) and no crowd time. Static crowd detail and day/night exterior reviewed visually. In-app browser results are not physical GPU benchmarks.

Pure regression tests cover all 89,664 IDs, 4,320 camera paths, 14,872 player leg poses, 16,384 supporter arm poses, 10,560 footballer arm poses, detailed GLB manifests and texture/decompression budgets, and recording silence/teardown. Browser regression scenarios added to the existing focused test harness; the expanded headless harness was not independently executed this pass. TypeScript, targeted ESLint, docs and registry validators, asset-size checks, source-registry equality and pure tests passed.

## Remaining production work

1. Obtain or author higher-fidelity adult character models (body, face, hair, fabric and footwear) with redistribution rights. Use one shared standardized rig and motion clips for idle, jog, sprint, pass, receive, clap, wave, stand and sit. Avoid recognizable athlete likenesses or official kits unless approved.
2. Integrate skinned GLB character assets separately from static architectural shells. Enforce skeleton/animation and material budgets, retarget clips, retain existing player path/ball and seat-root anchors; verify world units, limb lengths, seating/ground contact and all eye clearances.
3. Add multi-tier crowd LOD and animation sharing (e.g. texture-baked animation/impostors for medium and far tiers) rather than instantiating tens of thousands of independently animated skeletons. Make a physical-device texture/GPU memory and frame-time test matrix.
4. Refine clothing realism and gait with authorized assets. This first pass improves motion and silhouette but does not achieve photorealistic characters.

No audio was fetched, generated or played; no commit, merge, push or deployment.

Final engineering verification: full Next.js production webpack build passed, generating 713 static pages.

## Continuation — rigged player pipeline and distant crowd

**Engineering closeout:** a replaceable original skinned GLB is now integrated, rather than only procedural limb meshes. Photorealistic asset acquisition and production device acceptance remain open.

- `player-rig.glb` (410,660 bytes, 8,012 triangles, 15 joints) is generated reproducibly by `node scripts/generate-stadium-player-rig.mjs`. `player-manifest.json` records provenance, joint names and SHA-256. This is an original stylized character, not a scan, licensed asset or identifiable footballer.
- `playerAsset` accepts a same-origin, embedded GLB using the published **davinci-football-v1** rig; `onPlayerAssetStatusChange` reports procedural/loading/ready/fallback. World units are metres with +Y up, +Z forward. Flat, identity-parent bones are named in the manifest; rest positions are defined by `footballRigBindPose` in the standalone component. Seven material roles: Skin, Jersey, Shorts, Socks, Boots, Hair, Face. No independent animation tracks are used; existing match motion drives the 15 bones and 22 clones, retaining ball paths and team colours.
- Validation rejects wrong skeletons, unnormalized weights, external resources, oversized/overcomplex assets (3 MiB transfer, 16 MiB decoded buffers, 18,000 triangles, 8 skinned meshes, 8 embedded images, 2K maximum texture edge and 8M decoded texture pixels). Download is deferred when match activity is disabled; retry and procedural fallback preserve all players and seat/camera state.
- Visible distant instanced crowd now has a subtle position-seeded vertex-shader sway/bob, without creating individual skeletons or updating tens of thousands of transforms on the CPU. Near gestures retain the existing caps; inspection/reduced-motion views stop continuous animation.
- Live browser: 22 rigged players, 8,012 triangles per source model; invalid model fell back to all 22 procedural players. A 90% crowd performance view reported 80,697 spectators, 220 nearby detailed fans, 36 gesture supporters and active far-crowd motion. Reduced motion disabled the shader animation. Screenshot inspection confirmed the skinned character, although its face, fabric and body geometry remain stylized.
- Pure tests: 5,280 sampled 15-joint poses across 22 players, manifest/hash and GLB acceptance checks, all previous geometry and motion tests. Browser integration harness extended for ready/fallback and shader/reduced-motion states.

Review: [Rig detail](http://localhost:3000/demo/stadium-seat-explorer?character=rig&inspection=player-detail&environment=daylight&crowd=0), [Matchday](http://localhost:3000/demo/stadium-seat-explorer), [Invalid asset fallback](http://localhost:3000/demo/stadium-seat-explorer?character=invalid&inspection=player-detail&crowd=0).

The next asset acceptance step is to create or license a high-fidelity model and retarget it to this contract, add higher-fidelity garment/face/hair materials and motion, and benchmark the crowd on physical GPUs. The engine is ready for a compliant asset, not a guarantee of compatibility with arbitrary downloaded GLBs.

Final continuation verification: match-off released all 22 rigs (0 players/rigs), crowd animation remained active; match-on reloaded the rig with 22 players. TypeScript, targeted ESLint, pure regression tests, validators, asset budget, exact registry source parity and production Next webpack build (713 static pages) succeeded. The full expanded headless suite was not independently run; targeted new scenarios were verified in the live browser.
