# Pitchside refinement 05 — Enterable dugouts and seating

## Visitor experience

- Visitors can walk through the open front of either modeled shelter or select Enter home dugout / Enter away dugout in Viewpoint. These two additional safe stops look along the row, bringing the total to ten.
- The contextual panel identifies the current dugout. Select one of 12 numbered seats or directly click/tap an actual 3D cushion/backrest. The seated panel shows the seat number and Stand up; Escape also stands. Exit dugout moves the visitor just outside the front lip. Viewpoint remains available in both states.
- Standing walking gets a platform-height adjustment (1.83 m eye height inside vs 1.68 m on grass) and slower aisle movement. World-space seated eyes are 1.38 m high at z 36.21 facing the pitch. Seat selection deliberately aligns with the corresponding seat in the clear aisle before a 650 ms eased sit; standing returns to the aisle over 550 ms. These are camera transitions, not animated visitor avatars. Reduced motion snaps to the final pose.
- Compact native seat selector keeps the chairs visible and provides touch/keyboard access without requiring canvas picking. Movement is locked during transitions and while seated; looking remains available once seated. Focus and live seat label support keyboard use.
- No new textures, geometry, assets or draw calls. Reuses the actual instanced cushion and shell geometry for picking; the same instance index maps to the corresponding team and seat. Picking is only enabled from the current dugout aisle. The default seat explorer behavior is unchanged; clay mode keeps exterior-only bounds and hides entry options.

## Collision and camera constraints

- Swept, axis-separated movement with at most 4.5 cm sampling intervals, allowing sliding while excluding the transparent side panels, seat row, rear wall and field. The aisle center may reach z 35.55 m and stays 0.38 m from the shelter ends. The outer board and pitch bounds remain unchanged.
- Only an explicit seat action can enter the seated position beyond the standing aisle limit. This is a conservative analytic reference layout, not mesh-level rigid body physics or an accessibility survey of the actual venue.
- Seat choice intentionally aligns to the corresponding aisle point rather than auto-walking through the whole row. The viewpoint shortcuts and exit button are explicit jumps.

## Verification

- Extended `scripts/test-stadium-pitchside.mjs`: all 10 stops, 16 headings and repeated movement inputs, swept entry/exit, lateral barrier and seat-row exclusion, large moves, clay mode and all 24 seat poses. Existing turf/dugout/LED, full stadium, registry/release, TypeScript and targeted ESLint tests passed.
- Live browser: entered home and away shelters, clicked a physical chair (home seat 02), chose away seat 12 from the selector, stood and exited, walked into the home shelter using movement buttons, selected seat 01 in reduced-motion/performance mode, and checked a 375 × 812 viewport with no navigation-panel overflow. Restored viewport and left normal preview inside home. No browser console warnings/errors observed.
- Physical mobile hardware and extended session tests remain pending. No commit, push, deployment or new asset purchases.
