# H1 / H2 — rigged digital human intake and anatomical review (in progress)

The player, audience and personnel retain the existing original models pending successful review of a better candidate. Do not label those procedural characters photorealistic.

## Asset sourcing
- Preferred base: MakeHuman / MPFB core assets (CC0). Official license: https://www.makehumancommunity.org/about/license.html . Third-party add-ons must be checked separately. Software source licenses and exported graphics licenses differ.
- First clothed rigged pilot candidate: [Innerscene Sam idle character](https://www.innerscene.com/tools/library/3d-parts/idle-standing-sam-3d-person-animated-1f9f1217). Source page identifies CC0, embedded rig/idle clip and 20.1 MB GLB. Download was attempted in the browser but did not complete; no actual model was imported or approved. Do not use an incomplete .crdownload.
- Anatomy-only alternative: [Innerscene MakeHuman-based 53-bone mannequin](https://www.innerscene.com/tools/library/3d-parts/human-base-mesh-with-editable-53-bone-rig-8e7c8ab1), CC0, 4.8 MB, neutral untextured appearance. This is not a photorealistic final asset.
- Record exact source URL, attribution/license evidence, retrieval date, SHA-256, anatomy checklist and any authoring/optimization steps for every candidate. Avoid celebrity likenesses or club-specific real-person likenesses unless rights are confirmed.

## Local review studio
Open http://localhost:3000/demo/stadium-seat-explorer/character-lab on the development server.
- Existing player GLB loads as the baseline. Import a local GLB; bytes stay client-side, not uploaded. No remote assets are resolved by the loader; rejects non-embedded resources.
- Review GLBs <=32 MiB, <=350k triangle primitives, <=500k vertex count, <=256 joints, <=4096-pixel texture edges and <=32 megapixels total. Only self-contained uncompressed GLB, PNG/JPEG textures, triangle meshes; unsupported extensions and sparse accessors are rejected. Structural/decoded skin checks do not certify all glTF semantics.
- Orbit, front/side/back/face, wireframe and skeleton overlays. Report source bounds, hash, geometry, textures and 15 football rig joint-name mapping hints. Preview scales uniformly to 1.8m without modifying original file.
- User records source/license and manual anatomical inspection; review is in memory and not a publication/approval event. Model remains a local candidate. No changes to runtime registry, player animation code, crowd engine or public assets.
- The route is development-only (production returns 404).

## H2 acceptance gates still pending
Review a real candidate from all angles: plausible head/body proportions and neutral expression, anatomically aligned joints and natural extremities, garment fit and clean transitions, no visible intersecting mesh or detached limbs. Test across multiple body types and ages instead of assuming a single ideal human. Validate the bind-pose and left/right convention separately; a name match is not a retargeting result.

## H3/H4 follow-on after pilot approval
Import licensed correctly color-managed skin/hair/cloth textures. Retarget into the existing flat 15-joint metre-based runtime pose contract or adapt the rig solver with controlled tests. Preserve the embedded independent skinned role materials and explicit asset provenance; enforce the existing runtime 1.5 MB/player file, 18k triangle and 2K texture budgets until explicitly revised; review budget does NOT imply runtime budget. Use hero/near/far derivatives and test mobile performance. Validate one player then coach and camera operator, seated substitutes and crowd; referees still need their own scene implementation. No purchases or downloads added to public assets.

## Checks
- Existing procedural reference preflight passes (13,758 triangles; 15 joints/name matches; height 1.785m; 0 embedded textures).
- Malformed/truncated, external URI, missing rig, oversized buffer, unsupported compression rejected by targeted unit test.
- TypeScript and original release checks passed; local review studio loaded in browser.
- External candidate download incomplete. H1 acquisition and H2 visual approval are not complete.
