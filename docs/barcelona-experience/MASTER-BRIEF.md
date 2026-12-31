# Barcelona — Beyond the Stands
## Master handoff prompt for the next project chat
Date: 31 December 2026 | Working title only | Independent fan project

Copy everything below into the next project conversation (or ask the next agent to read this file and the companion `WIREFRAMES.html` and `SITEMAP.md`). Treat this as the primary brief until the experience architecture is approved. Do not rush into implementation.

---

## 1. Your role and objective

Act as my senior product designer, creative director, information architect, design engineer and WebGL/3D technical lead. Help me build an exceptional standalone digital destination celebrating FC Barcelona's history, home, football philosophy, iconic players, achievements and supporter culture. It should feel like an immersive digital museum, documentary and physical tour, not an ordinary football news website or a component-library demo. The ambition is award-calibre art direction and frontend craft, but usable and fast on real devices. Do not imitate the official club website or another proprietary experience. Establish an original, clearly independent fan tribute; the working title is **Barcelona — Beyond the Stands** and the suggested repo name is `barca-immersive`. Neither naming nor branding is finalized. No claim of club affiliation, official tour access, actual live match attendance, exact survey-grade reconstruction, or ticket booking.

I am not rushing. We will work milestone by milestone. Begin ONLY with Milestone 01: Experience Strategy & Information Architecture. Review what we have, propose the final sitemap, desktop/mobile navigation, wireframes, content/scene contracts, scope, acceptance criteria and asset requirements. Discuss decisions and obtain my sign-off before scaffolding a fresh repo or making substantive changes. Do not create all pages or massive 3D environments in the first pass.

## 2. Existing work, preserve it

Current project: DaVinciUI at `/Users/manthansorkhade/Coding/davinciui`, branch `feat/stadium-seat-explorer`. Local demo: `http://localhost:3000/demo/stadium-seat-explorer`. The branch contains substantial uncommitted work and should be preserved as a working reference. Do not overwrite/revert, switch branches, migrate or publish without checking state and discussing the approach. Do not add the new site into the public component registry. Use current repository instructions, `CONTEXT.md` and `docs/stadium-seat-explorer/milestone-11.md` (and earlier milestones as needed). Inspect actual source before choosing how to extract it:

- `packages/ui/src/components/stadium-seat-explorer.tsx` — standalone Three.js renderer and seat experience.
- `apps/web/app/demo/stadium-seat-explorer/` — demo page, benchmark and integration previews.
- `apps/web/public/stadium-assets/` — original GLBs and hash/provenance manifests.
- `scripts/test-stadium-architecture.mjs`, `scripts/test-stadium-integration.mjs`, `scripts/check-stadium-release.mjs` — existing checks.
- `tmp/audio/` — private gitignored user-supplied recordings; do NOT copy into a public repository or public website. Always require permission for redistribution. Do not reconstruct or fetch protected music. Only use user-provided, authorized recordings, with explicit user-controlled playback and fallback when unavailable.

M1–M11.5 of the current prototype have implemented 89,664 stable seat IDs, original detailed canopy/façade shells, lighting presets, seat navigation, adaptive crowd LOD, 22 posed player rigs, crowd motion, reduced-motion fallback, spatial audio hooks, validation/cache and benchmark diagnostics. Existing M11.5 engineering/desktop verification: 2,501,312 bytes default three GLBs; 105s Apple M4 sample, capped 30fps and 35.5ms frame interval p95 at 638×418 render buffer; flat renderer resource counts in that observed sample. Production webpack build passed, local private audio endpoints were 404 in production. Full headless suite did not run (local Chrome launcher blocked), cross-browser/physical mobile/thermal gates remain. Models are original illustrative approximations, NOT measured photorealistic Camp Nou or actual identifiable athletes. Do not assume those local benchmark numbers apply to new scenes or all devices. User uses MacBook Air M4/16GB and pnpm, Next.js App Router, React, TypeScript, Tailwind/shadcn. Keep the good parts; improve deliberately instead of discarding working code.

## 3. Product principles and audiences

