> **Superseded baseline:** This document describes the pre-Milestone-1 prototype. See [milestone-1.md](milestone-1.md) for current architecture, verified measurements, review URLs and limitations, [milestone-2.md](milestone-2.md) for the completed daylight material pass, and [milestone-3.md](milestone-3.md) for the first matchday pass.

# Stadium Seat Explorer

An interactive, match-night tour of Spotify Camp Nou: select a tier, stand, section, row and seat, then preview the pitch-side sightline. The experience uses an original procedural stadium, abstract mosaic motifs, stylised players and generated Web Audio so no official crest, artwork, likeness or recording is bundled.

## Arena model

The 105 × 68 metre pitch sits inside a superellipse bowl (`BOWL_A = 58`, `BOWL_B = 42`, exponent `4.4`). A shared `bowlPoint()` function places every terrace, seat, roof rib, facade panel and camera target, so the tiers and structure stay aligned.

- **48 sectors**, split across four stands: Lateral `[42–47, 0–5]`, Gol Sud `[6–17]`, Tribuna `[18–29]` and Gol Nord `[30–41]`.
- **Three tiers**: Lower (`22 × 14`, 14,784 seats, €95), Middle (`26 × 20`, 24,960 seats, €75) and Upper (`40 × 26`, 49,920 seats, €55), for **89,664 seats** in total.
- Displayed section IDs are `ring * 100 + section + 1` (for example, Upper Tribuna's centre is Section 325); row and seat values are one-based.
- WebGL scene: procedural pitch texture and markings, goals and nets, instanced seat bowls with backs and cushions, glowing crowd points, stylised players, glazed shell roof sections, radial ribs, facade panels, masts and lamps, LED ribbons, and mosaic seat patterns.
- Mosaic motifs: `SPOTIFY / CAMP NOU` on Lateral, `MÉS QUE / UN CLUB` on Gol Sud, an original shield crest with `FCB / 1899` on Tribuna, and `FCB / 1899` on Gol Nord.
- Overview includes a bowl view and a toggleable exterior roof view. The roof is revealed for the exterior overview and seat-level sightline, and hidden for the inside-bowl overview and section framing so it never blocks the camera.

## Interaction

1. **Overview** — Three tier tiles, four stand chips and a roof/bowl toggle. The camera starts with an interior bowl overview rotated toward the selected stand. Selected sections are highlighted on the 3D bowl.
2. **Section** — The camera frames the chosen stand and section at a contextual angle that keeps the pitch and highlighted block visible. Stand chips choose the centre section of a stand. Native selects switch tier, stand section, row and seat. Clicking a highlighted bowl deck also picks that section.
3. **Sightline** — A seat-level viewpoint looks toward the pitch from the chosen row and seat (inside-looking perspective), with a ticket summary showing tier, stand, section, row, seat and price.
4. **Confirmation** — `Confirm seat` marks the local selection confirmed, plays a short crowd-and-chime swell if sound is on, and calls `onConfirm` once with `{ ring, section, row, seat }`.

Camera position and look target ease toward each pose with elapsed-time exponential damping. The render loop pauses offscreen and in hidden tabs.

### Audio

Audio is opt-in and off by default. `Sound` creates the `AudioContext` inside the click, fades in generated filtered-noise crowd ambience, layered wind/hum and scene-dependent levels (overview, exterior, section, sightline). `Cheer` layers a band-passed noise burst and rising triangle tones on confirmation. Turning sound off fades the master gain and suspends the context after a short delay; unmounting disposes the context. `audio={false}` hides the tool and stops any playing ambience.

### Accessibility and fallback

- Canvas is decorative (`aria-hidden`); the right-hand seat panel carries the controls and `<aside aria-label="Seat selection">`.
- Tier and stand choices are native buttons in labelled toggle groups with `aria-pressed`. Section, row and seat use native selects.
- Exterior and Sound tools use `aria-pressed`; a polite live region announces the current tier, stand, section, row, seat and confirmation state.
- `prefers-reduced-motion` snaps camera poses, freezes crowd/LED/marker motion, and halts rendering once the camera settles while leaving every control usable.
- If WebGL creation fails or the context is lost, a labelled static preview replaces the canvas and all seat controls remain active.

## Props

- `venue?: string` — heading and accessible name, default `"Spotify Camp Nou"`.
- `accent?: string` — primary action, highlight and marker colour, default `"#edbb00"`.
- `audio?: boolean` — show the Sound tool, default `true`.
- `audioVolume?: number` — 0–1 ambience volume, default `0.55`, clamped.
- `maxPixelRatio?: number` — DPR cap, default `1.5`, clamped to `0.6–2`.
- `onConfirm?: (seat: StadiumSeat) => void` — local confirmation callback.
- `className?: string`, `style?: CSSProperties` — container styling.

## Implementation

- Component: `packages/ui/src/components/stadium-seat-explorer.tsx` (`three` runtime dependency, `@types/three` dev types).
- Demo: `apps/web/app/demo/stadium-seat-explorer/page.tsx`.
- Docs: `apps/web/components/docs/stadium-seat-explorer.tsx` with a full-width `/demo/stadium-seat-explorer` frame.
- Registry: `apps/web/registry/index.ts` (Premium Components, extra Interactions), `apps/web/public/r/stadium-seat-explorer.json`, `apps/web/public/r/registry.json`, `apps/web/public/preview-stills/stadium-seat-explorer.webp` (960 × 512 overview poster).
- Wiring: `lazy-registry.ts`, `preview-contract.ts` (`tall`, `plain`), docs categories/accessibility/motion maps, generated routes and docs slugs.

## Verification

- `pnpm --filter web typecheck` — clean.
- `pnpm --filter ui exec eslint src/components/stadium-seat-explorer.tsx --max-warnings 0` — clean.
- `pnpm validate:docs` — all 140 pages pass (138 accessibility/motion entries).
- `pnpm validate:registry` — OK, 164 items validated, 140 documented slugs.
- Playwright (system Chrome against local dev server, 1440 × 900 and 390 × 844): overview, exterior roof view, section view, sightline, confirmation and mobile overview render with no horizontal overflow and no console/page errors.
- Sound QA: no `AudioContext` before click; clicking Sound creates one running context and sets `aria-pressed="true"`; turning it off suspends the context. No errors.
- Reduced-motion QA: exterior → section → sightline controls complete, and repeated canvas captures after settling are byte-identical.
- Fallback QA: forcing WebGL context creation to fail renders the labelled static preview and keeps tier/section controls active.
- Docs QA: `/docs/components/stadium-seat-explorer` embeds `/demo/stadium-seat-explorer` with the component mounted, 0 horizontal overflow at desktop and 390 px, 0 page/console errors.
- Preview poster: captured from the live default overview at 1440 × 768 and downscaled to 960 × 512 WebP.
