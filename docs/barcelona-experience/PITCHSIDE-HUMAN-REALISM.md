# Human realism — shared character refinement

## Implemented
- Original fictional character revision `m12-human-v3`: sculpted facial landmarks, denser facial sampling, skin color variation, pinna geometry, layered lids/irises/lips, six scalp-conforming hairstyles, a warm skin-light response, relaxed articulated hands, shaped shoes, and garment folds. Shared by the existing technical staff, media operators, nearby supporters and footballer rendering paths.
- Rebuilt the existing 15-joint footballer GLB: 13,758 triangles, 700,960 bytes. Keeps the existing motion and original fictional identity; no external character assets.
- Stadium-wide crowd uses smoother inexpensive heads and tapered clothing silhouettes with deterministic appearance. The nearest 220 pitchside spectators now use articulated bodies and 16 retain the higher detail head tier; front-row detail follows the nearest lower-tier section and updates at bounded spatial intervals. No spectator ID changes. No reserved spectator removed for pitchside.
- Current night match preview reported 80,697 visible occupancy instances with 220 near replacements, 16 hero replacements; actual submitted geometry at the checked camera was about 2.59M triangles, which varies with camera, quality and atmosphere. Not a frame-rate benchmark.

## Verification
- Architecture and original animation contracts; pitchside walk, staff, broadcast and photographer unit tests; TypeScript; release asset budgets and exact registry sync.
- Inspected player portrait, home coach, camera operator and photographer in the in-app browser. Player GLB reported 22 rigged players and the new revision. No browser console errors in inspected views. Headless Chrome launch was blocked; the complete automated browser suite was not run.

## Remaining realism gap
Procedural models still look stylized in close-ups, especially faces, hair and clothing/shoulder transitions. Far audience remains deliberately simplified. A production photorealism milestone must adopt appropriately licensed rigged fictional digital-human assets with realistic facial topology, skin albedo/normal/roughness, hair cards, garment folds and animation retargeting. Use a shared LOD/texture/material budget; full-resolution rigs must never be allocated to all seats. Existing 22-player animation contract should be preserved while a real character pipeline is validated on one player, one staff member, and crowd variations. Diverse ages, faces, genders, builds and clothing require asset work beyond this procedural pass. Referees/officials are not implemented yet; add them using the improved asset pipeline. No purchases, external downloads, commits or deployment.
