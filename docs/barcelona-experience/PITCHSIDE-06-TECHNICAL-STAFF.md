# Pitchside refinement 06 — Coaching staff and substitutes

## Visitor experience

- Two standing managers, two seated assistants and twelve seated substitutes populate the modeled technical areas during match activity. Each side has one manager, one assistant and six substitutes.
- Six original hair styles, varied complexions and proportions, technical staff tracksuits, contrasting substitute training bibs, trainers and two tactical tablets distinguish the characters. They are illustrative fictional people, not likenesses of actual Barça staff or players, nor a verified roster or official uniform.
- Managers track the simulated ball and make staggered one-arm tactical gestures. Seated figures use breathing, torso lean, gaze and intermittent applause, with planted legs and articulated arms. Fixed-length two-segment arm solving limits unnatural stretching.
- Match intensity derives from the existing ball trajectory. Atmosphere → Preview home goal reaction runs a separate visual cue: home staff lift their arms or clap while the opposing staff lean and react more quietly, then ease back to baseline. The preview is silent, does not change the score and does not imply a goal was simulated. The existing external goal-event prop also triggers the visual cue.
- Added Home coach close-up (eleven total viewpoints). Existing bench close-ups and interior views remain available. Reduced motion uses static poses instead of continuous movement or goal animation.

## Seat availability and safety

- Five seats in each dugout remain selectable during match activity (01, 04, 07, 10, 12). Turning activity off removes staff and restores all 24 seats. The seat selector marks occupied seats and direct ray picking uses the same availability check.
- A visitor already seated when match activity is enabled retains that seat; the corresponding character remains hidden until the visitor stands and clears the chair.
- Standing managers are outside the shelter walls; a 0.48 m swept pedestrian exclusion radius prevents walking through them. A visitor inside the radius when activity toggles can move away. Existing aisle, side glass, playing-field and camera bounds remain in force.
- This is analytic collision and authored posing, not a full character physics simulation.

## Rendering and migration

- Reuses procedural human face, hair, fabric and PBR material helpers. Anatomical parts share instanced geometry and per-instance colors; each hair batch contains only its corresponding style. No new downloaded models, textures, recordings or external assets.
- Full staff pool: 23 instanced batches and 88,180 submitted model triangles, measured through canvas telemetry. Staff submission is disabled when activity is off and in inspection views. Counts, reaction state and motion are exposed via canvas data attributes for regression testing.
- Character definitions, deterministic pose sampling and seat availability live alongside the existing match sampler; these are extraction points for the future standalone experience. No repository migration is performed.
- Close-up characters remain procedural and stylized; a later realism milestone should replace the meshes with licensed or original rigged human assets, richer fabric/hair/shoe details and authored motion capture, then test on physical mobile devices.

## Verification

- New standalone `node scripts/test-stadium-staff.mjs`: 16 role counts, 14 reserved seats, seat coordinates, coach clearance and escape, arm segment lengths, seated leg clearance, goal timing/team differentiation and reduced-motion pose determinism.
- Pitchside (11 stops), dugout, turf, LED, full stadium architecture/integration, release registry parity, TypeScript, targeted ESLint and diff checks passed.
- Browser: inspected the home dugout and coach viewpoint; verified 16 characters, true goal-preview telemetry, all 12 local seats selectable with activity disabled, user-reserved seat preserved with activity re-enabled (15 visible characters), and no browser error logs on the final coach preview. Hardware-specific performance and extended sessions are not certified.
- No commit, push, deployment, purchase or public recording upload.