- **The stadium is one chapter, not the entire site.** The front door is an elegant editorial site. Do not open a heavy interactive WebGL canvas by default.
- Provide a self-directed experience for casual fans, history lovers, first-time visitors, devoted Culers and design/engineering enthusiasts. No forced login, paywall, sound autoplay, or cookie-wall-like obstruction. Optional accounts for progress/favourites are a later decision; local anonymous progress first.
- Three modes: editorial browsing, guided tour, free exploration. Browsing must work with keyboard, touch, reduced motion, weak GPUs, no WebGL and on a poor connection. Guided tour should be interruptible, skippable and resumable. Free explore should allow map teleportation and direct links. Offer seated/point-and-click movement on touch and keyboard; avoid requiring first-person controls.
- Treat physical and historical fidelity honestly: distinguish historic actual spaces, current documented spaces, future proposed stadium concept and artist interpretations. Do not invent private room floor plans or museum holdings. Distinguish real historical exhibit information from generic illustrative 3D props. Use original content, fact-checked editorial summaries, permissioned photos/footage/models/logos/music and attribution. Confirm release rights separately. Never scrape videos or audio. No hotlinked copyrighted media as disguised assets.
- Navigation should stay calm, clear and consistent. Every screen needs an obvious next action, route back and a meaningful purpose. No excessive decorative copy, filler badges or redundant headings. Design for a reader, an explorer and a visitor, not a showcase of unrelated effects.

## 4. Information architecture and routes

See SITEMAP.md for canonical routes and shared IDs. Primary desktop header: wordmark/home (independent identity), **Explore**, **Legacy**, **Matchday**, **Archive**, **Start tour** CTA; secondary language, accessibility, sound and optional progress controls. Mobile: compact header and accessible menu, prominent Start tour, large targets, no hover-only actions.

- **Home** — cinematic introduction, direct entry to core experiences, featured eras/legends, a museum object, matchday story, stadium evolution, call to tour. No news feed, clutter, 3D on first paint or fabricated stats.
- **Explore** — location index and accessible map. Stadium exterior, concourses, seating and seat explorer, pitchside, dugouts/hospitality, dressing room, players' tunnel, press/media, virtual museum. Each location has an editorial overview, contextual entry button, approximate duration/motion considerations if known, next location, static fallback and source/fidelity label. Do not imply real-world access.
- **Legacy** — chronological history, stadium evolution, verified honours, legendary players and managers, iconic teams and tactical philosophy, La Masia, Barça Femení, other club sporting sections and future. Use original accessible editorial layouts; facts backed by official or authoritative resources.
- **Matchday** — signature premium chapter: quiet changing room → tunnel → bright pitch → supporters/full stadium → optional seated experience. Separate narrative and original tactical match analyses. Never invent live scores or imply simulated activity is footage of an actual match.
- **Archive** — searchable, filterable collection of items (trophies, memorabilia, jerseys, historical documents, authorized visual media, match records) with structured metadata; each item opens a canonical exhibit detail and cross-links season, people, competition and scene. Museum uses this exact shared data rather than duplicating entries.
- **Tour** — full discovery route and short themed routes; overview, start/resume, chapter map, skip/exit, progress. Share a single scene renderer across guided and free modes.
- **Project information** — independence statement, project mission, sources/credits & asset rights, accessibility, technology. No real ticket purchase or official impersonation in v1.

Prefer route groups `(website)` and `(immersive)`, with editorial content index/detail URLs distinct from true experience URLs. One canonical scene ID per location. `/experience/[location]` with `?mode=guided&tour=full` when applicable. Deep links accessible without JavaScript/WebGL with useful HTML preview; history/back works as expected. State restoration uses validated local progress (no tracking without consent); direct navigation does not overwrite progress unexpectedly. Tour route definition is data, not hard-coded branching pages.

## 5. Visual direction and responsive design

Premium heritage/editorial-meets-cinema. Avoid replicas of existing club/proprietary interfaces. Suggested palette (not final): midnight #10131C, warm ivory #F4F0E8, deep garnet #861D43, blaugrana blue #193A76 and restrained heritage gold #D8B56C. Use typography with dramatic editorial display and highly readable body, editorial generous whitespace, meaningful original assets and typography rather than generic bento grids everywhere. Full-bleed cinematic scenes only where they add meaning. Strong reading hierarchy, balanced negative space, explicit contrast for UI. No excessive gradients, random glass cards, marquee spam or inaccessible white text over imagery. Use a consistent grid and component tokens for spacing/type/radii, dark immersive shell and light/dark editorial surfaces. Verify all visual choices on mobile and desktop, not merely desktop screenshots.

