# H1/H2 — licensed coach pilot

## Source and provenance
The user supplied the complete `idle-standing-sam-3d-person-animated.glb` downloaded from Innerscene's CC0 [Sam idle standing](https://www.innerscene.com/tools/library/3d-parts/idle-standing-sam-3d-person-animated-1f9f1217) model page. Its embedded glTF copyright explicitly dedicates the asset under CC0 1.0. MakeHuman/MPFB-derived source, a fictional adult, not an actual football manager. Original bytes 21,109,960; SHA-256 `bbce6e51c8f46ed9e0ed6312ed89ba7e4b03a8bf5374d4f307ca24325a2c7822`. Original stored in ignored `tmp/character-intake/`, not publicly served. Derivative published locally inside project public asset directory, with versioned hash/provenance manifest. No deployment.

## Optimized derivative
`scripts/prepare-stadium-coach.mjs` reproducibly builds the asset from the source using the installed Meshoptimizer and Sharp tools. Geometry reduction retains original vertices, UVs, normals, skin indices, weights and bind transforms; 16-bit normalized weights preserve exact unit sums. Embedded PNG/JPEG textures resized (skin up to 1536); clothing recolored to dark blue/charcoal, shoes subdued, handheld phone mesh removed. Authored idle clip unchanged. Runtime 28,534 triangles, 23,691 vertices, 56 joints, ten textures, 1,995,140 bytes (~90.5% smaller). No default seat explorer payload increase; independent 2.2 MB pitchside-only budget.

## Runtime
Only home manager is replaced, in pitchside daylight-material mode and within 40 m, once the embedded asset and skin/animation checks pass. Existing collision footprint, staff count, contact shadow, other animated staff remain. The close-up and new portrait camera show body/face respectively. Imported character uses original idle animation and a fixed pose under reduced motion; goal and tactical gestures still require animation retargeting to the new hierarchical rig. Distant/failing asset retains procedural manager. Abortable same-origin GLB fetch with bounded bytes/triangles/textures, embedded-only resource URLs, disposal on unmount. Character Lab can inspect the optimized coach, including 15 name-mapping hints for the stadium's 15-joint rig. These hints do not establish animation compatibility.

## Verification
- Source license declaration and source/derived hash recorded; GLB preflight accepts independently from football rig and architecture asset.
- Targeted intake, pitchside, staff, broadcast, photographers, full geometry/animation architecture checks, TypeScript, lint and registry/release verification.
- Browser verified daylight and night home coach views, portrait and Character Lab anatomy; zero errors in initial stadium inspected view. User acceptance and physical GPU/mobile frame rate remain pending.
- This is a pilot, not a photorealistic character library. Need distinctive licensed character variations and role-specific wardrobe/animations; player locomotion, seated bench and camera handling require retargeting, crowds need reduced LOD variants. Referees not yet implemented.
