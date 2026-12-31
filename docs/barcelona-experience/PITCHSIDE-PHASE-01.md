# Phase 01 — Pitchside navigation

Implemented as an opt-in mode of the existing stadium renderer, without introducing another WebGL context or new assets. Preview: `/demo/stadium-seat-explorer?experience=pitchside`. The original demo remains the seat explorer and links to the new mode.

## Interaction
- First-person camera at 1.68 m height, horizontal rotation and bounded vertical look; drag/touch or use arrow keys.
- Click the scene or focus the navigation controls for WASD, or hold the four movement buttons. Movement is time-based at 3.2 m/s. Keyboard/assistive button activation moves a discrete step.
- Five jump points: halfway, home and away dugout approaches, opposite touchline, near corner. Camera reset returns to halfway.
- Two bounded modeled touchline corridors. The visitor cannot cross the playing surface, enter the technical-area shelters or cross visible media board planes. These are conservative model bounds, not general scene collision detection or a real venue access map.
- Existing atmosphere and opt-in audio remain available. Existing renderer, assets and seat data are reused; no new music or recordings are bundled. Reduced motion avoids animated match/crowd motion while keeping intentional navigation possible.
- Static fallback explains that first-person navigation needs WebGL; route link returns to seat explorer.

## Verification
- `node scripts/test-stadium-pitchside.mjs`: all viewpoint bounds, repeated directional movement, shelter exclusion and default forward movement.
- `pnpm test:stadium`: existing 89,664-seat geometry, animation, audio, assets and camera checks.
- `pnpm check:stadium-release`: original GLB budgets and registry/source parity.
- `pnpm --filter web exec tsc --noEmit --incremental false`.
- Local browser smoke: loaded full pitchside scene, jumped to dugout and halfway, held movement control and observed 2.497 m longitudinal displacement. Clicked the canvas, held W and observed 2.361 m longitudinal displacement; verified focus behavior, original seat route and return link. Inspected browser layouts at 390×844 and 1440×900; physical mobile-device performance is not yet tested.

## Next
Validate full desktop and mobile device performance, improve camera-aware player/crowd LOD, create a shared route/scene controller and connect a separately modeled tunnel. Dugouts and outdoor geometry are existing artistic approximations. No changes to Git history or deployment.