Design desktop (1440/1280) and mobile (390/375/320) first. Ensure legal/credits and labels do not disappear on small screens. Build low-fidelity design-system notes (grid, containers, typography scale, semantic colours, spacing, real button/focus/disabled/loading states, motion). Use original or licensed art when we reach visual comps. Current companion wireframes are layout and navigation proposals, not final brand design; do not interpret their grey image placeholders as final visuals.

### Homepage wireframe

1. Header over cinematic editorial hero (wordmark, Explore, Legacy, Matchday, Archive, Start tour). Main headline, short clear intent, two actions: Begin guided tour and Explore independently. Silent short optimized poster/video; no WebGL first paint.
2. Core experience gateway: 4 representative destinations (Stadium, Behind the Scenes, Museum, Matchday), asymmetric editorial grid with meaningful labels.
3. History section with curated era timeline and editorial story link, one focus per viewport.
4. Hall of Legends editorial portraits/featured profile and link to all legends; avoid implying rankings.
5. Featured exhibit with inspect button, story metadata and museum link. 3D object lazy after explicit interaction, static image always available.
6. Signature matchday narrative/preview, optional immersive entry.
7. Camp Nou evolution/future chapter clearly labelled by era and fidelity.
8. Tour invitation + footer (navigation, accessibility, independent fan project label, sources, licences).

### Essential interior page templates

- **Explore index**: hero/title, map/list toggle with equivalent keyboard navigation and grouped locations, cards with entry and fidelity labels; on mobile map is optional, maintain easy list.
- **Location detail**: breadcrumbs, context, large still/gallery, facts, view/enter experience, what to expect, connected places; next stop and skip. Start load only from explicit entry/visible scene.
- **Legacy detail**: editorial hero, dates/metadata and verified facts, meaningful visual narrative with related archive/people; sticky table of contents on large screens only if useful. All facts readable without animation.
- **Archive index**: search, taxonomy filters, clear empty/error state, sorted results, pagination or explicit load more; accessible on mobile. **Exhibit detail**: selected still or optional inspectable 3D object, verified provenance and facts, related story/season/person; native image/keyboard fallback.
- **Guided tour overview**: route/duration only from defined scenes, optional preferences (motion/sound), choose full or themed, start/resume, enter free exploration.
- **Immersive shell**: dominant viewport, exit/breadcrumb, current location, guide progress only if in tour, sound/accessibility toggles, collapsible context, controls help, map, Previous/Next. Screen-reader live announces new location. On mobile hide nonessential overlays, put actions in safe-area bottom sheet with accessible controls. Provide exit to HTML equivalent. Handle loading/failure with cancel/back/retry, optional static scene. Keyboard focus stays usable and is restored to triggering element upon exit.

## 6. Tour content and movement

Suggested first complete guided tour (validate route and depiction before any 3D work): 1 Arrival/plaza, 2 stadium concourse, 3 changing room, 4 players' tunnel, 5 pitchside, 6 stands/seat view, 7 virtual museum, 8 farewell/legacy. Media/press, hospitality and other locations can be optional branches. Map links = data-defined valid scene connections, NOT a promise of physical floor-plan accuracy. Museum is a digital exhibition inspired by the club archive, not an exact representation of a temporary or future actual museum. Provide a visual route line, scene labels, previous/next, skip, jump-to and finish. No rigid force-watch progress gate. Shared scene loading prioritises current location; next scene prefetch only when appropriate (connection/memory), release previous GPU resources. Do not run simultaneous stadium, museum, dressing room renderers. Resume selection and chapter on return; optional “start over”.

