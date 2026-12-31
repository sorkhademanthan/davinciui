# H2 — Licensed technical staff expansion

## Delivered
- Two managers and two seated assistants use independently animated skeletons from the existing CC0 Innerscene/MakeHuman-derived `coach-human.glb`. No additional download or new third-party asset. These are fictional variants of one source mesh, not unique scans or real Barcelona staff likenesses.
- Different clothing tints, skin/hair color multipliers, height and subtle head proportions distinguish the four fictional characters.
- Native idle animation, match-ball head tracking, tactical gestures, goal celebration and opposing-team disappointment. Seated assistants use analytic two-bone leg and arm retargeting with independent foot controls and lap tablets.
- Added away manager portrait, home assistant and away assistant navigation stops (19 total). Occupied seat availability and original collision constraints remain in force.
- The existing procedural staff remain the fallback at distances of 40m or more, on asset failure and when the optional detailed model is unavailable. All staff disappear when match activity is disabled.

## Runtime budget and lifecycle
- Existing optimized GLB: 1,995,140 bytes, 28,534 triangles, 56 joints. Four nearby rigs submit at most 114,136 extra model triangles before fallback; geometry and textures are shared, skeletons/mixers are independent. No default seat-explorer download added.
- Validate asset before switching; abort outdated requests and deduplicate shared geometry/texture/skeleton disposal. Reduced-motion poses are deterministic.

## QA and limits
- `node scripts/test-stadium-licensed-staff.mjs` exercises the actual GLB skeleton without browser textures: four independent poses, seated pelvis/feet/knees, goal response, deterministic repeated reduced-motion poses.
- Live preview confirmed 2 licensed managers and 2 licensed assistants; away manager portrait and both seated assistant viewpoints inspected. TypeScript, targeted ESLint, release/registry parity, staff, navigation, broadcast, photographer and architecture regression checks passed. The source is still a single generic character; additional unique licensed rigs, dedicated seated/action animation clips and physical-device GPU profiling are pending. Not a photorealistic final roster.
- See `H1-H2-LICENSED-COACH-PILOT.md` and asset manifest for provenance. No new purchases, commit, push or deployment.
