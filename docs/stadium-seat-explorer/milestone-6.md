# Milestone 6 — reusable seat-selection integration and release readiness

Status: **first complete implementation ready for local review**. Milestone 6 is scoped as consumer-facing component API, inventory messaging, and embedding. It is not a real reservation service or verified stadium map.

## Consumer API

- `initialSeat?: StadiumSeat`: initial seat coordinate, validated across all tiers. Invalid/duplicate availability records are ignored; invalid initial coordinates use the existing default. `initialStage?: "overview" | "section" | "view"` starts the user at a chosen step. These props are initial only; change the React key to reset.
- `unavailableSeats?: readonly StadiumSeat[]`: replace the array immutably. Valid coordinates are normalized to stable seat IDs; unavailable seats remain inspectable through maps/selects/neighbor navigation but cannot fire local confirmation. If a locally confirmed seat becomes unavailable, confirmation resets. Inventory is independent of illustrative crowd density.
- `tierPriceLabels?: Partial<Record<1 | 2 | 3, string>>`: formatted display labels with illustrative euro fallback. No conversion or billing.
- `onSelectionChange?: (seat: StadiumSeat) => void`: fires for the initial committed seat and later seat ID changes, not camera, atmosphere or step changes. `onConfirm` fires at most once per local confirmation, only for available seats; the consumer must revalidate inventory/pricing server-side before reserving a ticket.
- Accessible unavailable labels, crossed-out map cells, selected unavailable status, and disabled confirmation; keyboard or native select can still explore them. Existing controls, static preview, reduced motion and quality profiles remain available.
- Offscreen renderer creation is deferred. Multiple component instances use unique labels and independent renderer/selection/callback state. No new runtime dependency.

## Review URLs

- Default: http://localhost:3000/demo/stadium-seat-explorer
- Integration preview with sample INR labels, unavailable seats and live callback output: http://localhost:3000/demo/stadium-seat-explorer?integration=1
- Direct seat 325/19/15: http://localhost:3000/demo/stadium-seat-explorer?seat=3-24-19-15&stage=view
- Two instances in a scrollable page: http://localhost:3000/demo/stadium-seat-explorer?integration=1&instances=2
- Diagnostic controls for real WebGL context loss and mutable sample inventory: http://localhost:3000/demo/stadium-seat-explorer?integration=1&debug=1&seat=3-24-19-15&stage=view
- Two static instances: http://localhost:3000/demo/stadium-seat-explorer?integration=1&instances=2&static=1

The URL seat syntax is `ring-section-row-seat` (section 0–47, others 1-based); displayed section 325 is ring 3, zero-based section 24.

## Verification

- Live desktop integration: initial upper-tier section 325, row 19, seat 13 and ₹4,000 label; seat 13 and 14 unavailable (confirmation disabled); seat 15 confirmed locally, callback reports exact ID and duplicate confirm is disabled.
- Live mobile 390×844 two static instances: unique IDs; confirming seat 15 in first instance leaves second in section stage with no confirmation, no canvas or page overflow.
- Live desktop two real 3D instances: below-fold instance initially has no canvas, then starts once scrolled into view; first instance's state remains independent.
- Live diagnostic: confirm seat 15, simulate real WebGL context loss, observe static fallback and no canvas while confirmation persists, then Retry 3D restores the canvas and same confirmation. Blocking seat 15 resets confirmation and disables the action; releasing it requires fresh local confirmation.
- Live direct mobile seat URL selects exact row/seat in view stage and automatic compact profile; no page overflow. No captured browser errors.
- Pure tests cover all 89,664 seat IDs, 4,320 entry paths, identical aisle batch attributes, invalid coordinates, duplicate unavailable records, and adaptive quality rules. Targeted ESLint, formatting, web TypeScript, docs/registry/asset validation, exact installable registry source and final production webpack build (713 pages) passed.
- `node scripts/test-stadium-integration.mjs` is the focused browser regression harness with actual context-loss/retry, lazy initialization, independent instances and touch emulation. Headless Chrome launch is restricted in this environment; the harness has not completed here.

## Integration boundary

Local confirmation is not seat reservation or checkout. A client-provided unavailable array must be treated only as UI guidance; the consuming server must enforce inventory, price and atomic reservation semantics. Model geometry and prices are illustrative. Physical-device GPU/pinch, initial WebGL creation-failure regression and final design approval remain pre-release checks. No merge, push, commit or deployment.