Signature matchday: quiet room, distant nonmusical ambience/authorized crowd recordings, footsteps as optional original SFX, tunnel light and acoustics transition, pitch opening with stadium view and optional authorized anthem. No copied club music, protected footage or reconstructed melody. Keep original procedural athletes or appropriately licensed models, not deliberate imitation of recognizable athletes without approved assets. No spurious goals triggered by arbitrary passes. All experiences need static/reduced alternatives, volume controls, audio toggling/pause on visibility and clean disposal.

## 7. Technical architecture (proposal, validate before installing)

Create separate Git repo/app after approval, rather than modifying DaVinciUI's production component library. Suggested Next.js App Router, TypeScript strict, pnpm, Tailwind, accessible primitive components. Use our existing direct Three.js engine first; do not port to React Three Fiber merely for novelty. Compare tradeoffs if a scene framework is needed; avoid two independent renderers. GSAP optionally for deliberate timelines if useful, not universal scroll hijacking. CSS/native transitions where adequate. Keep WebGL entirely client-side, lazy-imported from interactive experience routes; no heavy WebGL or audio on editorial routes. HTML metadata + real content server-rendered, responsive media with modern formats and explicit dimensions; avoid shipping all assets. Use content JSON/MDX plus schema validation for v1; consider CMS later if editorial scale justifies it. No backend/auth/database until required for an approved feature. Keep scene registry + route data and content IDs typed. Use local storage only for optional progress/preferences with version/validation and clear/reset.

Proposed layout:
```
barca-immersive/
  src/
    app/
      (website)/         # home, explore, legacy, matchday, archive, about
      (immersive)/experience/[location]/
      tour/             # route picker, chapter overview
    components/         # shells, nav, ui, editorial, archive, museum
    engine/             # rendering, camera, navigation, LOD, lighting,
                        # asset loader/validation, audio, performance, cleanup
    scenes/             # stadium/, concourse/, dressing-room/, tunnel/, museum/
    content/            # validated eras, players, honours, exhibits, matches
    lib/                # schema, routing, accessibility, metadata, rights
    store/              # validated visitor preferences and tour progress
  public/
    media/              # approved editorial images/posters only
    models/            # manifest-approved scene-specific GLBs
    textures/          # approved compressed textures
    audio/             # ONLY authorized for public release; empty by default
  scripts/             # asset generation, provenance, checks, benchmarks
  tests/               # pure, browser, route and accessibility
  docs/                # IA, design tokens, scenes, content specs, release gates
```

Maintain scene manifest: id, location metadata, era/fidelity, connections, scene loader, fallback poster/content, estimated cost, camera entry/exit markers, accessible controls, optional audio layers, asset hash/source/license and responsive quality budgets. Content entities: player, manager, team/era, season, event, match, trophy, exhibit, location, media with canonical IDs and relations. Media: creator, source URL, evidence, permissions, attribution, usage scope, expiration, dates, file size/hash. All counts/current records verified at publishing; never copy official pages verbatim. Use original prose, cite references. Content must be clear even with no image/3D asset. Example sources for later research (not rights grants): official FC Barcelona museum and tour pages, official honours/legendary-player archive, official historical archive and stadium facilities. Check latest official sources and primary references rather than trusting cached numbers or images. No real ticket commerce in initial release.

## 8. Performance, accessibility and release

- Initial home must not fetch Three.js, GLBs or audio. SSR/HTML, responsive images, optimized poster or optional lazy video. Target good Core Web Vitals (LCP 2.5s or less, INP 200ms or less, CLS 0.1 or less at 75th percentile where measurable); validate rather than claim before testing.
- Scene assets independently budgeted; current default GLBs ~2.5MB is a baseline, not a requirement for an entire new environment. Track bytes per scene, decode memory, GPU resources and triangles/draw calls, cap imported images/geometry; preserve abort, error recovery, bounded cache, disposal. Progressive quality and adaptive LOD; benchmark actual devices, reduced motion and context loss. Existing stable 30fps capped benchmark is a target for complex scenes, not all devices.
- Responsive at 320/375/390, tablet, desktop/wide. Native scrolling and accessible menus, semantic landmarks, skip links, accessible focus/keyboard, contrast, text alternatives, reduced-motion defaults and explicit controls. Never make 3D a prerequisite to reading content or completing tour. Ensure touch, back/forward, deep links, reload, exit/resume and map work. Test automated routes/accessibility, static fallback, real Chrome/Safari/Firefox/mobile, battery/thermal and scene switching resource growth. No automatic playback; preserve mute/volume choices.
- Security/privacy: same-origin or approved CDN, allow-list formats/origins, validate decoders with precise limits, no hidden private data/media or credentials in bundles/public files. Minimal analytics with consent where required. Independent fan-project statement, no confusing affiliation or unapproved marks. Before public deploy obtain rights for architecture assets, images, likenesses, footage, marks, underlying music and recordings as applicable. Review credits/provenance, factual accuracy, error handling, SEO and link integrity. Do not claim legal compliance or data accuracy until reviewed.

