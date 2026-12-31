# Pitchside refinement 07.2 — Sports photographers

## Experience

- Six original illustrative photographers occupy both sidelines at x -42, -39, 41, 39, 42 and -41 metres, z ±36.82 metres. Three are seated on low folding stools and three kneel on dark equipment mats. All are outside the playing field and clear of the dugout aisles, LED cabinets and four broadcast cameras.
- Each has a professional-style DSLR body, molded handgrip, shutter and mode controls, rear AF display, optical viewfinder, silver/off-white super-telephoto lens, detailed focus rings, lens glass, open lens hood, mount collar and storage/data-write indicator. Each station includes a padded equipment bag with side pouch, zipper, handle and buckles. Seated photographers have telescoping monopods whose tips remain planted as the lens collar tracks the ball.
- Six appearances and shared original MEDIA bibs. The existing character rig uses grounded seated/kneeling leg poses, eased torso lean, tracked head yaw, deterministic camera raising/lowering and fixed-length two-arm inverse kinematics: right hand on the camera grip, left hand supporting the long lens.
- The ball position and match intensity drive the view direction and shooting posture. The existing explicit goal-reaction preview raises all six cameras after a staggered transition; the simulated data-write indicator pulses during shutter activity. There is no artificial goal, camera flash, capture, actual photography or live video feed.
- Two new navigation shortcuts: Sports photographers close-up and Opposite photographer area, for 15 total viewpoints. Equipment/actors follow the match-activity toggle; reduced motion keeps a fixed pose with no shutter animation.

## Rendering and circulation

- Equipment uses 17 instanced material batches and 18,144 submitted triangles across the six stations, including three monopods and original locally generated AF display textures. Static props are initialized once; moving camera and monopod transforms follow the authored poses.
- The existing human pool remains 25 batches and now submits 147,072 triangles with the six additional actors (previously 113,900). The complete new feature increments the scene by 51,316 submitted model triangles and 17 batches. No external asset payload, camera permission, or third-party recording is introduced.
- Conservative swept clearance covers photographers, camera/monopod reach and bags; the entire touchline route at z ±34.75 m remains open. Visitors can escape a footprint if activity is toggled while standing inside it. Existing camera/dugout/seat logic is preserved.
- Meshes and textures are managed by the current disposal registries, and updates use the adaptive match cadence.

## Verification

- New `scripts/test-stadium-photographers.mjs`: six actors/stations, three stools, 19,200 arm solves with numerical-roundoff wrist-to-target error, grounded legs, camera pan limits, raised/lowered states, shutter cues, goal reactions, deterministic reduced-motion poses and swept collision/navigation.
- Broadcast, coaching staff, pitchside (15 stops), dugout, turf, LED, full stadium architecture and integration, registry/release, TypeScript, targeted ESLint and diff checks passed.
- Live browser inspected the seated and kneeling figures on both sides in floodlit night and daylight; verified six cameras, three monopods, all six cameras raising on the goal cue, activity-off zero actor/equipment counts and no browser error logs.
- Models and equipment are intended as original stylized architectural previews, not photorealistic assets or surveyed Camp Nou details. Physical-device/extended-session perf QA remains pending. No commit, push or deployment.