## 9. Milestone roadmap (do not build all at once)

| Milestone | Deliverable | Exit criteria |
|---|---|---|
| 01 | Experience strategy, IA and wireframes | Approved routes, navigation desktop/mobile, user flows, core templates, content model, scene boundaries, release gates |
| 02 | Identity, design system, front door | Approved original art direction and design tokens, homepage and shell responsive/accessible with HTML fallback |
| 03 | Editorial architecture | Explore, legacy, archive, matchday and about shells; seeded verified content, real navigation and canonical links |
| 04 | Extract existing stadium | New repo, controlled migration, preserved IDs and rendering invariants, tests and benchmark parity; old branch intact |
| 05 | Spatial scene framework | Guided/free modes, location registry, map, route transitions, abort/loading/error/back/exit, fallback |
| 06 | Dressing room, tunnel, pitchside | Original reference-led interior models, local material/light/audio approval and connected route |
| 07 | Concourse, exterior, press/media | Navigable connected locations, honest fidelity labels, device QA |
| 08 | Virtual museum | Shared exhibit entities, 3D gallery, static detail pages, object inspect, provenance |
| 09 | Legacy and archive | Legends, honours, eras, kits, match context, La Masia, women's/other sports; curated verified content |
| 10 | Signature matchday | Cinematic optional sequence connected to stadium; authorized audio only; reduced-mode alternative |
| 11 | Asset realism, optimization, accessibility | Quality review from all viewpoints; device performance/thermal, touch/keyboard/error fallback, asset and rights gates |
| 12 | Release candidate | Build, tests, independent identity/credits, user approval, production deploy only when explicitly requested |

Optional expansions only after core: deeper historic stadium recreations, interactive tactical explainers, tour passport/favourites, photography, additional localized languages, extended content. Prioritize complete, cohesive high-quality slices over a huge unfinished scope.

## 10. First task in the next chat — EXACTLY what to do

1. Confirm current working directory/branch and status WITHOUT changing it; read CONTEXT.md, last stadium milestone and this brief. Protect current uncommitted work. Review the demo as needed to understand its existing UX and constraints. If the new project directory is not accessible, ask which workspace to use rather than writing outside the authorized project.
2. Review SITEMAP.md and WIREFRAMES.html. Refine the IA; give explicit desktop/mobile header, page types, entry/exit flows, shortest paths to primary tasks and one source of truth for historical data.
3. Produce/iterate the low-fidelity wireframes: home desktop/mobile, Explore/map, location detail, Legacy article/player, Archive list/detail, tour route picker and immersive desktop/mobile shell. Label hierarchy and interactions. Make actual destination/state clear; visual references should be researched on official and appropriate design sources only if needed. Do not copy them.
4. Provide a scene manifest/route schema, content relationship plan, asset/provenance checklist and a migration strategy including risks and preserving seat functionality. Give realistic first release scope vs deferred features, and testable acceptance criteria.
5. Ask me to approve the architecture, working name/identity and first build scope before starting Milestone 02 or creating the new repo. Do not assume permission to commit, deploy, purchase assets, copy user audio into public files, or imply legal/official rights.

Start by summarizing the existing foundation and showing the proposed final visitor journey. Think like a senior product designer and senior design engineer. I want a genuinely premium, original, well-organized site, not a rush of disconnected animations. Work methodically, report uncertainties honestly, show meaningful progress, verify actual results, and keep a concise handoff record at every milestone.

---
