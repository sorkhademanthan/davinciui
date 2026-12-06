# Agent Context

> Shared handoff file. **Any agent starting work in this repo must read this first**
> and update it before pausing/handing off. Keep it current and factual.

## How to use this file

- Before starting a task, add an entry under **Active task** with goal, plan, and files touched.
- While working, record decisions, blockers, and exact commands used.
- Before handing off/pausing, update **Status**, **Next steps**, and **Open questions**.
- Do not delete history; move completed work to **Completed / verified**.

---

## Repo snapshot

- Project: DavinciUI monorepo (Next.js app `apps/web`, component lib `packages/ui`, registry in `apps/web/registry/index.ts` + `apps/web/public/r/*`).
- Branch: `main`
- HEAD: latest commit on `main` (see `git log -1`); SEO Phase 3 + Performance steps 0–4 committed and pushed in `fdc0efa..HEAD`.
- Working tree: clean. Repo is **public**.
- Package manager: pnpm (`packageManager: pnpm@10.4.1`); stale `bun.lock` was removed in Day 1.
- Local artifacts: `tmp/` is gitignored (preview screenshots/logs); `.next/` gitignored.

## Active task

- **Component detail header: match gallery typography/spacing — 2026-12-07 — DONE / verified locally; uncommitted.**
  - Request: individual component docs (`/experience/components/[slug]`) should share the `/experience/components` listing page's visual language (breadcrumb position, title scale/weight, description style, spacing, alignment) without changing the docs structure.
  - Root cause: `DocsPageLayout` header used a hero scale — container `px-4 py-6 sm:px-6 md:py-8 lg:px-8 lg:py-10`, breadcrumb `mb-5`, `<h1>` `text-3xl sm:text-4xl`, description `mt-3 max-w-2xl text-[15px] leading-7`. Gallery uses `px-6 py-6 lg:px-8`, breadcrumb `mb-4`, `<h1>` `text-2xl font-semibold tracking-tight`, description `mt-1 text-sm text-muted-foreground`.
  - Fix (`components/docs-page-layout.tsx`, shared by `/docs/components/*` + `/experience/components/*`): container → `max-w-[1200px] px-6 py-6 lg:px-8`; breadcrumb `mb-4`; h1 → `text-2xl font-semibold tracking-tight`; description → `mt-1 text-sm text-muted-foreground`. Prev/next pagination moved to `sm:absolute right-0 top-0` (inside a `relative sm:block` wrapper, title `sm:pr-20`) so it no longer adds 6px to the title→description gap; on mobile it stays in a `flex-col gap-4` row below the title.
  - Verified Playwright 1440/1280/1024/768/390: breadcrumb (12px/400/x252/y96), h1 (24px/600/lh30/ls-0.6), description (14px/400/lh20) and title→description y (162/delta 34) now byte-identical to the gallery; left alignment `x252`; `hOverflow 0`; no page errors; docs component pages inherit the same header without overflow; pagination visible, no overlap for long titles (`pr-20` reserve). Screenshots `/tmp/dv-gallery-header-1440.png`, `/tmp/dv-spiral-header-1440.png`, `/tmp/dv-cinematic-header-1440.png`, `/tmp/dv-spiral-390.png`. ESLint + `tsc` clean (only the known stale `water-reflection-carousel` `.next/types` errors).
  - Follow-up: description re-capped at `max-w-2xl` (672px) — left edge stays `x252`, right edge moves in to `x924`, so long descriptions (e.g. Text Video Mask) wrap to 3 lines while font stays 14px. Verified 3 lines at 1440/1024, spiral 2 lines, no overflow; screenshot `/tmp/dv-tvm-desc-3lines.png`.
  - Follow-up 2: description font restored to the pre-unification `text-[15px] leading-7` (keeping `max-w-2xl`, `mt-1`, left `x252`); spirals/text-video-mask now 3 lines at 1440/1024, font 15px, breadcrumb unchanged (`Home Components Premium Components Spiral Media Gallery`), no overflow. Screenshot `/tmp/dv-spiral-desc-bigger.png`.

- **Experience component pages: left sidebar couldn't scroll — 2026-12-07 — DONE / verified locally; uncommitted.**
  - Symptom: on `/experience/components/[slug]`, the left component rail would not scroll with the wheel/trackpad (worked on direct load sometimes, dead after clicking a card from the gallery).
  - Root cause: `ComponentDetailShell` put `<ExperienceSidebarNav />` (which manages its own scroll area: `flex flex-1 flex-col overflow-hidden` → inner `flex-1 overflow-y-auto`) inside a **nested** `h-full overflow-y-auto` wrapper. The nav's inner scroller got `height:auto` (so it never scrolled) and the outer wrapper scrolled instead; wheel handling was flaky/racey. The gallery wraps the same nav perfectly: `aside` is `flex flex-col overflow-hidden`.
  - Fix (`apps/web/components/component-detail-shell.tsx`, left rail only): wrapper class `h-full overflow-y-auto px-2 py-6 …` → `flex h-full min-h-0 flex-col overflow-y-auto`, so the nav's own inner div is the single scroller (matches the gallery).
  - Verified (Playwright/Chrome 1280/1440/1920, direct load + SPA nav from `/experience/components`, `/docs/components/spiral-media-gallery` unaffected): left rail scrolls down and back up at every position, `hOverflow 0`, 0 page errors; screenshots `/tmp/dv-sidebar-fixed{,-rail}.png`. ESLint clean on the file. `tsc --noEmit` still reports only pre-existing stale `.next/types` errors for `water-reflection-carousel` (route exists only on `3d-reflection-carousel`; not caused by this change).
  - Follow-up same day (layout shift + breadcrumb): comparing live `/experience/components` vs `/experience/components/text-video-mask`, the sidebar nav was offset (`x10,y169` vs `x18,y193`) because the shell wrapper added `px-2 py-6`, and the two rails differed in tokens/breakpoint (`md`/`100vh`/`border-border/40`/`bg-white dark:bg-[#0a0a0a]` gallery vs `lg`/`100svh`/`border-border/60`/`bg-background` detail). Also the desktop breadcrumb was hardcoded `Home > Docs > Components > …` on the experience route.
    - `experience-chrome.tsx` (gallery): breakpoint `md` → `lg`, tokens aligned to the detail rail (`100svh`, `border-border/60`, `bg-background`, `shrink-0`), main `bg-background`. Now <1024 both pages have no left rail (content full width); ≥1024 both rails are pixel-identical (`w220 x0 top72`, nav `x10 y169`) — no shift.
    - New `components/component-breadcrumbs.tsx` (client, uses `usePathname`): experience trail `Home > Components > [category] > title` (category plain text), docs trail unchanged incl. category hub link. `docs-page-layout.tsx` now renders it (dropped the hardcoded `Breadcrumbs` + `getCategoryHubPath` import). SSR HTML already correct (no hydration flash).
    - Verified Playwright 768/900/1024/1440: gallery/detail rails match or are both absent; experience crumb `Home Components Text Animations Text Video Mask`, docs crumb still `Home Docs …`; `hOverflow 0`; sidebar scroll still works down+up direct & SPA at 1024/1440; ESLint clean; `tsc` no new errors. Screenshots `/tmp/dv-detail-aligned.png`, `/tmp/dv-gallery-900.png`.

- **Vercel cost/CPU fix: stop sitewide 5-min ISR — 2026-12-05 — DONE / verified locally; uncommitted.**
  - Symptom: 30-day Hobby usage showed **Fluid Active CPU 2h17m/4h (57%)**, **ISR Writes 92K/200K (46%)**, Fast Origin Transfer 4.3/10 GB — despite only 165K CDN requests.
  - Root cause: `getHomePreviewMedia()` (a Contentful `fetch` with `next.revalidate: 300`) is called in the **root layout** (`app/layout.tsx:155`). Because a layout fetch sets the revalidate floor for every route, **412 of 417 prerendered routes had `initialRevalidateSeconds: 300`** (build showed `5m` on every page). That forced constant regeneration → ISR writes + server-render CPU + origin transfer. The provider is genuinely needed on home, gallery and the floating docs sidebar, so it stays in the root layout.
  - Fix (2 lines): `apps/web/lib/contentful.ts` fetch `revalidate: 300 → 86400` (daily); `apps/web/app/page.tsx` `revalidate: 300 → 86400` (was a redundant 5-min override). Prerender manifest now: `{ '86400': 412, false: 5 }`; build route table shows `1d` (was `5m`).
  - Verified: production build green; `tsc --noEmit` + ESLint clean; perf budgets unchanged (341/363/366 KB JS); E2E **18/18**. Live metrics will only reflect this after commit+deploy.
  - Follow-up if more headroom is needed: move the Contentful fetch out of the root layout into only the routes that consume it (home/gallery/docs shell), or switch to `force-cache` + a Contentful webhook → `revalidateTag` for fully static pages. Not needed for launch.

- **Home showcase: swap “Text video mask” card → Circular Gallery — 2026-12-03 — DONE / verified locally; uncommitted.**
  - Request interpretation: the landing-page showcase (“all components”) card, not the gallery “All” tab (Circular Gallery is already featured there).
  - `apps/web/components/landing/home-page-client.tsx`: replaced the `TextVideoMaskPlayground` lazy import with `CircularGalleryCardPreview`; the second-row `lg:col-span-4` card now links to `/experience/components/circular-gallery` (title "Circular Gallery", blurb "Cinematic 3D carousel of orbiting media panels", tag "Gallery"). Grid order/sizes unchanged.
  - Verified: `tsc --noEmit` + ESLint clean; production build green; Playwright 1440 — 1 circular-gallery card, 0 text-video-mask links on `/`, preview renders, 0 page errors, 0 horizontal overflow. Screenshot `/tmp/dv-circular-home.png`.
  - Committed `691e013` and deployed `davinciui-h51vyk8lq` (READY, aliased to www). Live home confirmed: Circular Gallery card present, Text Video Mask link gone.

- **Gallery “All” tab reorder — 2026-12-03 — DONE locally; deliberately NOT deployed (user asked to hold).**
  - `apps/web/registry/index.ts` `FEATURED_SLUGS`: (1) swapped Text Video Mask ↔ Circular Gallery (user clarified the gallery, not just the home card); (2) swapped Arcwave Carousel ↔ Streamline Carousel; (3) swapped grid rows 3 ↔ 4; (4) swapped Depth Carousel 3D ↔ Circular Gallery; (5) swapped Streamline Carousel ↔ Lens Drift Grid; (6) swapped Curved Inline Type ↔ Wavy Flow Carousel; (7) added GSAP Text + Pixel Flow after `spectra-noise`; (8) moved Glitch Liquid Text + GSAP Text + Pixel Flow up into one row after `ink-flow`; (9) moved the 9-card block (Magic Cursor Pro, Shader Text, Staircase Preloader, Glass Scene Dock, Character Field, Circle Cursor, Fluid Particle Text, Geometric Preloader, Nudge Button) down one row; (10) moved the trio much higher — directly below the CMS Media Bento / Neon Mesh BG / Shake Text row — trio now `18–20`, 9-block `49–57`; (11) swapped Glitch Liquid Text ↔ Wavy Flow Carousel; (12) swapped Ambient Strip ↔ Silk Aurora; (13) swapped CMS Media Bento ↔ Arcwave Carousel. Shared `sortByFeatured`, so this affects the gallery All + category ordering (and docs/sidebar order).
  - Local All tab rows: 1 spiral / text-video-mask / focus; 2 depth / lens / cms-media-bento; 3 circular / streamline / cinematic; 4 curved-inline-type / silk-aurora / arc-carousel; 5 curve-wall / glitch-liquid-text / infinite-image-gallery; 6 arcwave-carousel / neon-mesh-bg / shake-text; 7 wavy-flow-carousel / gsap-text / pixel-flow; 8 pixel-preloader / crumpled-paper-reveal / hover-cards; 9 ambient-strip / rolling-text / orbit-spiral-gallery; …; 17 magic-cursor-pro / shader-text / staircase-preloader; 18 glass-scene-dock / character-field / circle-cursor; 19 fluid-particle-text / geometric-preloader / nudge-button; 20 spectra-noise / elastic-blob-cursor / …; …; `3d-flow-gallery`, `stacked-scroll-gallery` at the tail.
  - Verified: `tsc --noEmit` clean; production build green; local `next start` on :3100 confirms the order in `/experience/components` All tab. No commit/push/deploy.
  - Note: the home showcase card remains Circular Gallery (committed/deployed `691e013`, from the earlier request); the gallery swap above is independent.

- **Launch-day request reduction: disable per-visit route prefetching — 2026-12-03 — DONE / verified locally + production; committed + deployed.**
  - Motivation: on Vercel Hobby the binding limit is **CDN requests (1M/mo)**, not bandwidth. Fresh-visit profiling (`tmp/dv-req-breakdown.mjs`) showed `/experience/components` at **190 same-origin requests / 4.5 MB**, of which **68 were `<Link>` RSC prefetches** (`?_rsc=…`, 1.85 MB) plus the ~87 JS chunks those prefetches dragged in.
  - Fix: added `prefetch={false}` to high-fan-out nav links — gallery cards (`components-gallery-client.tsx`), experience sidebar (`experience-sidebar-nav.tsx`), docs sidebar/header/mobile nav, site header (desktop + mobile), breadcrumbs, related-component chips, detail-shell breadcrumb. Normal navigation still fetches on click; only speculative prefetch is suppressed.
  - Measured fresh visits (prod build, system Chrome, 1440): `/` **77→54**; `/experience/components` **190→54 requests, 4.51→1.69 MB, scripts 87→22, RSC 68→1**; `/docs/components/button` **118→69**; `/docs` **111→43**. `tsc --noEmit` + ESLint clean; production build green.
  - Shipped in 5 commits (`31ccc8b..11364e9`) pushed to `main`; Vercel production deployment `davinciui-n38qh2z8e` READY and aliased to `www.davinciui.com`/`davinciui.com`. Live fresh-visit check: `/` 56, `/experience/components` 56 (RSC 1), `/docs` 45 requests.
  - Follow-up (2026-12-03, committed `bc9b839..040b03d`, deployed `davinciui-9sgvxbtwv` READY + aliased): removed the last home route prefetch (`prefetch={false}` on landing hero/FAQ links) → home **54→48 local / 50 live requests, RSC 3→0**; added a 256-entry in-instance LRU to `/api/docs/source` so repeat highlights reuse HTML (local warm second POST **25.8 ms → 1.4 ms**, identical output; production second POST 1.55 s → 1.36 s, cold-start dominated) to protect the 4 CPU-hr Hobby allowance. `tsc --noEmit` + ESLint clean; local prod build green. Live: `/experience/components` 67 req (RSC 1), `/docs` 45 req (RSC 9); `/`, `/docs`, gallery, `/docs/components/button`, `/about`, `/sitemap.xml` all 200.
  - Next: still recommend Vercel Pro for the launch month (removes the 503 `DEPLOYMENT_PAUSED` risk) or a Cloudflare proxy if staying on Hobby. Remaining headroom: home ≈18.5k pageviews, gallery ≈18.5k, docs ≈23–90k per 1M requests.

- **Dependency audit cleared — 2026-12-02 — DONE / verified locally; committing.**
  - `pnpm audit` (full tree) was down to 16 high + 1 moderate, all transitive `tar@7.5.24` from `@tailwindcss/oxide@4.1.11`. Upgraded `tailwindcss` + `@tailwindcss/postcss` `4.1.x → 4.3.5` in `apps/web` and `packages/ui`; oxide 4.3.5 no longer depends on `tar`.
  - Verified `pnpm audit` → **0 vulnerabilities**, production web build green, and `PLAYWRIGHT_CHANNEL=chrome pnpm test:e2e` → 18/18.

- **Branch protection for `main` — 2026-12-02 — DONE.**
  - Enabled GitHub branch protection: required status checks `verify` (CI) and `validate-registry` (Validate Registry), strict up-to-date branch, conversation resolution required, force pushes and deletions blocked.
  - PR reviews are intentionally **not** required, preserving the current direct-to-main workflow; `enforce_admins` is off. Note: required checks gate PR merges only — direct pushes by admins can still bypass them. Switch on required PRs if that should be hard-enforced.

- **P0 E2E + accessibility suite green — 2026-12-02 — DONE / verified locally + CI; committed.**
  - Goal: replace the failing first E2E run with a reliable Playwright suite (18 tests) that can gate CI alongside the existing typecheck/lint/validators/build/perf budgets.
  - `playwright.config.ts`: local runs use system Chrome via `PLAYWRIGHT_CHANNEL=chrome`; video recording now `off` locally (CI keeps `retain-on-failure`) so local runs do not require Playwright's bundled ffmpeg; webserver stays `pnpm --filter web exec next start -p 3100`, with existing-server reuse locally.
  - Fixed real a11y findings the suite surfaced: command-search triggers now include the visible shortcut in their accessible name (`Open search ⌘ K` / `Search documentation ⌘ K`, docs visible label changed from `Search...`); experience sidebar subgroup headings `text-zinc-500 dark:text-zinc-400`; sidebar `⌘K` chips `dark:text-zinc-400`. `turbo.json` `globalEnv` now declares `CI`, `PLAYWRIGHT_BASE_URL`, `PLAYWRIGHT_CHANNEL` (clears turbo lint warnings).
  - Test fixes: fullscreen collapse closes via `Escape` (sticky header intercepted pointer clicks); gallery “Basic” assertion scoped to `main` (sidebar has a same-named toggle); a11y scans wait 1.5 s for entrance animations to settle before axe (animation opacity was producing false contrast failures on the home cards).
  - Verified: `pnpm --filter web build` green; `PLAYWRIGHT_CHANNEL=chrome pnpm test:e2e` → **18/18 passed** (9.4 s); `pnpm --filter web typecheck` clean; ESLint clean on all touched web files and on `e2e/` + `playwright.config.ts`; docs search trigger fits at 768–1280 with 0 overflow.
  - CI already runs E2E after the build/perf-budget steps and installs bundled chromium; no further CI change needed.
  - Follow-ups after the first push: `pnpm.overrides` now pins `cross-spawn@7.1.2` (clears GHSA-ghv9-86vm-4v8m flagged by `pnpm audit --prod`); Playwright upgraded `1.57.0 → 1.65.2` because 1.57 cannot install browser deps on the current `ubuntu-26.04` runner; gallery E2E now polls until more than 10 cards exist (first CI attempt sampled before client render, causing one retry).
  - Production was intentionally **not redeployed**: `apps/web/vercel.json` adds an `ignoreCommand` that skips builds whose commit message contains `[vercel skip]`, and the follow-up commits use it. GitHub CI is green (**18/18 E2E**).

- **Fluid Particle Text: slightly smaller inline preview — 2026-12-02 — DONE / verified locally; uncommitted.**
  - Request: reduce the size of the Fluid Particle Text component a little bit on the docs/experience page.
  - `apps/web/components/docs/previews/fluid-particle-text-playground.tsx`: normal-mode explicit `padding` raised `0.08 → 0.11` (fullscreen stays `0.2`). Only the main live preview changes; the hardcoded Outline/Solid examples and the component defaults are untouched.
  - Verified with Playwright (system Chrome, 1440×900): normal glyph-width ratio `0.840 → 0.780`; expanded unchanged at `0.600`; screenshot inspected; 0 page errors; `tsc --noEmit` + ESLint clean.

- **Landing page reload: remove above-fold entrance jank — 2026-12-02 — DONE / verified locally; uncommitted.**
  - Bug: on reload the hero H1/lead/buttons were server-painted with leftover Framer Motion `y: 30/20` offsets, then jumped up ~0.5–0.7 s later after hydration+dram delays (the earlier SEO pass had already removed their opacity fade, leaving a bare slide). The first showcase row was also half-hidden at paint (Cinematic static, GSAP + Neon Mesh still `initial="hidden"`), so cards popped in.
  - Fix in `apps/web/components/landing/home-page-client.tsx`: hero `<motion.h1>`/`<motion.p>`/button wrapper converted to plain elements (no transform at paint; removed the now-unused `useHydratedReducedMotion` import/`reduceMotion`); the GSAP Text and Neon Mesh BG first-row wrappers converted from `motion.div variants={cardVariants}` to plain `div`. Below-fold cards keep the `whileInView` reveal. The hero atmosphere reveal is unchanged.
  - Verified with Playwright (system Chrome, 1440×1080 + 390×844) after reload: H1/lead/buttons have `transform: none` and the first three showcase cards are `opacity: 1` at the first sampled frame (~0.7 s, no earlier hydration movement); 0 page errors, 0 horizontal overflow. `tsc --noEmit` + ESLint clean.

- **Hide “About” from the navbar (keep the page for SEO) — 2026-12-02 — DONE / verified locally; uncommitted.**
  - Request: the About route should not appear in the navbar; keep the `/about` page live for E-E-A-T/SEO.
  - Removed the About item from `SITE_NAV_ITEMS` in `apps/web/lib/site-nav.ts` (drives the docs header primary nav + docs mobile nav) and from the explicit `navItems` array in `apps/web/components/site-header.tsx` (desktop + mobile landing navbar).
  - Left `/about` routable, sitemapped, and reachable from the doc byline (“Manthan Sorkhade”) and the footer; the route metadata/schema is unchanged.
  - Verified with Playwright (1440×900 + 390×844): 0 About links in the home/site header and docs header; `/about` still returns 200 with its H1; `tsc --noEmit` + ESLint clean.

- **Components gallery header: search beside intro, pills below — 2026-12-02 — DONE / verified locally; uncommitted.**
  - Request: remove the extra vertical space between the “Components” intro text and the filter pills, put the search bar on the same horizontal line as the text, and keep the pills directly below.
  - `apps/web/app/experience/components/page.tsx`: the H1 + intro are now passed as a `header` prop into the gallery client (still server-rendered: built HTML has exactly 1 `<h1>` and the intro copy, so the `useSearchParams` Suspense bailout does not drop them); container is now `py-6` and owns the max width/padding.
  - `apps/web/app/experience/components/components-gallery-client.tsx`: search state (`q`) moved up into the default export, which renders the header + search in one row (`flex-col` → `sm:flex-row sm:items-start sm:justify-between`, search `sm:w-64`); the Suspense boundary now only wraps the filtered grid and receives `q` as a prop. Removed the old right-aligned search row and the extra top padding; pills sit `mt-4` under the header row.
  - Verified with Playwright (system Chrome, 1440×900 and 390×844): desktop search top aligns with the H1 (`input.y === h1.y`, search right-aligned), intro-to-pills gap is 16 px, mobile stacks text → search → pills; search filters correctly (65 → 5 cards for “focus”); 0 horizontal overflow, 0 page errors. Screenshots inspected. `tsc --noEmit` + ESLint clean.

- **Component docs: remove byline/“Part of” + fix Fluid Particle Text page font — 2026-12-02 — DONE / verified locally; uncommitted.**
  - Request: remove the “By Manthan Sorkhade · Updated <date>” byline and the “Part of <category>” line from all component pages, and fix the inconsistent typography on the Fluid Particle Text page.
  - `apps/web/components/docs-page-layout.tsx`: removed `<DocByline>`, the `Part of {category}` block, and the now-unused `DocByline` / `next/link` imports. Breadcrumbs (which still surface the category) are untouched. Scope is component pages only via `DocsPageLayout`; prose docs/foundations/`/about` keep their bylines.
  - Font inconsistency root cause: `apps/web/components/docs/fluid-particle-text.tsx` wrapped the entire `<DocsPageLayout>` in `<div className={archivoNarrow.className}>`, so the title, description and body rendered in Archivo Narrow on that page only. Removed the wrapper div and passed `className={archivoNarrow.className}` to `<FluidParticleTextPlayground />` instead (the canvas already gets the family via `extraProps.fontFamily`).
  - Verified with Playwright (system Chrome, 1440×900): breadcrumb → title → description → “Copy as Markdown” header is clean, no byline/Part-of (“By Manthan”/“Updated”/“Part of” 0 matches); h1/body font = `fontSans, "fontSans Fallback"`; fluid preview normal glyph-width ratio `0.840` and expanded `0.600` unchanged (font wrapper change did not alter the stage); 0 page errors. Screenshot inspected at 1440×900.
  - ESLint clean on touched files; `apps/web npx tsc --noEmit` clean. `apps/web/next-env.d.ts` has a pre-existing unrelated modification.

- **Fluid Particle Text fullscreen size reduction — 2026-12-02 — DONE / verified locally; uncommitted.**
  - Bug: on `/experience/components/fluid-particle-text`, `fitMode="fit"` scaled `INK` to fill the whole expanded fullscreen pane (glyph width ~84% of stage), unlike the calmer on-page preview.
  - Fix: added `PreviewFullscreenContext` + `usePreviewFullscreen()` to `apps/web/components/docs-preview-wrapper.tsx` (provider value = `isExpanded`). `apps/web/components/docs/previews/fluid-particle-text-playground.tsx` now wraps the generated preview, reads the hook, and passes `padding: 0.2` in fullscreen vs `0.08` normally (explicit prop wins over the showcase preset). Public export shape preserved (`FluidParticleTextPlayground`, `FluidParticleTextPersonalizePanel`).
  - Verified with Playwright (system Chrome) at 1440×900, 1920×1080, 1024×768, 390×844: normal glyph-width ratio `~0.84` unchanged; expanded now `0.60` at every size (was `~0.84`); 0 page errors; web ESLint clean; `npx tsc --noEmit` clean.

- **Glitch Liquid Text fullscreen vertical centering — 2026-12-02 — DONE / verified locally; uncommitted.**
  - Bug: in expanded fullscreen the type sat in the upper half. Two root causes: (1) the docs preview stage wrapper in `apps/web/components/docs/glitch-liquid-text.tsx` used `flex-1` inside a non-flex keyed wrapper, so the `min-h-[560px]` stage rendered at its minimum height anchored to the top instead of filling the pane; (2) even with the host centered, glyph ink sat ~39 px above center because `renderTextCanvas` used `textBaseline="middle"`, which centers the line/em box rather than uppercase cap ink.
  - Fix: preview `<div>` changed from `relative flex min-h-[560px] w-full flex-1 ...` to `relative flex h-full min-h-[560px] w-full ...`. `packages/ui/src/components/glitch-liquid-text.tsx` `renderTextCanvas` now measures per-line `actualBoundingBoxAscent/Descent`, sizes the texture to the measured ink box (+ symmetric padding), draws with `textBaseline="alphabetic"`, and shifts baselines so the ink box is centered; registry regenerated (`node scripts/generate-registry.js glitch-liquid-text`).
  - Verified with Playwright (system Chrome) on `/docs/components/glitch-liquid-text`: expand at 1440×900, 1920×1080, 1024×768, 390×844 → screenshot glyph-ink bbox center vs host center delta ≤1 px vertically and 0 px horizontally every size; host center vs preview viewport center 0 px; 0 page errors; UI + web ESLint clean; `apps/web npx tsc --noEmit` clean.

- **Full Google Search visibility / SEO architecture audit + implementation — 2026-11-30 — DONE / verified locally; uncommitted.**
  - Audit findings (before changes): strong metadata/canonicals/robots/sitemap already from Phases 1–3, but (1) `/experience/components` had no SSR H1 or copy (`useSearchParams` CSR bailout), (2) homepage had only one H1 + FAQ H2 and almost no explanatory text in initial HTML, (3) sitewide + page-level JSON-LD duplicated Organization/WebSite/Person/SoftwareSourceCode with no `@id`, (4) sitemap omitted `lastmod` despite real git-derived dates, (5) About/Sitemap lacked OG images, (6) block detail pages lacked H1/schema, (7) visible breadcrumbs missing on docs component/category/guide pages, (8) category hubs underlinked and "Premium Components Components" H1, (9) footer lacked Install/Theming/Guides/categories, (10) `datePublished` declared but unused, (11) no GSC verification token.
  - Implemented: `apps/web/lib/seo.ts` `schemaIds` anchors; `components/seo/json-ld.tsx` stable `@id`s, WebSite `alternateName: ["Da Vinci UI"]`, Organization publisher, Person portfolio; `breadcrumb-json-ld.tsx` and `docs-component-page.tsx` reference shared entities; `about/page.tsx` mainEntity ref + OG image; `site.ts` author.portfolio.
  - Sitemap: `lib/sitemap-entries.ts` now attaches genuine `lastmod` from `getComponentUpdatedAt`/`getRouteUpdatedAt`/`getCategoryUpdatedAt`; `app/sitemap.xml/route.ts` emits `<lastmod>` (185/197 URLs; blocks and pages without a real date omitted). About + Sitemap OG/Twitter images added with `og:site_name`.
  - Content/architecture: server-rendered H1 + intro + breadcrumb in `app/experience/components/page.tsx` (client duplicate removed); static H2/paragraph + docs/install/category links on homepage; visible breadcrumbs on docs component pages, category hubs, MDX guides, gallery; footer gains Installation, Component categories, Theming, Guides; category hub titles/H1 fixed (`Premium Components`, not duplicated); `blocks/[category]/[name]` H1 + description + BreadcrumbJsonLd; guides index links the 3 new guides; removed duplicate `DavinciUI` keyword and unused `datePublished` prop.
  - Follow-up at user request: removed the static "Free, animated React components you own" H2/paragraph/link block from `home-page-client.tsx` above the showcase so the hero is exactly as before; homepage metadata/canonical/OG unchanged. Built HTML confirms 0 occurrences.
  - Canonical host note: user brief says `https://davinciui.com`, but live `https://davinciui.com` 308-redirects to `https://www.davinciui.com`; kept `siteConfig.url = https://www.davinciui.com` so canonicals/sitemap match the actually served host. `davinciui.com` remains the public registry alias.
  - Verified after clean prod build: 197 sitemap URLs all 200, 0 noindex, 0 duplicate titles/descriptions among sitemap pages, 0 missing H1/description, 0 LD parse errors, 185 `lastmod`, og:image/twitter/og:site_name on all important pages; 356 unique internal links checked with 0 broken; Lighthouse SEO 100 on home and gallery; production build, typecheck, `pnpm lint`, validators, asset + perf budgets all green.
  - Remaining external: GSC verification token not configured; sitemap submission, URL inspection and indexing requests are manual; Rich Results Test / live PageSpeed Insights must be run against the deployed URL after commit+deploy.
  - Not committed (user hasn't asked).

- **README: replace stale Componentry banner — 2026-11-30 — DONE locally; uncommitted.**
  - The README text was already DavinciUI-branded, but `docs/assets/banner.png` was an old COMPONENTRY screenshot (logo + `@componentry/magnetic-dock` command) rendered at the top of the GitHub README.
  - Replaced it with a 1920×1080 screenshot of the current DavinciUI production homepage (captured via Playwright/system Chrome from `https://www.davinciui.com/`), backed up the old image at `/tmp/dv-banner-old.png`, and switched README doc links to the canonical `https://www.davinciui.com` host.
  - Verified zero `componentry` matches in `README.md` / `docs/README.md`, `pnpm check:assets` green. GitHub needs a commit+push of `README.md` and `docs/assets/banner.png` to show the change — not done (user hasn't asked).
  - Follow-up: unified the License / GitHub stars / Twitter badges with `for-the-badge` shields.io URLs and fixed the Star History Chart — `star-history.dera.page/svg` returns 404, replaced with `https://api.star-history.com/svg` (light + dark variants) and links to `https://star-history.com`. All five image URLs verified 200.

- **Experience spiral: proper LCP/JS fix — 2026-11-30 — DONE / verified locally; uncommitted.**
  - Goal: attack the actual lab LCP causes on `/experience/components/spiral-media-gallery` (873 ms image load delay, 183 KB unused Three.js JS, oversized images), not cosmetic tweaks.
  - `packages/ui/src/components/spiral-media-gallery.tsx`: added `imageSrcSet`, `imageSizes`, `priorityCount` props; first card is now `loading="eager" fetchPriority="high"`, rest stay lazy. New shared plain module `apps/web/lib/spiral-media-images.ts` holds the preview image list + srcset/sizes helpers (importing a constant from the `"use client"` UI module into server code fails at prerender). Five `-480.webp` variants (~41 KB total) added; `apps/web/components/docs/previews/playgrounds/spiral-media-gallery.tsx` sets `priorityCount: 1` and responsive srcset.
  - `apps/web/components/docs/spiral-media-gallery.tsx`: `ReactDOM.preload` for the first LCP image with matching `imageSrcSet`/`imageSizes` and `fetchPriority="high"` — emitted in prerendered HTML. Registry regenerated (`node scripts/generate-registry.js spiral-media-gallery`).
  - Three.js: CDP showed the WebGL chunks were pulled in by Next prefetching `/experience/components/circular-gallery`, whose docs page imported `CircularGallery` (Three.js) directly. New client wrapper `components/docs/previews/circular-gallery-preview.tsx` dynamically imports it, and the gallery client now dynamically imports `ComponentCardLivePreview`. CDP now shows **0** Three.js chunk requests on the spiral page.
  - Local `pnpm perf:audit` baseline → after: experience **76 → 81** perf, LCP **7.7 s → 5.0 s**, **1201 → 872 KB**, 84 → 74 requests, TBT 0; `lcp-discovery-insight` now passes all three checks (high priority, discoverable, eager). Docs button 98, home 87 unaffected.
  - Remaining lab cost is render-blocking global CSS (~600 ms) and hydration under 4× CPU throttling; real-browser LCP is ~456 ms. Production numbers require deploy to re-measure. Playwright (412/1440): 27 images loaded with 0 broken, all using 480px variants, 0 overflow, 0 page errors; circular-gallery canvas still mounts; screenshots unchanged.
  - Not committed (user hasn't asked).

- **Remove Scroll Media Expand from the component library — 2026-11-30 — DONE / verified; uncommitted.**
  - Goal: fully remove the `scroll-media-expand` component (not just hide it) with no dangling references.
  - Deleted: `packages/ui/src/components/scroll-media-expand.tsx`, the `/demo/scroll-media-expand` route, `components/docs/scroll-media-expand.tsx`, the split playground, card + interactive previews, and `public/r/scroll-media-expand.json`. Removed the legacy block from `previews/iframe-playgrounds.tsx`.
  - Removed all wiring: registry entry + `FEATURED_SLUGS`, `docs/lazy-registry.ts` entry, docs taxonomy (categories/motion/accessibility), design-system manifest entries, `CONTENTFUL_PREVIEW_SLUGS`, Contentful preview media map, live-preview/gallery/scroll-showcase branches, CLI/changelog prose examples, poster/record/upload script entries, scalability checklist row, and the agent skill slug list.
  - Regenerated `pnpm --filter web generate:routes` (133 docs + 133 experience routes, down from 134) and `pnpm docs:dates`; both generated files are clean. `public/r/registry.json` item removed manually because the registry generator only adds.
  - Verified: no tracked-file references remain (except historical CONTEXT notes); removed routes return 404; sitemap is 197 URLs with no slug; `llms.txt` and `/r/registry.json` (167 items) exclude it; `pnpm --filter web typecheck`, `pnpm lint`, `pnpm validate:docs` (143 pages), `pnpm validate:registry` (167/143), `pnpm check:assets`, `pnpm check:perf-budgets`, and a clean `pnpm --filter web build` all green; Playwright (412/1440) — gallery/docs/scroll pages have 0 links to the slug, 0 overflow, 0 page errors. Note: `next build` must run before typecheck after route deletions to refresh stale `.next/types`.
  - Not committed (user hasn't asked).

- **Performance Step 4: final audit, commit, deploy, IndexNow — 2026-11-30 — DONE / verified.**
  - Final local verification: `pnpm --filter web typecheck`, `pnpm lint`, `pnpm validate:docs` (144), `pnpm validate:registry` (168), `pnpm check:assets`, `pnpm check:perf-budgets`, `pnpm --filter web build` all green.
  - Final `pnpm perf:audit` (clean prod server, mobile): home **88/100/100/100**, LCP 3.8 s, 649 KB; docs button **98/100/100/100**, 720 KB; experience spiral **78/100/100/100**, LCP 4.8–6.0 s (noisy lab), 1074 KB. Baseline was home 87/100/92/100 and experience 76/97/92/100 at 1201 KB.
  - Committed (`99a0a35` code, `9a28a84` context) and pushed — 11 commits in the batch (`fdc0efa..HEAD`). Vercel production deploy went live (`davinciui-ba2ir6la5`): `/about`, category hubs and guides all return 200. Production mobile Lighthouse: home **98/100/100/100** (LCP 2.0 s), docs button **100/100/100/100** (1.3 s), guide **100/100/100/100** (1.2 s), experience spiral **83/100/100/100** (LCP 4.6 s, CLS 0). `pnpm indexnow` resubmitted all **198** sitemap URLs and IndexNow returned **200**. GSC verification remains manual.

- **Performance Step 3: global scripts/CSS/budgets — 2026-11-30 — DONE / verified; uncommitted.**
  - Goal: stop third-party scripts loading where they cannot run, fix global a11y/CSP findings, and add CI byte budgets so regressions fail the build.
  - `app/layout.tsx`: Vercel Analytics + SpeedInsights + Umami script now render only when `process.env.VERCEL` is set (declared in `turbo.json` `globalEnv`); locally they produced 404s and console errors. `next.config.mjs` CSP `connect-src` now allows `https://gateway.umami.is` (real Umami send endpoint).
  - `component-detail-shell.tsx`: added `id="main-content"` to the detail-page `<main>` so the skip link has a target on docs/experience component pages. `customize-panel.tsx`: the panel title is now a styled `<p>` instead of `CardTitle`/`h3`, fixing the heading-order finding without changing appearance.
  - New `scripts/check-perf-budgets.mjs` + root `check:perf-budgets`; wired into `.github/workflows/ci.yml` after Build. Budgets (gzip of unique initial JS/CSS assets in prerendered HTML): home 380/80 KB, docs component 400/80 KB, experience component 410/80 KB — current 341/62, 362/66, 366/62.
  - Baseline → after (mobile Lighthouse): best practices **92 → 100** on all three pages; experience a11y **97 → 100** and perf **76 → 83**, LCP **7.7 s → 4.8 s**, 1201 → 1074 KB; home 87 / 4.1 s; docs button 98 stable. Playwright: 0 console/page errors, 0 Vercel script requests locally, 0 overflow, `main#main-content` present on all pages at 412/1440.
  - Next steps: Step 4 final re-audit, commit, deploy, IndexNow resubmission (198 URLs); GSC verification remains manual.
  - Not committed (user hasn't asked).

- **Performance Step 2: experience/detail image policy — 2026-11-30 — DONE / verified; uncommitted.**
  - Goal: reduce `/experience/components/*` payload and lab LCP without changing visible media or layout.
  - `packages/ui/src/components/spiral-media-gallery.tsx`: preview card `<img>`s now `loading="lazy" decoding="async"`; registry `apps/web/public/r/spiral-media-gallery.json` regenerated (`node scripts/generate-registry.js spiral-media-gallery`).
  - Five spiral preview assets (`prism-portrait`, `blue-double`, `dark-glitch`, `visor-portrait`, `red-echo`) downscaled 1200px → 1000px wide at WebP q78: **245 KB → 139 KB** total; originals kept at `/tmp/dv-img-orig/` if rollback is needed. Screenshot QA at 1440/412 shows no visible difference at rendered card sizes.
  - Tried `prefetch={false}` on header/breadcrumb/sidebar links to stop Next prefetching the gallery route and its Three.js chunks; CDP confirmed the RSC prefetches still happened and scores did not change, so **all prefetch edits were reverted** (no nav UX change). The Three.js chunks remain in the experience-page request graph; a deeper route/prefetch change is a separate task.
  - Baseline → after (mobile Lighthouse): experience **76 → 80** perf, LCP **7.7 s → 5.5 s**, **1201 → 1081 KB**, CLS 0.001; docs button 98 stable; home 87 → 89 / LCP 4.1 → 3.8 s. LCP remains noisy run-to-run (5.5–7.7 s) and simulated; real-browser LCP on the page is **456 ms** (text 304 ms, image 456 ms), so the lab value is dominated by 4× CPU throttling/hydration, not assets.
  - Verified: typecheck, web+UI ESLint `--no-cache`, both validators, build green; Playwright (system Chrome, 412/1440) — 27/2 images loaded with 0 broken, 0 overflow, 0 page errors on spiral + orbit pages.
  - Next steps: Step 3 global scripts/CSS/budgets (third-party timers, shared CSS, CI byte budgets); Step 4 final re-audit, commit, deploy, IndexNow.
  - Not committed (user hasn't asked).

- **Performance Step 0+1: audit harness + home code-split — 2026-11-30 — DONE / verified; uncommitted.**
  - Goal: repeatable mobile Lighthouse baseline, then reduce home LCP/JS without changing content, posters, or videos.
  - Step 0: new `scripts/audit-performance.mjs` + root `perf:audit` script; audits `/`, `/docs/components/button`, `/experience/components/spiral-media-gallery` and prints scores/FCP/LCP/TBT/CLS/requests/KB with `--save-baseline` deltas. Reports in gitignored `tmp/perf/`.
  - Step 1: badge no longer fades in on first paint; `ComponentWorkbench`, `DesignSystemWorkbench` and `CustomWorkCta` are `next/dynamic` chunks mounted by `DeferredSection` (IntersectionObserver rootMargin 600px + idle prefetch) with same-width placeholders. `FaqSection` stays static (SEO copy + FAQPage schema). `VideoPreviewMedia` posters/videos and hover/tap behavior unchanged.
  - Baseline → after (mobile Lighthouse, clean prod server): home **87 → 89** perf, LCP **4.1 s → 3.7 s**, FCP 1.5 → 1.4 s, TBT 0 → 20 ms, CLS 0.001; docs button 98 stable; experience 76 → 79 (run-to-run noise, no changes there yet).
  - Real-browser LCP on `/` (unthrottled Chrome, 412px) is **344 ms** on the first card poster; Lighthouse's 3.7 s is simulated under 4× CPU throttling, so remaining work is mostly main-thread/JS, not asset discovery — hoisting the poster was skipped as it is already preloaded.
  - Verified: `pnpm --filter web typecheck` clean; `npx eslint . --max-warnings 0 --no-cache` (web) clean; validators green; `pnpm --filter web build` green; Playwright (system Chrome, 412/1440) — all deferred sections render on scroll, 0 horizontal overflow, 0 page errors, FAQ/CTA/badge copy intact.
  - Next steps: Step 2 (experience/detail pages — defer live preview + Three.js, image policy for 253 KB of preview images) is now done; Step 3 global scripts/CSS/budgets; Step 4 re-audit, commit, deploy, IndexNow.
  - Not committed (user hasn't asked).

- **SEO Phase 3: E-E-A-T, category hubs, guides/FAQ, home LCP — 2026-11-30 — DONE / verified; uncommitted.**
  - Goal: finish the "Next SEO steps" left by Phase 1/2 — visible author/last-updated, an About page, dedicated category hub pages, comparison/tutorial content with FAQ schema, and a first home LCP/CWV pass.
  - Started in the working tree before this session; this session completed the remaining coverage gaps and verified everything end to end.
  - E-E-A-T: new `components/doc-byline.tsx` ("By Manthan Sorkhade · Updated <date>", links to `/about`) on component docs, all standalone docs pages, MDX docs, foundations pages, `/docs`, `/docs/components`, category hubs and `/about`. Real dates come from `lib/content-dates.generated.ts` (git history) generated by `scripts/generate-content-dates.mjs` (`pnpm docs:dates`), with MDX `lastUpdated` frontmatter taking precedence. `TechArticleJsonLd` gained `datePublished`/`dateModified`; author now points to `/about` with `sameAs`.
  - New `app/about/page.tsx`: AboutPage/ProfilePage + Person schema, author links, canonical/OG, real visible byline; linked from site header, docs primary nav, footer and `/sitemap`.
  - New `app/docs/categories/[category]/page.tsx`: 17 static category hubs (CollectionPage + ItemList schema, `dateModified`, related categories, live component links, canonical/OG, FAQ-style editorial copy). Linked from `/docs`, `/docs/components` spotlights/chips/headings, and `/sitemap`.
  - New guides: `davinciui-vs-shadcn-ui`, `best-animated-react-component-libraries`, `scroll-driven-animations-nextjs` (MDX with frontmatter dates, `<Faq>` blocks); wired into docs sidebar and the "Go deeper" section on `/docs`. New `components/mdx/faq.tsx` renders `<details>` answers and emits FAQPage JSON-LD from the same plain-text children.
  - Home LCP: disabled preload for the mono/serif faces (`app/layout.tsx`), removed opacity/blur from hero h1/lead/buttons and the motion wrapper around the LCP poster card (`home-page-client.tsx`). First card keeps `priority` eager/high poster.
  - This session's completion work: added `path`-driven byline + TechArticle schema to all 10 foundations pages via `component-layout.tsx`, byline + TechArticle to `/docs/components`, `dateModified` to the category CollectionPage schema, the 3 new guides + `/about` to the date generator, and fixed the "tâche" typo.
  - Verified: `pnpm --filter web typecheck` clean; `npx eslint . --max-warnings 0 --no-cache` (web) clean; `pnpm lint` green; `pnpm validate:docs` 144 pass; `pnpm validate:registry` 168 OK; `pnpm docs:dates` idempotent; `pnpm --filter web build` green. Production `next start`: **198** sitemap URLs all 200, all descriptions 70–155 chars, all canonicals self-referencing, 0 JSON-LD parse errors; new pages carry bylines and expected schema (AboutPage, CollectionPage, TechArticle, FAQPage). Playwright (system Chrome, 1440/390): all new pages 0 horizontal overflow, 0 page errors. Lighthouse mobile: home **84/100/92/100** (was 79/100/96/100; LCP 4.5 s vs 4.4 s — perf improved, LCP still lab-poor), guide page **99/100/92/100**.
  - Local QA note: a stale `next start` route-cache in `.next/server/route-cache` can serve an older build after rebuilds — delete it before auditing local production (Vercel deploys get a fresh cache). See the Performance Step 0 entry for the reusable audit script.
  - Next steps (not started): if LCP must go below 3 s mobile, do a dedicated asset/JS policy pass on the home showcase; after commit, run `pnpm docs:dates` so untracked/new files get real git dates, then re-verify and deploy. GSC verification/IndexNow resubmission remains external/manual.
  - Not committed (user hasn't asked).

- **SEO Phase 2: structured data + meta descriptions — 2026-11-29 — DONE / verified; committed (`4ce2a16`).**
  - Goal: fix schema correctness (wrong site-wide breadcrumb, invalid `SearchAction`) and bring every meta description into the 70–155 character window.
  - `components/seo/json-ld.tsx`: removed the site-wide `BreadcrumbList` (it emitted Home→Components on every URL) and the invalid `SearchAction` (`/docs?search=` is not a real search endpoint).
  - New `components/seo/breadcrumb-json-ld.tsx`: `BreadcrumbJsonLd` (per-page trail) and `TechArticleJsonLd` (headline/description/url/author/publisher).
  - Per-page breadcrumbs now on all component docs (`DocsComponentPage`), all MDX docs (`TechArticle`), `/docs`, `/docs/components`, and `/experience/components`.
  - `lib/seo.ts`: new `metaDescription(input, max=155, min=70)` — trims long copy at a sentence/word boundary and pads short copy with "Part of DavinciUI, a free and open-source React design system."
  - Applied to component + experience metadata, MDX frontmatter, docs layout default, `/docs`, `/experience/components`, `/docs/skills`, `/docs/cli`, `/sitemap`, `/docs/mcp`, and all short foundations descriptions (icons/spacing/typography/borders/shadows/border-radius/sizing).
  - Verified: `pnpm --filter web typecheck` clean; `pnpm lint` green; both validators pass; `pnpm --filter web build` green. Built HTML: **394** descriptions all 70–155 chars, **0** JSON-LD parse errors, `SearchAction` gone, no `BreadcrumbList` on non-component pages (home/sponsors/sitemap/privacy/terms), and component/MDX/hub pages carry their own breadcrumbs.
  - Next SEO steps (not started): visible E-E-A-T (author byline / real last-updated / About), dedicated category hub pages, comparison/tutorial content, and home LCP/CWV.

- **SEO Phase 1: titles, canonicals, duplicate consolidation, thin pages, sitemap — 2026-11-29 — DONE / verified; committed (`eda8be1..aa0026c`).**
  - Goal: fix the highest-impact technical SEO issues found in the audit: duplicate `/docs` ↔ `/experience` component pages, double-branded titles, missing canonicals, thin/utility pages in the index, and sitemap accuracy.
  - New `apps/web/lib/seo.ts`: `canonical(path)` helper and `NOINDEX` (`{ index: false, follow: true }`).
  - Titles: root template is now `"%s | DavinciUI"` (was `"%s | DavinciUI - Design System"`); stripped the brand from 34 page titles so nothing double-brands. Because Next only applies a template to immediate child segments, added `title.template` to `docs`, `experience`, `blocks`, and `design-system` layouts. All component docs titles are now ≤60 chars. `/docs` gets `title: "Introduction"`.
  - Duplicate pages: `experienceMetadata` now canonicalises documented `/experience/components/[slug]` pages to `/docs/components/[slug]` and sets `noindex,follow` for registry-only fallbacks. Added per-slug OG/Twitter images to experience pages.
  - Internal links now point at canonical docs URLs: `config/docs.ts` component links, `/docs/components` index, and `docs-page-layout.tsx` related links. This also fixed prev/next pagination (`lib/component-pagination.ts` only collects `/docs/components/*` hrefs).
  - Canonicals added to all standalone docs pages (installation/configuration/theming/cli/typeset/skills/registry/changelog), all 10 foundations pages (plus a `docs/foundations/motion/layout.tsx`), and `/experience/components`. `/experience/scroll/animations`, `/experience/templates`, `/experience/blocks`, and the whole `/design-system` subtree are `noindex,follow` (thin/duplicate/interactive app).
  - `/blocks` is now a real index (3 available blocks + category links) instead of a "coming soon" stub; real block pages are linked and sitemapped.
  - `robots.ts` disallows `/capture/` and `/capture-component/`.
  - `lib/sitemap-entries.ts`: 177 URLs; adds `/experience/components`, `/privacy-policy`, `/terms-of-service`, and the real block category/detail pages; excludes noindex pages; removed `<lastmod>` (build timestamps were a fake freshness signal). `app/sitemap.xml/route.ts` updated accordingly.
  - Verified: `pnpm --filter web typecheck` clean; `pnpm lint` green; `pnpm validate:registry` 168 OK; `pnpm validate:docs` all pass; `pnpm --filter web build` green. Built HTML confirms single-brand titles, docs canonicals, experience→docs canonical, noindex on thin pages, and 177 sitemap URLs.
  - Next SEO steps (not started): per-page structured data (replace the site-wide Home→Components BreadcrumbList, add TechArticle/FAQ), fix the invalid `SearchAction` (`/docs?search=`), improve meta descriptions (18 >160 chars, 21 <70), E-E-A-T (author bylines/last-updated/About), category hub pages, comparison/guide content, and home LCP/CWV.

- **Launch follow-through: production QA, lint/a11y, IndexNow, indexing checks — 2026-11-28 — DONE / committed.**
  - Goal: finish the remaining launch tasks after the 8-commit launch batch: production smoke, Dependabot verification, Shoogle/indexing, optional lint/Lighthouse/docs performance, and final context/deploy.
  - Pushed `65aa116..7099d50` (8 commits: dependency triage, support card, constraints removal, context). Vercel production deployment succeeded; GitHub `Dependabot`, `validate-registry`, and `verify` checks passed. Dependabot now reports **0 open alerts** (was 55).
  - shadcn: PR `#12799` was closed and folded into `#12850`; `https://ui.shadcn.com/r/registries.json` now includes `"@davinciui"`. Shoogle already lists `@davinciui` on directory page 2; no further Shoogle submission needed.
  - Production smoke (`tmp/prod-smoke.mjs`): `/`, `/docs/components/button`, `/docs/components/focus-carousel`, `/experience/components/shader-text`, `/sitemap.xml` all `200`; no `Known constraints`; support card visible on component pages; no horizontal overflow at 1440/390; canonical URLs correct; 0 page errors. Sitemap = **168 www URLs**.
  - Lighthouse production before the a11y batch: `/docs/components/button` performance **78**, accessibility **100**, best-practices **96**, SEO **100**; `/` performance **45**, accessibility **93**, best-practices **96**, SEO **100**. After deploy `48e7cda`: button **93/100/96/100**; home **72/97/96/100** (remaining issue was the footer legal bar `dark:text-zinc-500` contrast at 4.09:1).
  - A11y/perf fixes: footer headings + legal bar dark contrast `dark:text-zinc-400`; design-system theme toggle `aria-label` includes visible Dark/Light; workbench dots now 24×24 hit targets; `VideoPreviewMedia` accepts `priority` and the first home card uses eager/high fetch priority.
  - Lint: cleared all 7 UI warnings (`curve-wall` ratio dep; `scroll-media-expand` unused symbols + stable `renderFrame` ref) and all 47 web warnings (unused imports/vars/params across docs foundations, design-system editors/tests, previews, audit scripts). `pnpm lint` is now green.
  - IndexNow: added `apps/web/public/f8c6d6eec751b3f5b94e3391502bb6ea.txt`, `scripts/indexnow.mjs`, and root `"indexnow"` script. `pnpm indexnow --dry-run` reports 168 URLs and key location `https://www.davinciui.com/f8c6d6eec751b3f5b94e3391502bb6ea.txt`. Live key file returns `200 text/plain`; `pnpm indexnow` submitted all 168 URLs and received **202** from `api.indexnow.org`.
  - Verified: `pnpm --filter web typecheck` clean; `pnpm lint` green; `pnpm validate:docs` 144 pages all pass; `pnpm validate:registry` 168 items/144 slugs; `pnpm --filter web build` green (403/403).
  - Blocked/manual: Google Search Console sitemap submission has no API/credentials in this environment; X announcement cannot be posted without X API credentials/CLI. `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` is empty in `apps/web/.env.local` and absent from the production HTML, so GSC verification still needs a real token (or DNS/file verification).
  - Committed as `b762cc6` + `48e7cda` + `5dba3fc`; Vercel production `davinciui-6hyrzmpzq` is READY. Final Lighthouse: button **93/100/96/100**; home **79/100/96/100** (a11y back to 100 after the footer fix). IndexNow submitted all 168 URLs with **202**.

- **Remove “Known constraints” from all component docs — 2026-11-28 — DONE / committed.**
  - Goal: remove the constraints section from every component docs page, markdown endpoint, and docs validation surface; do not change component runtime behavior.
  - Deleted `apps/web/lib/docs-content/sections/constraints.ts` (16 entries) and its import/merge in `apps/web/lib/docs-content/index.ts`; removed `DocsContent.constraints` from `apps/web/lib/docs-content/types.ts`.
  - Removed `DocsConstraintsSection` + `TriangleAlert` from `apps/web/components/docs-structured-content.tsx`; removed `constraintsNote` prop/resolution/render from `apps/web/components/docs-page-layout.tsx`; removed the `constraintsNote` override from `apps/web/components/docs/focus-carousel.tsx`.
  - Removed `constraintsNote` + `## Known constraints` output from `apps/web/lib/docs-page-markdown.ts`; removed constraints source/validation/count from `scripts/validate-docs.mjs`.
  - Verified: `pnpm --filter web typecheck` clean; `pnpm validate:docs` 144 pages all pass; targeted ESLint `--max-warnings 0` clean; `pnpm --filter web build` green (403/403); built docs HTML contains no `Known constraints`; 0 remaining source references.

- **Component support card (bottom-right) — 2026-11-28 — DONE / committed.**
  - Goal: on every component detail page, show a tasteful bottom-right popup to follow on X and star DavinciUI on GitHub.
  - Added `apps/web/components/support-card.tsx`: client portal card with DavinciUI mark, "Built in public" copy, `Star on GitHub` primary action, `Follow me on X` secondary action, dismiss button, Escape support, 30-day dismissal/engagement persistence, spring entrance with reduced-motion fallback, theme tokens, and mobile-safe bottom-right sizing.
  - Mounted in `apps/web/components/docs-page-layout.tsx` (covers documented docs + experience component pages) and `apps/web/components/experience-component-page.tsx` (`ExperienceFallbackPage`, covers registry-only experience pages). Gallery pages do not render it.
  - Verified: `pnpm --filter web typecheck` clean; targeted ESLint `--max-warnings 0` clean; `pnpm --filter web build` green; Playwright 20/20 (docs/experience, light/dark, 1440/390/320, bottom-right bounds, no horizontal overflow, dismissal persists reload, Escape, reduced motion, gallery absent, 0 page errors). Screenshots in `/tmp/support-card-{light,dark}-settled.png`, `/tmp/support-card-mobile-dark.png`.
  - Note: the fixed card intentionally overlays the lower-right TOC/content edge; it is dismissible and stored for 30 days. Committed in the launch batch (`00c66d9..7099d50`).

- **Dependency security triage (Dependabot) — 2026-11-28 — DONE / committed.**
  - Starting state: 55 open Dependabot alerts (31 high, 20 moderate, 4 low); all are transitive dev/build-tooling paths; `pnpm audit --prod` was already 0.
  - Upgraded: `turbo` `2.6.3 → 2.11.13`; `@turbo/gen` `2.5.5 → 2.11.13`; `eslint-plugin-turbo` `2.11.13`; `@next/eslint-plugin-next` `16.4.6`; `@typescript-eslint/*` + `typescript-eslint` `8.74.0`.
  - Added root `pnpm.overrides` for patched transitive versions: `minimatch` 3.1.5/9.0.9, `brace-expansion` 1.1.22/2.1.8, `flatted` 3.4.4, `js-yaml` 4.3.2, `postcss` 8.5.34, `nanoid` 3.3.20, `picomatch` 2.3.2, `ajv` 6.15.0, `tmp` 0.2.7, `lodash` 4.18.1, `ip-address` 10.7.7, `basic-ftp` 6.2.6, `diff` 4.0.4, `@humanfs/node` 0.16.8; removed the old `basic-ftp` 5.3.1 pin.
  - `pnpm-workspace.yaml` `onlyBuiltDependencies` now includes `esbuild` (needed by `@turbo/gen` 2.11.13).
  - Verified: `pnpm install --frozen-lockfile` clean; `pnpm audit` **0 advisories**; `pnpm audit --prod` **0**; `pnpm --filter web typecheck` clean; `pnpm validate:registry` 168 items/144 slugs; `pnpm validate:docs` 144 pages all pass; `eslint . --quiet` clean for web + ui; `pnpm --filter web build` green (`BUILD_ID` written).
  - Note: `pnpm lint` still exits 1 on 7 pre-existing warnings (`curve-wall.tsx`, `scroll-media-expand.tsx`); CI uses `eslint . --quiet`.
  - After push, Dependabot re-ran against `main` and reports **0 open alerts**.

- **Launch-readiness Day 3: SEO/sitemap/canonical QA + production verification — 2026-11-28 — DONE.**
  - `apps/web/lib/sitemap-entries.ts` no longer imports `getDocsSlugs` from `components/docs/lazy-registry`; it uses generated `DOCS_SLUGS` filtered through `isHiddenComponentSlug`, so hidden components are excluded from `/sitemap.xml`.
  - `scripts/generate-component-routes.mjs` writes `DOCS_SLUGS` from **visible** docs entries only (**134** after the scroll-sync-gallery removal); it generates 134 docs + 134 experience routes and skips 5 hidden docs entries.
  - Added self-referencing canonicals for `/`, `/docs`, `/docs/components`, `/blocks` (sponsors/sitemap/privacy already had them; generated component pages already had them).
  - Production `/sitemap.xml`: **168 URLs**, all `200` (`tmp/check-prod-sitemap.mjs`); 0 hidden slugs; every URL on `https://www.davinciui.com`.
  - Production deploy `8d56e54` READY, then `be92709` READY. Canonicals are `www` on home/docs/components/blocks/sponsors/sitemap/privacy/button; hidden docs routes `307` to the gallery; `robots.txt` points at the `www` sitemap.
  - Production QA 18/18 (`tmp/day3-prod-qa.mjs`): 9 routes × 1440/390 → `200`, `overflow=0`, `brokenImg=0`, 0 console/page errors.
  - Production JS: `/docs/components/button` **434.3 kB**; `/experience/components/spiral-media-gallery` **539.3 kB** (under the 550 kB bar); Three.js chunks are not preloaded on experience detail pages.
  - Ops: `/r/*` + `/sitemap.xml` 1h SWR, `/media/*` 7d; CSP report-only is Umami-only; no `X-Powered-By`. Vercel normalizes `/api/docs-og` to `public, immutable` and `/api/github-stars` to `public` (local `next start` shows the full `s-maxage`); revisit only if CDN API caching matters.
  - Found + fixed a `/sitemap` RSC prefetch 404 by using a plain `<a>` for `/sitemap.xml` (`be92709`).
  - Remaining launch work: optional Dependabot triage (55 default-branch alerts; `pnpm audit --prod` is 0), then announcement/indexing.

- **Launch-readiness Day 2: performance architecture — 2026-11-28 — DONE / committed.**
  - Goal: stop detail pages preloading every preview/chunk; reduce JS to the launch bar (~≤550 kB per component page).
  - New shared page components: `apps/web/components/docs-component-page.tsx` (`docsMetadata`, `DocsComponentPage`) and `apps/web/components/experience-component-page.tsx` (`experienceMetadata`, `ExperienceComponentPage`, `ExperienceFallbackPage`).
  - `apps/web/app/docs/components/[slug]/page.tsx` + `apps/web/app/experience/components/[slug]/page.tsx` are now **fallback-only** dynamic routes: no `getDocsImporter`/`getDocsSlugs` runtime imports; docs fallback redirects to the gallery; experience fallback renders registry-only components; `dropdown → dropdown-menu` alias preserved.
  - `scripts/generate-component-routes.mjs` parses quoted **and** bare keys in `components/docs/lazy-registry.ts`, validates exports/files/registry, cleans stale generated dirs, and writes **134 docs + 134 experience** static route files; skips 5 hidden docs entries. It also writes `apps/web/lib/docs-slugs.generated.ts` (`DOCS_SLUGS`, 134 visible slugs).
  - Generated route files are gitignored (`.gitignore` uses escaped `\[slug\]` negations); `apps/web/lib/docs-slugs.generated.ts` is **not** ignored and should be committed.
  - `apps/web/package.json`: `generate:routes`, `predev`, `prelint`, `pretypecheck`; `build` = posters → `registry:blocks` → `generate:routes` → `next build --webpack`.
  - `scripts/split-playground-barrels.mjs` split 7 `*-playgrounds.tsx` barrels via TS AST into **41** per-component files in `apps/web/components/docs/previews/playgrounds/<slug>.tsx`; rewrote 41 docs component imports.
  - `apps/web/components/command-menu.tsx` + `apps/web/app/sitemap/page.tsx` now import generated `DOCS_SLUGS` instead of `getDocsSlugs()`; this removed the remaining page-level lazy-registry preload path.
  - Verified: `node scripts/generate-component-routes.mjs` → 135+135 (skipped 5); `pnpm --filter web typecheck` clean; ESLint clean on command menu/sitemap/generated slug file; `pnpm --filter web build` green.
  - Authoritative production `next start -p 3100` measurements after a **clean** port kill/restart (earlier lower docs numbers were from a stale server; do not reuse them): `/docs` 759.1 kB total / 392.0 kB JS / 114 resources; `/docs/components/button` 668.0 kB / 409.4 kB JS / 89; `/docs/components/spiral-media-gallery` 912.6 kB / 418.9 kB JS / 79; `/experience/components/spiral-media-gallery` 1202.1 kB / 506.6 kB JS / 143; `/experience/components/neon-mesh-bg` 958.7 kB / 503.3 kB JS / 137. The Three.js chunks (`12311578`, `192f0001`, `390f1a5f`) are **no longer preloaded** on experience detail pages. All component pages are under the 550 kB JS bar.
  - Note: `/experience` pages still make ~54 fetches and load ~239 kB of non-JS assets; `/docs/components/spiral-media-gallery` includes ~245 kB of images (5 requests). Next optimization, if needed, is image/asset policy rather than JS.
  - `CONTEXT.md` updated; Day 1 + Day 2 committed in the 18-commit launch batch.

- **Launch-readiness Day 1 (5-day plan) — 2026-11-27 — DONE / committed.**
  - Decisions: canonical host **`https://www.davinciui.com`** (apex already 308s to www); **remove PostHog for launch**; 5-day launch-ready scope.
  - Canonical: `lib/site.ts`, `config/docs.ts`, `lib/docs-page-markdown.ts`, `page-context-menu.tsx`, `llms.txt`, `llms-full.txt`, `api/docs-markdown` now emit `www`. Registry install examples intentionally stay on apex (public registry alias). Verified live-style: canonical/og:url/robots/sitemap all `https://www.davinciui.com`.
  - PostHog removed: `posthog-js` dependency + all imports; deleted `lib/posthog-client.ts`, `instrumentation-client.ts`; `lib/analytics.ts` is now a cookieless Umami `track()` helper; landing/sponsors/copy/global-error converted; CSP + privacy policy + `.env.example` updated (no cookie banner claim).
  - Caching/security: `/r/*` `s-maxage=3600`, `/media/*` 7d, `/llms*` + `/sitemap.xml` 1h, `/api/docs-og` immutable, `/api/github-stars` 1h; `poweredByHeader:false`; CSP report-only adds `cloud.umami.is`, `images.ctfassets.net`, `images.unsplash.com`, drops PostHog.
  - API caps: `/api/docs/source` 512KB body + 200KB code (413), `/api/docs/feedback` 32KB (413), `/api/docs-og` title 80 / eyebrow 40.
  - Hygiene: `docs/assets/banner.png` (README updated), deleted `home.png`, `preview_original.png`, `LastoriaBoldRegular.otf`, `framer/crumpled-paper`, `bun.lock`; `scripts/screenshot.js` writes `tmp/home.png`; new `check:assets`.
  - CI: `.github/workflows/ci.yml` — install → typecheck → eslint `--quiet` → registry/docs validators → asset budget → prod audit → webpack build.
  - Verified: `tsc` clean; ESLint `--quiet` clean; `validate:registry` 169 OK; `validate:docs` 145 pass; `audit --prod` 0; `check:assets` OK; `pnpm --filter web build` green 416/416 **with and without** `apps/web/.env.local`; local `next start` header/cache/API smoke passes.
  - Next: Day 3 — SEO/sitemap/canonical QA, full QA pass, ops checks, then deploy (Day 2 performance work is complete; see entry above).

- **Repo security hardening (now public) + Next 16.4.6 upgrade — 2026-11-27 — DONE / verified; committed + pushed.**
  - Confirmed `sorkhademanthan/davinciui` is **PUBLIC**. Enabled GitHub **secret scanning + push protection** and **Dependabot alerts + security updates** (0 secret-scanning alerts; 30 Dependabot alerts tracked).
  - Secrets audit: only `.env.example` is tracked (placeholders); `.env.local` is gitignored/untracked; **no env/secret files were ever committed**; the actual `.env.local` secret values have 0 matches in the tracked tree and full git history; no token/key patterns found.
  - `apps/web/package.json`: `next` `16.0.10 → 16.4.6` (clears all Next critical/high advisories incl. RCE/SSRF/middleware bypass).
  - Root `package.json`: added `pnpm.overrides` → `handlebars 4.7.10`, `tar 7.5.24`, `basic-ftp 5.3.1`, `source-map-js 1.2.4`, `dompurify 3.5.0`, `fflate 0.8.3`.
  - Result: `pnpm audit --prod` **0 advisories**; full audit 55 (dev-only, 0 critical). Verified `tsc --noEmit` clean, `pnpm --filter web build` green (416/416, webpack), `validate:registry` OK (169), `validate:docs` pass.
  - Commit `8f48f8e`; `apps/web/next-env.d.ts` regenerated by Next 16.4.6 (`.next/types/routes.d.ts` + `root-params.d.ts`).
  - Note: `CONTEXT.md` / `agents/GUIDE.MD` are now public (internal notes, no secrets). Shoogle will re-crawl the now-public repo (its page still has the cached "No public README").

- **Commit + production deploy — 2026-11-27 — DONE.**
  - Committed the working tree as 8 logical commits (`a421b20` poster generator + scripts, `675e217` new gallery posters, `a254bae` regenerated posters, `53e8196` removed stray posters, `3e8899d` landing card refresh, `51f4207` green sunlight poster, `6d36be9` docs primary nav, `20f8f81` context notes) and pushed to `origin/main`.
  - Pre-push checks: `pnpm validate:registry` OK (169), `pnpm validate:docs` all pass (145), `pnpm --filter web build` green (BUILD_ID written).
  - Vercel git deploy triggered by the push → production **success** (`BZoYv87hkBA2Tn5FYcnrEUfAorny`). Verified live: `davinciui.vercel.app` `/` shows Neon Mesh BG + Curved Inline Type and no Pixel wipe carousel, references `sunlight-effect-light.webp?v=7` (200, 11,192 bytes); `/docs` shows all 5 primary nav links. `davinciui.com` redirects (308) to the same content.

- **Docs navbar: add primary nav (Docs / Components / Design System / Blocks / MCP) — 2026-11-27 — DONE / browser-verified; committed + deployed.**
  - New `apps/web/lib/site-nav.ts`: `SITE_NAV_ITEMS` + `isSiteNavItemActive(pathname, href)` (same active logic as `site-header.tsx`; `/docs/theming` intentionally matches both Docs and Design System).
  - `apps/web/components/docs-chrome/docs-header.tsx`: added the 5 nav links after the logo (`nav[aria-label="Primary"]`, `hidden ... min-[1120px]:flex`; below that the docs sidebar is visible, so no overlap). Full search stays; verified nav/search gap ≥16px at 1120/1280 and no horizontal overflow.
  - `apps/web/components/docs-chrome/docs-mobile-nav.tsx`: added the same primary nav section above the sidebar (`usePathname` + shared helper) so it is reachable in the mobile drawer.
  - Verified: `tsc --noEmit` clean; ESLint `--max-warnings 0` clean; Playwright :3000 — desktop nav `Docs, Components, Design System, Blocks, MCP` visible with correct `aria-current` (`/docs`→Docs, `/docs/mcp`→MCP, `/docs/components/button`→Components); mobile drawer shows all 5; 0 page errors; screenshot `tmp/docs-nav-dark.png`.

- **Landing cards: swap Curved Inline Type ↔ Text video mask — 2026-11-27 — DONE / browser-verified; uncommitted.**
  - `apps/web/components/landing/home-page-client.tsx`: swapped the two cards — **Text video mask** now sits in the second-row `lg:col-span-4` slot beside Hover cards (`h-[280px] sm:h-[340px]`); **Curved Inline Type** now sits in the third row beside Sunlight effect / Scroll reveal image (default preview height). Row heights verified aligned (`y=1049/h=421` second row; `y=1486/h=341` third row).

- **Landing top row: swap GSAP Text ↔ Neon Mesh BG — 2026-11-27 — DONE / browser-verified; uncommitted.**
  - `apps/web/components/landing/home-page-client.tsx`: swapped the two `lg:col-span-3` top-row cards → order is now `Cinematic card carousel`, `GSAP Text`, `Neon Mesh BG`. Verified: `tsc` + ESLint clean; Playwright links `cinematic-card-carousel, gsap-text, neon-mesh-bg`.

- **Landing card: Spiral media gallery → Curved Inline Type (GSAP restored) — 2026-11-27 — DONE / browser-verified; uncommitted.**
  - `apps/web/components/landing/home-page-client.tsx`: put **Curved Inline Type** in the Spiral media gallery slot (`lg:col-span-4`, `h-[280px] sm:h-[340px]`) — `href/slug="curved-inline-type"`, blurb `Headlines ride an invisible vertical drum`, tag `Typography`; replaced the `SpiralMediaGalleryCardPreview` import with `CurvedInlineTypeCardPreview`. Restored **GSAP Text** in the top-row `lg:col-span-3` slot (`GSAPTextCardPreview fontSize={40}`), so there is exactly one Curved card.
  - Verified: `tsc --noEmit` clean; ESLint `--max-warnings 0` clean; Playwright :3000 — links `cinematic, neon-mesh-bg, gsap-text, hover-cards, curved-inline-type, sunlight, text-video-mask, scroll-reveal, lens-drift, geometric-trail`; exactly 1 curved card, no spiral card; 0 page errors.

- **Landing cards: Neon Mesh BG swap + Sunlight poster — 2026-11-27 — DONE / browser-verified; uncommitted.**
  - `apps/web/components/landing/home-page-client.tsx`: replaced the `Pixel wipe carousel` card (top row, `lg:col-span-3`) with **Neon Mesh BG** — `href/slug="neon-mesh-bg"`, title `Neon Mesh BG`, blurb `Evolving purple neon mesh backdrop`, tag `Background`, same `h-[320px] sm:h-[380px]`; swapped the `PixelWipeCarouselCardPreview` dynamic import for `NeonMeshBGCardPreview`.
  - `apps/web/lib/home-preview-media.ts`: added `POSTER_THEME_OVERRIDES` (`sunlight-effect → "light"`) so `homePreviewPoster` uses `sunlight-effect-light.webp` for **both** light and dark cards (single green cover; avoids the blank dark frame).
  - Earlier poster was beige/gold: it had been generated from the stale Contentful `Sunlight-Effect-Contentful.mp4`. Fixed by regenerating from the green local video — added `PREFER_LOCAL_SOURCES = new Set(["sunlight-effect"])` in `scripts/generate-posters.js` (resolve local video first), ran `node scripts/generate-posters.js --slug=sunlight-effect` → both posters now 480x584 green frames (~11KB). Bumped `PREVIEW_MEDIA_VERSION` `6 → 7` in `components/landing/video-preview-media.tsx` to bust cached beige poster.
  - Verified: `tsc --noEmit` clean; ESLint `--max-warnings 0` clean; `pnpm validate:registry` OK (169); `node scripts/generate-posters.js --check --slug=sunlight-effect` pass. Playwright :3000 dark+light — card links contain `neon-mesh-bg`, no `pixel-wipe-carousel`; sun poster `sunlight-effect-light.webp?v=7` (480x584) rendered in both modes with green-dominant avg rgb `[135,161,129]`; neon poster 480; `/experience/components/neon-mesh-bg` → 200; 0 page errors.

- **Landing showcase card moves — 2026-11-27 — DONE / browser-verified; uncommitted.**
  - `apps/web/components/landing/home-page-client.tsx`: final grid — top row `Cinematic card carousel`, `Pixel wipe carousel`, `GSAP Text`; second row `Hover cards`, `Spiral media gallery`; third row `Sunlight effect`, `Text video mask`, `Scroll reveal image`.
  - Spiral now replaces the former **Pixel flow** card (`lg:col-span-4`, `h-[280px] sm:h-[340px]`), links to `/experience/components/spiral-media-gallery`, tag `Premium Components`, title `Spiral media gallery`, blurb `Rotating helix of media cards`; the `PixelFlowCardPreview` dynamic import was removed. The `Pixel wipe carousel` card was restored in its original `lg:col-span-3` slot.
  - `GSAP Text` moved into the former `Sunlight effect` top-row slot (`lg:col-span-3`, `h-[320px] sm:h-[380px]`); `Sunlight effect` moved into GSAP's former `lg:col-span-4` slot with the default preview height so the third row stays aligned.
  - Verified: `tsc --noEmit` clean; ESLint clean; Playwright on `:3000` — top row is Cinematic/Pixel wipe/GSAP, Spiral sits in the Pixel flow slot, Sunlight/Text video mask/Scroll reveal share row `y=913` and row links `y=1181`; Spiral poster 480px/200, 0 page errors; screenshot `/tmp/home-showcase-order.png`.

- **Poster regeneration + card wiring — 2026-11-27 — DONE / browser-verified; uncommitted.**
  - Goal: every component card poster must come from that component's own preview video, be ~480px/≤15KB, not blank, and share the exact same file for `<img>` and `<video poster>`.
  - New `scripts/generate-posters.js` (ffmpeg/ffprobe; cwebp/Pillow/ffmpeg encoder fallback): parses `contentful-preview-media.generated.ts` + registry `previewVideo` + local mp4/webm, caches remote videos in `os.tmpdir()/davinciui-poster-cache`, samples 40/25/55/70% (then 15–85%, then every 5%), scores brightness/detail/coverage/bbox, rejects blank/white/black/sliver frames, writes 480px WebP q75 (lower quality until ≤15KB). Flags: `--only-missing`, `--audit`, `--check`, `--slug=`, `--verbose`.
  - Wired: root `posters` → `node scripts/generate-posters.js`, `posters:check`, prebuild `--only-missing`; `apps/web` build runs `node ../../scripts/generate-posters.js --only-missing || true` before registry/build. Removed old `scripts/generate-posters.sh` and 20 stray top-level `home/*.webp` files.
  - `home-preview-media.ts`: added `homePreviewPoster(slug, theme)`; both card `<img>` and `<video poster>` already use `homePreviewMedia().poster`, now from the single helper.
  - Results: 4 created (`3d-flow-gallery`, `infinite-image-gallery` folders), 129 existing overwritten, 136/138 valid. Known-bad Contentful sources handled explicitly: `circle-cursor` light uses its dark video (Contentful light asset is Chromatic Cursor); `cinematic-panel-preloader` both + `editorial-wipe-preloader` dark keep existing good posters (Contentful assets are Preloader Pro); `scroll-media-expand` has no poster (video only shows a thin strip) and is reported, not saved.
  - Verified: `node --check scripts/generate-posters.js`; `apps/web npx tsc --noEmit` clean; `--audit` shows only scroll-media-expand missing; `--check` fails only on scroll-media-expand (expected); Playwright (fresh context, Chrome, dev :3000) — Spiral/Focus/Circular cards all `200`, natural width 480, `img.src === video.poster`, correct per-slug path, 0 page errors; screenshots `/tmp/card-{spiral-media-gallery,focus-carousel,circular-gallery}.png`.
  - Regenerate: `pnpm posters` (all) or `pnpm posters -- --only-missing` (new only). Check: `pnpm posters:check`.

- **Vercel production build timeout — root cause + fix (2026-11-26) — DONE / local build verified; uncommitted.**
  - Symptom: Vercel `next build` (Next 16.0.10) sat at "Creating an optimized production build ..." and was killed at 45 min on the 2-core/8GB builder.
  - Reproduced locally (10-core/16GB): Turbopack build is **not hung** — it completes, but compile takes **4.1 min** (416 static pages in 13.9s; ~5 min total). Webpack (`next build --webpack`) completes in **43.7s** total (**21.6s** compile, 4.1s static gen), peak RSS **2.6 GB**. Webpack is ~11x faster to compile here and fits 8GB.
  - Root cause: build is too heavy for the Vercel 2-core/8GB builder under Turbopack, so compile blows past the 45-min limit (likely also memory pressure). Not a hang; not pnpm install; not registry generation.
  - Fixes (2 files): `apps/web/package.json` build → `pnpm --workspace-root registry:blocks && next build --webpack`; `pnpm-workspace.yaml` replaced invalid placeholder `allowBuilds` with `onlyBuiltDependencies: ["@tailwindcss/oxide", "sharp"]` (core-js/core-js-pure need no scripts).
  - Verified: `pnpm install --frozen-lockfile` OK; `pnpm --filter web build` EXIT 0 in 44.05s (BUILD_ID written); `pnpm validate:registry` OK (169 items / 145 slugs); `pnpm validate:docs` all pass; `next start` serves `/`, `/docs/components/button`, `/experience/components/shader-text` → 200.
  - **Deployed:** committed `277fb30` and pushed to `main`; Vercel production deployment **READY** (target production, aliases `davinciui.com`, `www.davinciui.com`, `davinciui.vercel.app`). Build log confirms `next build --webpack`: `✓ Compiled successfully in 83s`, `✓ Generating static pages (416/416) in 22.8s`, `Build Completed in /vercel/output [3m]`. All three domains return 200; `/r/shader-text.json` SHA-256 matches local exactly.
  - Vercel project has no Build Command override (`buildCommand: null`, rootDirectory `apps/web`), so it uses `apps/web/package.json`.

- **Shader Text: first full-screen entry clipped until Replay — 2026-11-25 — FIXED / browser-verified; uncommitted.**
  - Bug: first time entering the docs full-screen preview, `DAVINCIUI` was clipped at both horizontal edges; pressing Replay (which remounts via `setKey`) fixed it.
  - Root cause (proven via browser instrumentation, not assumed): the docs full-screen enter animates the preview pane with a WAAPI **CSS transform** (`expandFullscreen` in `components/docs-preview-wrapper.tsx`). `ShaderText` measured its box with `host.getBoundingClientRect()`, which **includes ancestor transforms**; the `ResizeObserver` callback fired for the layout change while the pane was mid-scale, so the SVG mask was built for the scaled box (e.g. `541×143`) while the element's final box was `814×206`. The mask is `maskSize: 100% 100%`, so it stretched and clipped the leading/trailing glyphs. `ResizeObserver` only tracks layout (unchanged by a transform), so it never re-fired after the animation settled. Replay remounted the subtree and re-measured at the final box.
  - Fix (`packages/ui/src/components/shader-text.tsx`):
    - Added `readLayoutBox()` using `clientWidth`/`clientHeight` (layout metrics, **transform-invariant**) instead of `getBoundingClientRect()`; used by both canvas `resize()` and mask `measure()`.
    - Unified `syncLayout()` recalculates box + canvas backing store + DPR/resolution + `u_resolution` together, then repaints; `scheduleSync()` coalesces onto two animation frames (transition settle), plus a synchronous transform-safe sync inside the `ResizeObserver`.
    - Added `useIsomorphicLayoutEffect` that pins the mask viewBox to the current layout box in the **same commit** typography/`fontSize` changes, so the fit-preview's async `fontSize` update can never paint one frame with the old (normal-preview) mask size. Mask dimensions now always equal the rendered element box.
    - Cleanup cancels the scheduled frames; `onRestored` uses `syncLayout`. Single observers/context preserved; no Replay dependency.
  - Registry: regenerated `apps/web/public/r/shader-text.json` (`node scripts/generate-registry.js shader-text`).
  - Verified: `apps/web npx tsc --noEmit` clean; ESLint `--max-warnings 0` clean; `pnpm validate:registry` OK (169).
  - Browser QA (`tmp/shader-full-sequence.mjs`, `tmp/shader-mask-check.mjs`, `tmp/shader-visual-check.mjs`, `tmp/shader-narrow-check.mjs`, `tmp/shader-docs-check.mjs`; dev `:3000`):
    - 3× fresh-context hard-load → expand (no Replay): at +60 ms **and** settled, mask `1628×412` == `clientW*2 × clientH*2`, glyph insets ≥ 19 px — PASS every run.
    - First-entry mask raster is **pixel-identical (SHA-256 equal)** to the after-Replay mask (`814×206`).
    - Exit → re-enter, resize while expanded (1000/760/560/420/1440), exit+re-enter again: all mask==client and glyphs inset → PASS.
    - Replay changes nothing (font/position/mask identical) → PASS.
    - Both `/experience/components/shader-text` and `/docs/components/shader-text` first-entry PASS; 0 page errors.
    - Screenshots: `tmp/shader-firstentry-settled.png`, `tmp/shader-mask-firstentry.png`.
  - Note: `pnpm validate:docs` currently fails 6 pre-existing errors (`text-reveal`/`team-slide-reveal` categories/accessibility/motion notes) from the earlier hidden-components work — unrelated to this fix.
  - Not committed (user hasn't asked).

- **Component demo polish + Shader Text full-screen clipping fix — 2026-11-25 — DONE / browser-verified; uncommitted.**
  - Goal (user): polish several demos and fix Shader Text where "DAVINCIUI" letters get cut off in full-screen.
  - Shader Text root cause: `computeShaderFitFontSize` fit on **width only** and ignored the component's own padding (`0.08·fontSize` per side) and constant letter-spacing, so the inline-block overran the host and `overflow-hidden` clipped leading/trailing glyphs.
  - Shader Text fix: rewrote `apps/web/components/docs/previews/shader-text-fit-preview.tsx` — signature `(containerWidth, containerHeight, text, measurement, min=16, max=160)`; height-aware fit (`lineHeight·(lines+0.28)`), width fit includes `0.16·f` padding + `letterSpacing·(n-1)`, `SAFETY=16`, `Math.floor`, ResizeObserver tracks width **and** height, `document.fonts.ready` re-fit, `onFontSizeChange` callback. Only caller is this file.
  - Also: `SHADER_TEXT_DEFAULTS.letterSpacing` `0 → -2` (`packages/ui/src/components/shader-text.tsx`); stage `min-h-[440px] → min-h-[520px]` and `maxFontSize 132 → 160` in `shader-text-preview.tsx` + `docs/shader-text.tsx`.
  - Other polish in this session: Rolling Text default `fontSize 111` (component + preview + props), slider max `320`, example clamps enlarged; Glitch Liquid Text `fontSize 250 → 160` (component + playground + docs/props); Ink Flow center `DAVINCIUI` now neutral `text-foreground` with neutral stroke/shadow; Text Morph type `text-6xl md:text-7xl` + `min-h-[520px]`; Ambient Strip `badge` prop/live badge removed (preview, playground, docs); Profile Carousel stage/preview `min-h-[520px]`; `hover-card` + `liquid-reveal-button` added to `apps/web/lib/hidden-components.ts`; Contentful fetch `limit 100 → 500` (`lib/contentful.ts`); 49 slugs appended to `CONTENTFUL_PREVIEW_SLUGS` (`lib/home-preview-media.ts`); "All Components" group added to `components/command-menu.tsx`.
  - Verified: `apps/web npx tsc --noEmit` clean; ESLint `--max-warnings 0` clean on `shader-text-fit-preview.tsx`, `shader-text-preview.tsx`, `docs/shader-text.tsx`, and `packages/ui/.../shader-text.tsx`.
  - Browser QA (Playwright, `tmp/shader-text-qa*.mjs`, dev server `:3000`): default normal/expanded/collapsed, long text normal/expanded, resize-while-expanded (1440→1040→1440), short text normal/expanded → every case `textW ≤ contentW`, `scrollWidth ≤ clientWidth`, root within host, `centerDeltaX = 0`; expanded renders at `160px` with `letterSpacing -2px`; 0 page errors. All PASS.
  - Not committed (user hasn't asked).

- **Sync website-registry components missing from Contentful (incl. focus-carousel) — 2026-11-25 — DONE.**
  - Result: **49 missing `registry:ui` slugs created + published** (see list in previous entries). Delivery total: 58 → **107**. Verified: `node scripts/check-contentful.mjs` lists 107 entries; direct delivery query → `total: 107`, all 49 slugs present (`focus-carousel` ✔, `spiral-media-gallery`, `orbit-spiral-gallery`, `cinematic-card-carousel`, `cms-media-bento`, `pixel-wipe-carousel`, `lens-drift-grid`, …).
  - Discovery that unblocked creation: Management token works against **`https://api.contentful.com`** for writes (`POST /spaces/{id}/environments/master/entries` + `X-Contentful-Content-Type: component` header; publish via `PUT /entries/{id}/published`). `api.management.contentful.com` does not resolve in this environment at all.
  - Script used: `/var/folders/00/qlfsv8yj6yzg5p6jz3pffxvh0000gn/T/opencode/create-missing-component-entries.cjs` (idempotent: dedupes via Delivery + Management reads; creates then publishes; unsets categories invalid in this space's CT enum — note the enum itself contains the typo "Text Animaitons" and excludes some site categories like "Sound").
  - Fix: `scripts/check-contentful.mjs` — bumped `limit: "100"` → `limit: "500"` (pre-existing bug: it capped the listing at 100 of 107 entries).
  - Not committed (user hasn't asked).

- **Sync website-registry components missing from Contentful (incl. focus-carousel) — 2026-11-25.**
  - Findings: delivery API (`cdn.contentful.com/spaces/<id>/environments/master/entries?content_type=component`, token = `CONTENTFUL_ACCESS_TOKEN` from `apps/web/.env.local`) lists **58 published entries**; website `registry:ui` slugs (from `apps/web/public/r/registry.json`) minus `BASIC_PREVIEW_SLUGS` (`apps/web/components/docs/previews/basic-component-card-slugs.ts`) → **49 missing** (fresh delivery diff; e.g. `focus-carousel`, `spiral-media-gallery`, `orbit-spiral-gallery`, `cinematic-card-carousel`, `cms-media-bento`, `pixel-wipe-carousel`, `lens-drift-grid`).
  - Full missing list (49): `3d-flow-gallery, ambient-audio-toggle, ambient-strip, animated-metric, animated-pill-button, arc-carousel, auth-modal, border-beam, burn-plus, cinematic-card-carousel, cms-media-bento, command-menu, focus-carousel, hover-transition, hyper-text, infinite-image-gallery, interaction-sound-kit, interactive-hover-button, keyboard-command-sounds, lens-drift-grid, liquid-blob, liquid-chrome, liquid-chrome-button, motion-hamburger, noise-texture, orbit-spiral-gallery, particle-galaxy, pixel-wipe-carousel, preloader-pro, preloader-pro-v1, preloader-pro-v4, preloader-pro-v5, premium-preloader, profile-carousel, pulsating-button, radial-fan-deck, scrub-input, services-showcase, shimmer-button, showcase-card, spiral-media-gallery, spotlight-card, testimonial-marquee, text-animate, typeset, upload-sound-status, vertical-image-marquee, voice-recorder, wave-bars-loader` (49 total — check your view if you count 28 with meta + 21 without).
  - 28 have registry metadata (title/description/category) extracted from `apps/web/registry/index.ts` → `/var/folders/00/qlfsv8yj6yzg5p6jz3pffxvh0000gn/T/opencode/missing-component-entries.json` (28 entries + 21 `{slug}`-only fallbacks).
  - One-off creation script (Management API): `/var/folders/00/qlfsv8yj6yzg5p6jz3pffxvh0000gn/T/opencode/create-missing-component-entries.cjs` — run with `node <script> --dry-run` then `node <script>` where `api.management.contentful.com` resolves. Creates+publishes each entry (content_type `component`, locale `en-US`).
  - Verify after running: `node scripts/check-contentful.mjs` (expect 58 → 107) or the delivery diff above.

- **`focus-carousel` missing from Contentful — 2026-11-25.**
  - Verified: Delivery API (`cdn.contentful.com/spaces/<id>/environments/master/entries?content_type=component`, token = `CONTENTFUL_ACCESS_TOKEN` from `apps/web/.env.local`) lists **58 published entries** (team-slide-reveal, nudge-button, glass-scene-dock, …). Query `fields.slug[all]=focus-carousel` → **total: 0** → no `focus-carousel` entry exists. Note: earlier CONTEXT entry (2026-11-21) claimed it was created — it's not in the space now.
  - **Blocked from creating here**: Management API host `api.management.contentful.com` does not resolve (ENOTFOUND) in this environment (delivery `api.contentful.com` works). One-off creation script ready to run where management is reachable: `/var/folders/00/qlfsv8yj6yzg5p6jz3pffxvh0000gn/T/opencode/create-focus-carousel-entry.cjs` (`node <script>`; uses `CONTENTFUL_MANAGEMENT_TOKEN`; creates + publishes a media-less `component` entry slug=focus-carousel, category="Visual Effects", title="Focus Carousel").
  - Verify after running: `node scripts/check-contentful.mjs` (58 → 59, includes "Focus Carousel [focus-carousel]").

- **Implement VideoPreviewGrid (video-on-intent catalog grid) (2026-11-25) — DONE / verified; uncommitted.**
  - Goal (user): build a production-grade video preview card grid (see spec in the task: virtualization, poster-first cards, intent-based video mount, teardown, ≤1 active video, encode pipeline, README).
  - Files touched:
    - New: `packages/ui/src/components/video-preview-card.tsx` (poster + hover-intent/focus/touch mount, teardown via pause/remove src/load(), poster fades in on `playing`), `packages/ui/src/components/video-preview-grid.tsx` (react-window v2 `Grid` wrapper: responsive columns via `ResizeObserver`, `rowHeight = cardWidth/aspect + gap`, overscan 2), `packages/ui/src/lib/video-playback-manager.ts` (singleton `acquire`/`release` enforcing max 1 active video), `packages/ui/src/hooks/use-video-preview-policy.ts` (reduced-motion / saveData / slow-2G / hidden), `packages/ui/src/hooks/use-hover-intent.ts` (120 ms), `scripts/encode-previews.sh` (VP9 webm + H.264 mp4 + WebP poster; budgets: video <300 KB hard 500 KB, poster <15 KB), `scripts/verify-video-preview-grid.mjs` (Playwright QA, `pnpm test:video-preview-grid`), `apps/web/app/demo/video-preview-grid/page.tsx` (200-card demo with footer), `docs/video-preview-grid.md` (architecture + measured verification).
    - Modified: `packages/ui/package.json` (+ `react-window` ^2.5.4 dep, + `@types/react-window` devDep; `pnpm install` — lock updated), `pnpm-lock.yaml`, root `package.json` (added `test:video-preview-grid` script).
  - Decisions: used `react-window` v2 `Grid` (already in root deps; added to packages/ui); touch behavior = tap to play + `playOnIntersect` IntersectionObserver option (spec §6 "preferred"); `disablePictureInPicture` used (TS-valid camelCase); `videoFailed` hides the video (poster fallback).
  - Verification: `npx tsc --noEmit -p packages/ui` → clean for new files (pre-existing TS2835 errors elsewhere in that package untouched); `npx tsc --noEmit -p apps/web` → 0 errors; ESLint `--max-warnings 0` on all new/changed files (packages/ui via its config, apps/web via its config) → exit 0; Prettier clean (encode script is `.sh`, not linted/formatted).
  - Browser QA (`node scripts/verify-video-preview-grid.mjs` → ✓ passed): A. video requests at load: 0, mounted `<video>`: 0, posters in DOM: 150; B. body children scrolled: 66; C. video requests after hover: 1, mounted while playing: 1; D. videos after pointer leaves: 0; E. max active during sweep: 1; F. Save-Data/2g/slow-2g emulated via `navigator.connection` → 0 requests; G. videos after 30 hover/leave cycles: 0.
  - Next steps (optional): wire into the website gallery as a TSX registry component + Contentful entries; add real poster/video assets; note: root `npx eslint` has no config (run eslint per-package).

- **Glitch Liquid Text: remove hover hint copy (2026-11-25) — DONE / verified; uncommitted.**
  - Goal (user): "remove this text as, move across the type — the distortion stays local to the cursor".
  - Fix in `apps/web/components/docs/glitch-liquid-text.tsx`: deleted the `HoverHint` element (and its now-unused `MousePointer` import) from the live preview; the playground `intro` string was not rendered so it was left untouched.
  - Verified: `npx tsc --noEmit -p apps/web` clean; ESLint clean; Playwright — 0 matches for "Move across the type" / "distortion stays local" on `/docs/components/glitch-liquid-text` and `/experience/components/glitch-liquid-text`, 0 page errors.
  - Not committed (user hasn't asked).

- **Hide selected components (2026-11-25) — DONE / uncommitted.**
  - Goal (user): hide from everywhere and keep a track of hidden components: **Text Reveal**, **Burn Plus**, **Services Showcase**, **Vertical Image Marquee**, **Team Slide Reveal** (also asked earlier to hide `liquid-chrome`, `animated-pill-button`, `hover-transition` — now centralized).
  - Added `apps/web/lib/hidden-components.ts` (`HIDDEN_COMPONENT_SLUGS`) as the single source of truth.
  - Applied hiding: gallery (`components-gallery-client.tsx`), docs index (`app/docs/components/page.tsx`) + sidebar/category nav (`config/docs.ts`), experience/docs `[slug]` pages redirect/404 metadata for hidden slugs, preview/live-preview gating (`component-card-live-preview.tsx`, `lib/preview-contract.ts`, `lib/home-preview-media.ts`, `lib/text-animation-slugs.ts`), removed lazy-registry entries + cleaned stray refs, removed `text-reveal` from docs categories/motion/accessibility maps and related demo link note.
  - Verified: `cd apps/web && npx tsc --noEmit` clean.
  - Not committed (user hasn't asked).

- **Reorder "Editorial Curtain Preloader" in the gallery (2026-11-25) — DONE / verified; uncommitted.**
  - Goal (user): the `Preloaders` / Editorial Curtain Preloader card sat first in the grid; move it "little below, not at the top or bottom — at the middle somewhere".
  - Fix in `apps/web/registry/index.ts`: removed `"editorial-curtain-preloader"` from index 0 of `FEATURED_SLUGS` and inserted it after `"editorial-card-arc-preloader"` (rank 45). This is the shared featured order used by the gallery (`All` + category tabs), docs index, and sidebar.
  - Verified: `npx tsc --noEmit -p apps/web` clean; Playwright on `:3000` — `All` now leads `spiral-media-gallery, circular-gallery, focus-carousel` with curtain at index 45/73 (middle); `?tab=Preloaders` order is `pixel, fill, cinematic-panel, glitch-shred, editorial-card-arc, editorial-curtain, masked-arc, staircase, geometric, editorial-wipe` (curtain 6/10, middle); 0 page errors.
  - Not committed (user hasn't asked).

- **Hide retired categories from the gallery "All" tab (2026-11-25) — DONE / verified; uncommitted.**
  - Goal (user): "remove the components that are removed from the website, for eg, the motion components are kept hidden, but they are visible on the all components category, same for sound category".
  - Root cause: the experience sidebar (`config/navigation.ts` `categoryOrder`) only lists the 7 premium categories, and the gallery has no Motion/Sound top filter, but the gallery's `All` tab returns every non-Basic component — so the 5 `Sound` + 4 visible `Motion` slugs leaked into `All` (and search). `liquid-chrome-button` was already hidden by slug.
  - Fix in `apps/web/app/experience/components/components-gallery-client.tsx`: added `HIDDEN_CATEGORIES = new Set(["Motion", "Sound"])` applied before search/`All` filtering (alongside `HIDDEN_SLUGS`); deps updated. Docs/registry/source pages stay intact, just unreachable from the gallery.
  - Verified: `npx tsc --noEmit -p apps/web` clean; ESLint (`apps/web`, `--max-warnings 0`) clean; Playwright on `:3000` — `/experience/components` shows 0 of the 9 slugs in the grid and 0 after searching "sound", 0 page errors.
  - Not committed (user hasn't asked).

- **Navbar GitHub button redesign + star count (2026-11-24) — design DONE / verified; count shows via static fallback; uncommitted.**
  - Goal (user): "fix the overall design it is not consistent with the other buttons, and also the stars are not being shown".
  - Added shared `apps/web/components/github-button.tsx` (client): moved the star fetch + localStorage cache out of `site-header.tsx`; single consistent control style `h-9 rounded-xl border border-border bg-background px-2.5 sm:px-3 text-sm font-medium text-muted-foreground hover:border-foreground/20 hover:bg-muted/60 hover:text-foreground`; label `GitHub` (icon-only <sm); star chip (lucide `Star` + compact count) renders whenever a count is known (including 0), no more white pill or green-dot "Star" fallback.
  - Wired into `apps/web/components/site-header.tsx` (removed inline `Link`/`GitHubIcon`/`GITHUB_REPO`/star state+effects/`hasStars`/`formattedStars`/`fullStars`) and `apps/web/components/docs-chrome/docs-header.tsx` (replaced lucide `Github` + static "Star" anchor with `<GitHubButton className="hidden sm:inline-flex" />`).
  - **Stars:** `sorkhademanthan/davinciui` is private — `github.com/...` and `api.github.com/repos/...` return 404 anonymously (git works only via osxkeychain creds), so `/api/github-stars` could not read the count. The authenticated count is **1**, so `apps/web/app/api/github-stars/route.ts` now uses `FALLBACK_STARS = 1` when the live read fails; the button shows `GitHub ★ 1`. Live/auto-updating counts need (a) making the repo public, (b) adding a repo-read `GITHUB_TOKEN`, or (c) pointing at a public repo URL.
  - Verified: `npx tsc --noEmit` (apps/web) clean; ESLint clean on all 3 files; `/api/github-stars` → `{"stars":1}`; Playwright on `:3000` — home + docs buttons both `36px` tall / `14px` radius, bg `oklch(1 0 0)` light vs `rgb(10,10,10)` dark, subtle border, text `GitHub ★ 1`; home icon-button visible at 390px, docs hidden <sm; screenshots `tmp/gh-btn-{home,docs}-{light,dark}.png`, `tmp/gh-{home,docs}-*.png`.
  - Not committed (user hasn't asked).

- **Docs QA fixes: TOC navigation, code-panel AI button, pixel-flow card, toggle geometry (2026-11-24) — DONE / verified; uncommitted.**
  - Goal (user report): (1) "On this page" links did not scroll; (2) remove the AI/sparkles button beside Copy in Installation/Usage code blocks; (3) remove the customization card on `pixel-flow`; (4) the `Interactive` toggle in the silk-aurora Customize panel looked broken.
  - TOC root cause: Lenis is configured with `stopInertiaOnNavigate: true`; on internal `<a href="#...">` clicks Lenis's own handler runs after React's `onClick` and calls `reset()`, cancelling the smooth `scrollTo` started by `scrollToSection` (native hash jump was prevented). Fix in `apps/web/components/docs-on-this-page.tsx`: defer `lenis.scrollTo` with `requestAnimationFrame` so it runs after Lenis's reset. Applies to docs + experience TOCs and the mobile variant.
  - AI button: removed the Sparkles/`dv:ask-ai` button from all three code surfaces — `components/docs-code-panel.tsx` (Installation/Usage + PackageManagerCommand/LiveCodeBlock), `components/docs-snippet.tsx`, `components/mdx/interactive.tsx`. Copy remains.
  - Pixel flow: removed `personalizeContent={<PixelFlowPersonalizePanel />}` and its import from `apps/web/components/docs/pixel-flow.tsx` (the exported panel function remains in `previews/pixel-flow-preview.tsx` but is no longer rendered).
  - Toggle: `components/customize-panel.tsx` knob had both an implicit static `left` and `translate-x-[18px]` (double offset) → knob rendered 16px outside the 36px track. Fixed with explicit `left-[2px]` + `translate-x-[16px]`/`translate-x-0`, giving 2px insets on both ends.
  - Verified: `npx tsc --noEmit` (apps/web) clean; ESLint clean on all 6 touched files; `pnpm validate:docs` 145 pass; `pnpm validate:registry` 169 pass. Playwright on `:3000`: docs TOC click → `scrollY 1987`, API Reference top `120`; experience TOC → `1864`/`120`; `.dv-code-btn` labels only `Copy code` on `/docs`, `/docs/installation`, `/docs/components/{button,pixel-flow,silk-aurora}`; pixel-flow customize slots/tiles `0`; toggle on track `569–605` knob `587–603`, off knob `571–587`; 0 page errors. Screenshots `tmp/qa-toggle-on.png`, `tmp/qa-toggle-off.png`, `tmp/qa-customize-after.png`.
  - Not committed (user hasn't asked).

- **Customize panel control redesign — all components (2026-11-24) — DONE / verified; uncommitted.**
  - Goal: full visual redesign of the buttons (selects), sliders, and color pickers in the Customize panel, applied to every component (panel is shared).
  - Single file changed: `apps/web/components/customize-panel.tsx` (all tiles are inline there — 24 direct preview importers + 46 `createComponentPlayground` playgrounds get it automatically).
  - Design: "recessed deck" — shared `tileShellClass` (`rounded-xl border-border/70 bg-muted/30`, hover border/bg lift), labels demoted to `text-xs font-medium text-muted-foreground`, values as raised chips; extracted `tileLabelClass`/`valueChipClass` constants.
    - **Selects**: value shown as raised pill (`bg-card` rounded-full) + chevron; label `flex-1`; dropdown options now `h-9 rounded-lg`, selected = `bg-accent font-medium` + check.
    - **Sliders**: two-line layout — label + mono value chip on top, real track below (`h-1.5 bg-foreground/15` track, `bg-foreground` fill, `size-3` bordered thumb at percent); height `h-14`; drag/keyboard/double-click-edit logic untouched.
    - **Colors**: hex chip raised + `size-7` swatch (hover scale); popup native input `h-12`, hex field `h-10 uppercase`.
    - **Toggles**: `h-5 w-9` track (`bg-foreground` on / `bg-foreground/20` off), `size-4` bg-background knob with shadow.
    - **Text/textarea + Advanced trigger**: same shell, uniform `h-14`.
    - `normalizeLabel`: preserves short all-caps acronyms ≤4 letters (`FPS` no longer → `Fps`).
  - All tiles now uniform **56px** (grid rows mixing sliders/colors were ragged 48/56 before).
  - Verified: `npx tsc --noEmit` (apps/web) clean; ESLint `--max-warnings 0` clean; Playwright QA on `:3000` (`tmp/customize-qa*.cjs`) — noiser panel light+dark screenshots (`tmp/customize-qa-light3.png`, `tmp/customize-qa-dark2.png`), select change Duo→Mono, slider drag 0.72→0.75 + keyboard 0.32→0.34, color popup, toggle, Reset restores defaults, advanced accordion (pixel-flow), text/preset tiles (text-morph), menu portal shot `tmp/customize-menu-light.png`, 0 console errors, 0 h-overflow.
  - Not committed (user hasn't asked).

- **`MediaTextHover` Framer-reference fix (2026-11-24) — DONE / runtime-verified.**
  - Goal: make `/experience/components/media-text-hover` match `https://blue-help-056370.framer.app/`; the headline ("BRANDING") was not splitting open on hover.
  - Root cause: media window was either `position:absolute` (out of flex flow → text never split) or had the media rendered directly with `flexGrow` hacks (media squished / spans distorted).
  - Fix in `packages/ui/src/components/media-text-hover.tsx`: in-flow outer media window (`position:relative`, animates `width 0→mediaWidth` + `marginInline 0→mediaGap`, `overflow:hidden`) with an inner absolutely-positioned fixed `mediaWidth` wrapper (`left:50%`, `translateX(-50%) scale(mediaScale)`) so media is clipped, never squished; removed span `flexGrow` (kept `flexShrink:0`, `whiteSpace:pre`); added `backgroundColor` (default `#000000`) and `mediaGap` (default `16`) props; dynamic mode now measures real per-glyph widths (hidden `Intl.Segmenter` measure layer + `ResizeObserver`/`document.fonts.ready`) and only re-renders on boundary changes.
  - Defaults now: `text="DAVINCIUI"`, `fontFamily="Anton, 'Anton SC', sans-serif"`, `textColor="#FFFFFF"`, `backgroundColor="#000000"`, spring `320/34`; playground headline bumped to `fontSize:104` with a `240×80` media window.
  - Updated `apps/web/components/docs/previews/media-text-hover-preview.tsx` (`DEFAULT_CONFIG` → DAVINCIUI/fixed/splitIndex 5/240×80/r6/font 104, Anton, black stage), `media-text-hover-card-preview.tsx` (DAVINCIUI, `backgroundColor="transparent"`), docs props table (`mediaGap`, `backgroundColor`, updated defaults), and regenerated `apps/web/public/r/media-text-hover.json`.
  - Verified: `npx tsc --noEmit -p apps/web` clean; ESLint clean (apps/web files + `packages/ui`); `pnpm validate:registry` 169 OK; `pnpm validate:docs` 145 OK; Playwright QA on `:3000` — closed `{mediaWidth:0, DAVIN|CIUI contiguous}`, hover `{open, 240px, DAVIN|CIUI}`, dynamic mode follows pointer, 0 console errors (script `tmp/mth-qa.cjs`, shot `tmp/media-text-hover-qa.png`).
  - Not committed (user hasn't asked).

- **`MediaTextHover` video bg light-mode + extra height trim (2026-11-24, resumed follow-up) — DONE / verified.**
  - Goal: reduce media height by another 8px and make the light-mode video bg white-only (dark stays dark-only).
  - Fixes: playground `DEFAULT_CONFIG.mediaHeight` 120 → 112; media scrim/window bg → `var(--background)` (white in light, black in dark).
  - Verified: Playwright → media height **112**, text height **130**, scrim bg light `oklch(1 0 0)` / dark `rgb(10,10,10)`, 0 console errors.

- **`MediaTextHover` media height trim (2026-11-24, resumed follow-up) — DONE / verified.**
  - Goal: user said the media "is not looking good" and asked to reduce the height by 10 px.
  - Fix: `apps/web/components/docs/previews/media-text-hover-preview.tsx` — `DEFAULT_CONFIG.mediaHeight` 130 → 120 (10px trim below the text height).
  - Verified: Playwright probe → media height **120** (reduced by 10px vs text height 130), hover open ✔, 0 console errors.

- **`MediaTextHover` video size vs text height + light-mode video (2026-11-24, resumed follow-up) — DONE / verified.**
  - Goal: user reported the video was "a little bit bigger" (now that the window was sized to text height, the `mediaScale` 1.15 zoom made the rendered video ~149.5px vs text 130px) and that the video should also be themed in light mode.
  - Fixes: inner media wrapper height → `mediaScale > 0 ? resolvedMediaHeight / mediaScale : resolvedMediaHeight` so the *rendered* video height equals the text height; light-mode video theming was already handled via theme-token defaults (`var(--background)` / `var(--foreground)`) + adaptive scrim (`color-mix(in oklab, currentColor 8%, transparent)`).
  - Verification: Playwright height probe → text height **130** = video height **130** (closed & open), hover media width 222, 0 console errors; media wrapper box 113.04 = 130/1.15 with scale 1.15 → visual 130.

- **`MediaTextHover` media-window height vs text height (2026-11-24, resumed follow-up) — DONE / verified.**
  - Goal: user reported the revealed video renders short / very thin and asked to make the media height match the text height.
  - Fix: `packages/ui/src/components/media-text-hover.tsx` — `mediaHeight` is now optional; when unset it derives from `fontSize × lineHeight` (`resolvedMediaHeight = mediaHeight ?? Math.max(1, Math.round(fontSizeValue * lineHeightValue))`), used for the media window height (inner fixed wrapper still `height: 100%`).
  - `apps/web/components/docs/previews/media-text-hover-preview.tsx` — `DEFAULT_CONFIG.mediaHeight` 25 → 130 (text height at default `fontSize: 130`).
  - Verified: Playwright height probe → text height **130** = media height **130** (closed & open), hover media width 222, 0 console errors.

- **`MediaTextHover` light/dark + media-source fixes (2026-11-24, resumed follow-up) — DONE / verified.**
  - Goal: continue the MediaTextHover rebuild QA pass; user flagged (a) the component was fetching a real video from the internet for the media and (b) light and dark mode was not working.
  - Findings: docs examples + playground `generateCode` pointed at non-existent assets (`/videos/brand-film.mp4`, `/videos/loading-dock.mp4`, `/images/portrait-01.jpg` → all 404); working local asset is `/preview-videos/component-animations/spiral3dslider.mp4` (video) and `/images/spiral-3d-slider/prism-portrait.webp` (image).
  - Fixes: component defaults → `backgroundColor = "var(--background)"`, `textColor = "var(--foreground)"`; media scrim → `color-mix(in oklab, currentColor 8%, transparent)`; playground stage → `bg-background` + tokens; docs examples → theme-aware `bg-background` stages, `textColor="var(--foreground)"`, working media srcs; docs props table defaults → `var(--background)` / `var(--foreground)`.
  - Verification: `npx tsc --noEmit -p apps/web` clean; ESLint clean (web+ui); `pnpm validate:registry` OK (169); `pnpm validate:docs` ALL PASS (145); registry regenerated (`node scripts/generate-registry.js media-text-hover`); Playwright QA (experience + docs) → hover open ✔, split holds `DAVIN|CIUI`, media window ~222, 0 failed media requests, 0 console errors; light/dark probe → light `oklch(1 0 0)`/near-black text, dark `rgb(10,10,10)`/near-white text, screns `oklab(.../0.08)` both modes, 0 errors.
  - Not committed (user hasn't asked).

- **`MediaTextHover` Framer-reference fix — continuation / re-verification (2026-11-24, resumed).**
  - Goal: resume the MediaTextHover rebuild QA pass; task was previously marked DONE.
  - State on resume: fix + previews + registry + docs props all present & uncommitted in working tree.
  - Re-verified this session: `npx tsc --noEmit -p apps/web` → clean; `pnpm validate:registry` → OK (169); `pnpm validate:docs` → ALL PASS (145); ESLint (apps/web + packages/ui) → clean on touched files; dev server :3000 → 200 on `/experience/components/media-text-hover` + `/docs/components/media-text-hover`; Playwright `tmp/mth-qa.cjs` → 1 root, closed `{mediaWidth:0, pieces:["DAVIN","CIUI"]}`, hover → `open`, mediaWidth ≈222→225, 0 console errors.
  - Working-tree defaults now read: `DEFAULT_CONFIG` mediaWidth 225 / mediaHeight 25 / radius 6 / fontSize 130 / spring 225/50 (earlier "240×80 / font 104 / spring 320-34" notes superseded); component defaults: `text="DAVINCIUI"`, `fontFamily="Anton, 'Anton SC', sans-serif"`, `fontSize=130`, `mediaWidth=225`, `mediaHeight=25`, `mediaRadius=6`, `mediaGap=16`, `mediaScale=1.15`, `textColor="#FFFFFF"`, `backgroundColor="#000000"`, spring `225/50`.
  - Not committed (user hasn't asked).

- **Stash `/experience/components/spiral-media-gallery` prod-parity changes (2026-11-23) — DONE.**
  - Goal: the page's own files (`app/experience/components/**`, `components/docs/spiral-media-gallery.tsx`, `packages/ui/.../spiral-media-gallery.tsx`) were **unchanged**; every diff vs `https://davinciui.vercel.app/experience/components/spiral-media-gallery` came from shared files touched by the uncommitted docs rebuild. User asked to find and stash exactly those.
  - Diffed live HTML vs `http://localhost:3000/...` (artifacts in `/var/folders/00/qlfsv8yj6yzg5p6jz3pffxvh0000gn/T/opencode/smg/`) and mapped each visible delta to a source file.
  - Stashed 9 files (stash `stash@{0}`, msg `wip: revert /experience/components/spiral-media-gallery to prod parity`):
    `apps/web/components/{docs-page-layout,page-context-menu,docs-props-table,docs-preview-wrapper,docs-code-panel,package-manager-command,theme-toggle}.tsx`, `apps/web/app/layout.tsx`, `apps/web/components/providers.tsx`.
    Covered: `Components` eyebrow + 36px h1 + container padding + desc order + removed prev/next pagination; `Copy page` button; 4-column props table; viewport/RTL/StackBlitz preview toolbar; rounded-16 code panel + Ask AI tab; shiki install command; theme-toggle icon/label; default theme `dark` → `system`.
  - Deliberately **not** stashed (no effect on this page): `docs-structured-content.tsx` (`Customization`→`Theming` never renders here), `command-menu.tsx` (client-only), `app/docs/docs.css` (only imported by `app/docs/layout.tsx`, so `.docs-*` rules never load on `/experience/*`), and the rest of the docs rebuild (57 changes remain).
  - Verified: `npx tsc --noEmit -p apps/web` → EXIT 0; re-diffed text content → only remaining delta is `<title>` placement, which is a dev-server artifact (the untouched `/sitemap` route also has no `<title>` in `<head>` on dev).
  - Restore with: `git stash pop stash@{0}` (or `git stash apply`).

## Last work sessions (context from commit history)

3. (2026-11-21) DialKit reference wired into the app (dialkit 2.2.1) — implemented; verified.
   - Goal: implement the DialKit reference ("Mount one DialRoot and use useDialKit…") where the app's dialogs for input are — all dialog-input surfaces now read/write DialKit-controlled values, and the reference quick-start is a real component.
   - Changes:
     - `apps/web/app/layout.tsx`: mounted one `<DialRoot productionEnabled />` (user asked to keep the editor visible in production) + `import "dialkit/styles.css"`.
     - `apps/web/components/dialkit-reference.tsx` (new): reference quick-start `DialkitCard` — `useDialKit("Card", { radius: [24, 0, 64], color: "#a78bfa" })`, styles `borderRadius`/`background` from values; rendered on `/design-system/new` (the app's dialog-for-input flow).
     - `apps/web/components/docs/previews/dialog-preview.tsx`: `DialogStickyFooterPreview` ("Edit profile" — the dialog for input, with its 8 Input fields) now binds its fields through `useDialKitController("Edit profile", stickyFooterFieldConfig)` — app Inputs read `values[key]` and write via `setValue(key, …)`, so typing flows into the dialkit panel and panel edits flow back.
     - `apps/web/package.json`: added `dialkit: ^2.2.1`; `pnpm install` linked it into `apps/web/node_modules` and updated `pnpm-lock.yaml` (root `package.json` also carries dialkit/motion from earlier, pre-existing working-tree changes).
   - Verification:
     - `apps/web` `npx tsc --noEmit`: no errors in changed files; only 2 pre-existing errors remain in `packages/ui/src/components/scroll-media-expand.tsx:348,578` (from the uncommitted poster-first rollout diff, not touched by this work).
     - `eslint` clean on all changed files; Prettier clean on `dialkit-reference.tsx` (3.7 reformats of other touched files' pre-existing lines were reverted — kept diffs minimal).
     - `pnpm build` fails only on those pre-existing `scroll-media-expand.tsx` type errors (unrelated); webpack/turbopop compile succeeded.

1. `9d8c4a3` **feat: new component preview changes** (Manthan, 2026-11-20)
   - Added `apps/web/components/customize-panel.tsx` (~784 lines) and migrated ~25 playground previews from the old `PersonalizeController`/`PersonalizeDrawer` to inline `CustomizePanel`.
   - Deleted `apps/web/components/personalize-controller.tsx` and `personalize-drawer.tsx`.
   - Verification artifacts exist in `tmp/verify-customize/` (41 results; no horizontal overflow failures detected).
2. `3f50629` **remove SegmentedImageCarousel + related code** (Nirvik30, 2026-11-20, pulled)
   - Removed 6 components consistently from `packages/ui`, registry, docs pages, previews, categories/accessibility/motion sections:
     `segmented-image-carousel`, `cms-scroll-gallery`, `editorial-image-stack`, `fanned-deck`, `fluid-cursor`, `bookshelf`.
   - Also removed `apps/web/components/cookie-consent.tsx`.
   - No dangling imports found for the removed components.

- **Docs site rebuild — prompt-fidelity pass (2026-11-22, session 3) — IN PROGRESS / finishing QA.**
  - Goal (from pasted fix prompt): make `https://davinciui.vercel.app/docs` match `https://docs.archil.com/getting-started/` (regions: header, sidebar, TOC, article, links, code blocks, callouts, bottom elements, typography, responsive; acceptance: within 2px; final report = changed list + values not matched within 2px + invented tokens).
  - Session 3 work completed (this session):
    - `apps/web/app/docs/docs.css` (untracked new file from prior rebuild): added `--docs-link-underline: var(--docs-brand)`; appended `.docs-article` typography block (h1 36px/500 lh 1.15, h2 24px/500 mt 48mb 16, h3/h4, lists, inline code, blockquote, hr, img, table, th/td); appended shiki code-figure rules (light bg #faf9f7 / dark #0f0f11, radius 16, pre padding 16px 20px, fs 14/lh 24); `.docs-article .docs-callout`/`.docs-prose .docs-callout` margin; `.docs-eyebrow` (incl. `.docs-article` variant) now fw 500 size 13 color var(--docs-brand); `.docs-lead` variants updated.
    - `apps/web/components/docs-page-layout.tsx`: added `docs-article` to `<article>`; header now eyebrow + h1 (`text-[36px] font-medium leading-[1.15] tracking-tight`) with PageContextMenu (Copy page) in title row right (removed ComponentPagination + `resolveComponentPagination` + `pagination`); added optional `eyebrow?: string` prop + `resolvedEyebrow` (eyebrow ?? (installPackageName && getComponent(...) ? "Components" : "Getting started")); added `import { getComponent } from "@/registry"`.
    - `apps/web/components/component-layout.tsx`: `eyebrow?: string` prop; h1 wrapper `min-w-0 space-y-2` with `<p className="docs-eyebrow">`; Section h2 now direct h2 (`group flex scroll-m-20 items-center gap-2 text-2xl font-medium tracking-tight mt-12 mb-4`) no border-b wrapper; content div `cn("space-y-6", step && "pl-12")`; container `w-full max-w-[648px] space-y-10 py-6 md:py-8 lg:py-10`.
    - `apps/web/components/docs-chrome/docs-header.tsx`: added GitHub Star pill in row-1 right (hidden sm:inline-flex; h-9; border; rounded-full; fs text-sm; fw 500; muted-foreground; hover foreground; inner Github size-4 + Star span + sr-only; href https://github.com/sorkhademanthan/davinciui).
    - `apps/web/components/docs-chrome/docs-sidebar.tsx`: SidebarLink `flex h-8 items-center gap-2 rounded-[10px] px-2 text-[15px] transition-colors duration-150`, active `bg-primary/6 font-medium text-primary hover:bg-primary/6`; children similar; group heading `mb-2 px-2 py-2 text-sm font-medium text-muted-foreground`; nav `flex flex-col gap-6 py-6 pl-6 pr-4 pb-12`.
    - `apps/web/components/docs-code-panel.tsx`: rewritten clean — container `docs-code-panel not-prose ... rounded-[16px]`; tablist `relative flex items-center gap-1`; tab `docs-code-tab ... px-2 py-0.5 text-sm`, active/inactive bg-transparent, `data-state={isSelected?"active":"inactive"}`; Ask AI button (`docs-code-ask`, Sparkles size-3.5, aria-label/title "Ask AI about this code", onClick openAsk).
    - `apps/web/components/package-manager-command.tsx`: rewritten — re-exports PACKAGE_MANAGERS/usePackageManager/PackageManager from `@/hooks/use-package-manager`; `HighlightedCommand` removed; effect POSTs `/api/docs/source {code, lang:"bash"}` → `html`; renders shiki div via dangerouslySetInnerHTML with `docs-shell-code [&_.shiki]:!bg-transparent [&_pre]:!bg-transparent` when html else fallback pre.
    - Standalone docs pages + ComponentLayout container: `w-full max-w-3xl px-4 py-6 sm:px-6 md:py-8 lg:px-8 lg:py-10` → `w-full max-w-[648px] py-6 md:py-8 lg:py-10` (apps/web/app/docs/{page,configuration,changelog,installation,cli,theming,registry,skills,typeset,components}/page.tsx + component-layout.tsx); h1 `text-3xl font-semibold tracking-tight sm:text-4xl` → `text-[36px] font-medium leading-[1.15] tracking-tight` (10 files); eyebrow `text-sm font-medium text-muted-foreground">Docs</p>` → `<p className="docs-eyebrow">Docs</p>` (10 files); docs/components/page.tsx `max-w-3xl space-y-4`→`max-w-[648px] space-y-4`, `mt-10 max-w-3xl`→`mt-10 max-w-[648px]`; typeset h2 `scroll-m-20 border-b pb-2 text-2xl font-semibold tracking-tight` → `scroll-m-20 text-2xl font-medium tracking-tight mt-12 mb-4` (9).
    - Prettier: `npx prettier --write` on 5 files reformatted heavily (no prettier config; defaults) → reverted via `git checkout --` those files and re-applied edits via python; keep formatting unchanged going forward.
  - Verification this session:
    - `npx tsc --noEmit -p apps/web` → EXIT=0 clean; ESLint (`apps/web/node_modules/.bin/eslint`) clean on changed files (`--max-warnings 0`) → EXIT OK.
    - `pnpm validate:docs` → ALL PASS (145 pages); `pnpm validate:registry` → OK (169 items).
    - `pnpm exec next build` (from apps/web) → GREEN.
    - Playwright QA: /docs,/docs/installation,/docs/components,/docs/components/button,/docs/theming @1465/1100/390 × light/dark → `documentElement.scrollWidth - clientWidth === 0` everywhere (no horizontal overflow); Star pill found+visible; code panel tabs (bun/npm/pnpm/yarn data-state) + 2 Ask AI buttons + 5 shiki blocks (github-light/github-dark) on /docs/components/button; /api/docs/source bash → shiki html 200.
    - Known: persistent client `pageerror: Unexpected token '}'` on ALL routes incl. `/` (pre-existing? not caused by this session's edits — no landing files touched; possibly stale dev cache) — to investigate.
  - Remaining: final QA (TOC, callouts, bottom elements, typography, responsive at 1280/1024/390 light+dark), final report (changed list, unmatched within 2px, invented tokens).

- **Docs site rebuild — prompt-fidelity pass (2026-11-22, session 2) — COMPLETE; all checks green; uncommitted.**
  - Goal: finish the rebuild against the full "DavinciUI Docs: Build Prompt" (18 sections). The full prompt was recovered from the earlier opencode session and stored at `/var/folders/00/qlfsv8yj6yzg5p6jz3pffxvh0000gn/T/opencode/docs-prompt.txt`.
  - Implemented this session: brand-colored active tab/sidebar/TOC/eyebrow and tab underline; eyebrow title-case; chevron accordion + reduced-motion CSS; mobile full-width floating Ask; 4-column props table (Prop/Type/Default/Description); standard feedback/prev-next/footer for component pages (removed `DocsPageFooter` early return); compact in-page TOC dropdown mounted centrally in `DocsChrome` for every docs page; MDX CodeGroup PM persistence (shared `use-package-manager` hook) + "Ask AI about this code" sparkle actions; streaming `/api/ask` + client reader with source links; ⌘K Headings group (curated `lib/docs-headings.ts`), recent searches in localStorage, match highlighting; preview toolbar viewport-width/RTL/StackBlitz controls; canonical + per-page OG (`/api/docs-og?title=…`) for MDX pages; sitemap now includes nav + MDX docs pages; `.md` fallback for TSX docs pages; first-visit `prefers-color-scheme` default + mode-aware theme icon; `main#main-content` skip target; manual-install fallback; theming playground with live token editor + CSS export; per-component CSS var tables for Button/Input/Dialog/Tabs; Introduction sections ("You can use…", Common tasks, Features, At a glance, Compatibility) + two-tab CodeGroup; Installation `<Steps>` + tip callout.
  - Decisions/deviations: component pages intentionally keep their wide showcase canvas (not 648px article) and redirect undocumented slugs to the gallery (not "Coming soon" stubs); `lastUpdated` is supported in MDX frontmatter but not fabricated for pages without real dates; OG images for MDX pages use a query-driven route (a file-convention OG image inside `app/docs/[...slug]` crashes Turbopack because a catch-all must be the last path segment); theming playground lives at `components/theming-playground.tsx` (not under `components/docs/`, which the docs validator scans as component pages).
  - Verified: `apps/web npx tsc --noEmit` clean; targeted ESLint clean on every changed file; `pnpm validate:docs` clean (145 pages); `pnpm validate:registry` clean (169 items); `npx next build` green; Playwright QA 11/11 at `tmp/docs-final-qa.cjs` with screenshots in `tmp/docs-final/` (1465px + 390px, light/dark, 48+48 header, 288 sidebar, 648 article, 293 TOC, 0 overflow, ⌘K/⌘I/copy menu/preview controls/markdown+OG endpoints all pass, 0 console errors).
  - `pnpm --filter web lint` still fails on 48 pre-existing warnings in unrelated files (none in files touched this session).

- **Docs site rebuild (Mintlify/Archil-style) at `/docs` (2026-11-22) — implementation complete; `next build` green; uncommitted.**
  - Goal: replace the docs shell in place with a Mintlify-style chrome (two-row header, 288px sidebar, 648px article, 293px TOC, floating Ask), MDX starter pages, `.md`/`llms.txt` endpoints, assistant/feedback stubs, and a working copy-page menu; keep the 145 TSX component pages.
  - Implemented: `app/docs/layout.tsx` → `DocsChrome`; `docs.css` tokens/prose/MDX; `docs-header`/`docs-sidebar`/`docs-mobile-nav`/`floating-ask`/`docs-page-footer`/`ask-assistant`/`ask-store`/`docs-tabs`; `docs-on-this-page` docs variant; `config/docs.ts` nav; MDX route `app/docs/[...slug]/page.tsx` with `next-mdx-remote`, `rehype-pretty-code` (dual theme), `rehype-slug`, `rehype-autolink-headings`; `components/mdx/*`; `lib/docs-mdx.ts`; 10 content files under `content/docs/`; `/api/ask`, `/api/docs/feedback`, `/api/docs-markdown/[...slug]`, `/llms.txt`, `/llms-full.txt`; `PageContextMenu` on MDX pages.
  - Fixed during QA: closed assistant/drawer overflow (`hidden`), mobile logo truncation, inline-code block bug (`figure[data-rehype-pretty-code-figure]` scoping), fixed-panel height (`backdrop-blur` containing block — moved panels outside `<header>`), card underlines, mobile article padding 24px (chrome `px-6`; removed inner `px-4` from `/docs`, standalone docs pages, `DocsPageLayout`, `ComponentLayout`, skeleton).
  - Sitemap/build: moved XML sitemap from `app/sitemap.ts` to `app/sitemap.xml/route.ts` + `lib/sitemap-entries.ts` (fixes `/sitemap` page vs metadata conflict; `/sitemap` page stays, `/sitemap.xml` returns 148 URLs); cast two `orbit-spiral-gallery.tsx` refs (`as unknown as Mesh/ShaderMaterial`) for duplicate `@types/three`; **`npx next build` passes**.
  - Verification: `tsc --noEmit` clean; ESLint clean on docs changed files; Playwright 390px h1 x=24 on `/docs`, `/docs/quickstart`, `/docs/components`, `/docs/components/button`, `/docs/foundations/colors`; no horizontal overflow; `/sitemap.xml` 200 `application/xml`; copy button/menu verified.
  - Remaining: `validate:docs` 9 errors (5 missing registry entries, `focus-carousel` notes/legacy prop), `validate:registry` 1 (`preloader-pro-v1`); commit the docs work (not yet requested).

- **Visual sitemap page + Shoogle/shadcn registry verification (2026-11-22) — COMPLETE; committed as `b8400e1`.**
  - Goal: a tree sitemap of the site (categories → components) and to get the library into shoogle.dev.
  - Built `apps/web/app/sitemap/page.tsx` (`/sitemap`): server-rendered tree with hero stats, sticky category index, site-pages tree, and per-category `<details>` trees linking all 145 documented component pages (`/docs/components/<slug>`). Added `Sitemap` link in `components/footer.tsx` and `/sitemap` to `app/sitemap.ts`. Added `"focus-carousel": "Visual Effects"` to `lib/docs-content/categories.ts` (fixes its grouping + one `validate:docs` category error).
  - Shoogle finding: shoogle.dev has **no submission API/token**. It indexes the official shadcn registry directory (`https://ui.shadcn.com/r/registries.json`). Listing = PR to `shadcn-ui/ui` `apps/v4/registry/directory.json`.
  - Verified: `https://davinciui.com/r/registry.json` → 200, 164 unique items, no `content` in index files; **all 164 item URLs** → 200, valid JSON, valid `registry-item` types, `files[].content` present. Local vs live registry identical. Directory entry `@davinciui` matches the shadcn zod schema (name/homepage/url/description/author/logo, no extras) and has no duplicate namespace.
  - Submission already exists: sibling clone `../ui` branch `feat/registry-add-davinciui` (commit `714f616c7`, pushed to `fork`) has **open PR shadcn-ui/ui#12799** — `MERGEABLE`, `BLOCKED` pending review; only failing check is Vercel "Authorization required to deploy" (fork permission, not code). Not merged yet, so `registries.json` (593 entries) does not include `@davinciui`; Shoogle will index after merge.
  - Verification: `apps/web npx tsc --noEmit` only the pre-existing `orbit-spiral-gallery.tsx` three.js errors; ESLint clean on changed files; Playwright on `:3000` `/sitemap` → 200, 16 categories, 145 component links, `/sitemap.xml` still 200 (148 locs), 0 console errors, no horizontal overflow at 390/768/1440.
  - Handoff records: rewrote `docs/SHADCN_REGISTRY_INDEX_SUBMISSION.md` (current status, Shoogle mechanics, entry, next-step checklist, troubleshooting) and added `scripts/verify-registry-urls.mjs` + `pnpm verify:registry` (checks index + all 164 item URLs; currently PASS 164/164).

- **DialKit integration (2026-11-22) — COMPLETE / runtime-verified; uncommitted.**
  - Goal: mount one `DialRoot` and bind the app's dialog-for-input surfaces to DialKit.
  - Implemented: `apps/web/app/layout.tsx` mounts `<DialRoot productionEnabled />` and imports `dialkit/styles.css`; `apps/web/components/dialkit-reference.tsx` `DialkitCard` uses `useDialKit("Card", …)` and renders on `/design-system/new`; `apps/web/components/docs/previews/dialog-preview.tsx` `DialogStickyFooterPreview` binds 8 text fields via `useDialKitController("Edit profile", …)`; `dialkit@^2.2.1` in `apps/web/package.json` (lock updated).
  - Verification (2026-11-22): Playwright on `:3000` — panel mounts, reference card renders, dialog opens from the `Sticky Footer` variant, 8 fields default `Value 1..8`; two-way sync confirmed (dialog → panel `QA-SYNC-123`, panel → dialog `FROM-PANEL-456`); zero console errors. `apps/web npx tsc --noEmit` clean after fixing the 2 pre-existing `scroll-media-expand.tsx` errors; DialKit files ESLint clean.
  - Committed as `9ce2acb` (2026-11-22). Full `next build` still blocked by unrelated pre-existing type errors (see below).

- **Fluid Particle Text → pixel-accurate reference implementation/QA (2026-11-21) — changes applied; QA/build/typecheck passed; repo validators still failing.**
  - Goal: align `FluidParticleText` demo/preview with the supplied reference: text `INK`, Archivo Narrow 700, white background, black text, solid at rest, liquid around cursor; add bright displaced-particle highlights and correct WebGL intensity rendering.
  - Changes:
    - `packages/ui/src/components/fluid-particle-text.tsx`: added `intensity`, `renderScratch`, `locHighlight`, `locIntensity`; shaders now use `varying` for intensity; upload interleaves positions/intensity; intensity set from displacement; rest snap resets intensity.
    - `apps/web/app/demo/fluid-particle-text/page.tsx`: switched to `preset="showcase"`, `text="INK"`.
    - `apps/web/components/docs/fluid-particle-text.tsx`: default code/prop defaults updated to Archivo Narrow/700 and solid `INK`.
    - `apps/web/components/docs/previews/fluid-particle-text-preview.tsx`, `...-card-preview.tsx`, `...-playground.tsx`: switched primary demos to static white/black solid `INK` / reference physics.
  - Verification:
    - `npx tsc --noEmit` clean; changed-file ESLint clean; Prettier clean; `pnpm build` successful; `node tmp/verify/fluid-particle-text.mjs` browser QA passed (WebGL `webgl`, 87,608 particles, Archivo Narrow loaded, white bg, no overflow/console errors).
    - `pnpm validate:docs` still fails with known 11 errors; `pnpm validate:registry` still fails with known 1 error.

- **Glitch Liquid Text → Studio Lumio reference (2026-11-21) — implementation QA passed; final visual polish pending.**
  - Goal: make `GlitchLiquidText` match the Studio Lumio reference behavior: localized cursor-driven liquid distortion, starburst/wave/pinch deformation, dynamic RGB split, crisp clean text before interaction, optional custom cursor, touch/responsive support, docs/registry/live-preview integration.
  - Implementation completed in this session:
    - `packages/ui/src/components/glitch-liquid-text.tsx`: added `responsive` fit, `starburstStrength`, `waveStrength`, `pinchStrength`; added radial starburst, wave, pinch, radial glow; tuned local RGB and default strengths; enabled touch pointer down/up/cancel release; added `touchAction: none` when interactive; default clean idle behavior.
    - `packages/ui/src/styles/globals.css`: added self-hosted Anton `@font-face` from `apps/web/public/fonts/anton/anton-latin.woff2`.
    - Docs/previews updated to `DAVINCIUI`, `#080808`, `fontSize 250`, `lineHeight 1.2`, new tuned defaults.
    - Registry regenerated via `node scripts/generate-registry.js glitch-liquid-text`.
  - Final tuned defaults after first hover QA: `distortionStrength=0.42`, `distortionRadius=0.2`, `liquidStrength=1`, `starburstStrength=0.28`, `waveStrength=0.22`, `pinchStrength=0.22`, `chromaticAberration=0.014`, `glitchStrength=0.08`; `autoAnimate=false`.
  - Final QA after fallback/prettier/registry update: `apps/web npx tsc --noEmit` clean; component + docs lint clean; Prettier clean; `node scripts/generate-registry.js glitch-liquid-text` regenerated registry; Playwright/Chrome on `:3000` clean/no overflow/no console errors, Anton loaded, host background `rgb(8, 8, 8)`.
  - Fixed light/dark mode in the Glitch docs playground: added a themed render stage using `next-themes`, changed stage background to `bg-background`, and passed theme-aware text/background colors; QA now shows dark host bg `rgb(8, 8, 8)` and light host bg `rgb(248, 250, 252)`, with text `DAVINCIUI`.

- **Poster-first hover/tap-to-play for all video-backed components (2026-11-21) — DONE.**
- Scope: every gallery card with a CMS or `previewVideo` source (~58 CMS slugs + `liquid-chrome`), plus home `VideoPreviewMedia`.
- Goal: no video downloads at rest; posters only until hover/focus (desktop) or tap (touch).
- Changes:
  - `apps/web/app/experience/components/components-gallery-client.tsx`: `GalleryCardMedia` is poster-first for any card with video. `<video preload="none">` mounts only when active + in view + motion allowed. Mouse hover and keyboard `:focus-visible` activate; touch gets a full-card play overlay (`[@media(hover:none)]`) that activates on first tap, then the second tap follows the card link. Poster load errors fall back to a neutral gradient.
  - `apps/web/components/landing/video-preview-media.tsx`: home cards play only on mouse hover or keyboard `:focus-visible`; touch keeps using the existing “Live preview” button.
  - Generated 49 missing WebP posters (24 slugs × 2 themes + `liquid-chrome` × 2) under `apps/web/public/preview-videos/home/<slug>/`, ~744 KB total.
- Verification:
  - `cd apps/web && npx tsc --noEmit` clean; `npx eslint <changed files> --max-warnings 0` clean.
  - Playwright (Chrome against existing dev server on `:3000`): Text Animations tab → 13 posters, **0 video requests initially, 1 after hover**; mobile overlay visible, first tap plays, second tap navigates to `/experience/components/gsap-text`; All tab → 58 posters, 0 broken, 0 videos until hover; home `gsap-text` → 0 before hover, 1 after.
- Known gap: `pixel-wipe-carousel`, `cinematic-card-carousel`, `lens-drift-grid` have local videos/posters but are not in `CONTENTFUL_PREVIEW_SLUGS` / generated media, so the gallery does not currently play them. Follow-up: wire them into the Contentful preview set or add `previewVideo` to registry.
- Deployment note: if production sets `NEXT_PUBLIC_HOME_PREVIEW_VIDEO_BASE` to a remote CDN, upload the 49 new posters there; otherwise the new cards fall back to the gradient.
- Status: complete; changes uncommitted.

### Completed: Text Animations poster-first (2026-11-21)

- Scope: the 13 Text Animations slugs.
- Added `apps/web/lib/text-animation-slugs.ts` (`TEXT_ANIMATION_ORDER` + `TEXT_ANIMATION_SLUGS`), still used for the Text Animations gallery order.
- Generated the 11 missing light/dark poster pairs (~130 KB); `gsap-text` and `text-video-mask` already had posters.
- Superseded by the all-video rollout above.

### Completed: Contentful entries for 27 listed components (2026-11-21)

- Goal: create Contentful entries for the components the user listed, **without duplicating** any that already exist (e.g. `gsap-text`).
- Result: 17 of 27 already existed (skipped, untouched). **10 created + published**; no duplicate slugs.
  - Created: `spiral-media-gallery`, `focus-carousel`, `arc-carousel`, `lens-drift-grid`, `cinematic-card-carousel`, `infinite-image-gallery`, `cms-media-bento`, `orbit-spiral-gallery`, `pixel-wipe-carousel`, `3d-flow-gallery`.
  - With light/dark video assets (local MP4s uploaded): `lens-drift-grid`, `cinematic-card-carousel`, `pixel-wipe-carousel`.
  - Without media (no local MP4 exists; `previewLight`/`previewDark` optional): `spiral-media-gallery`, `focus-carousel`, `arc-carousel`, `infinite-image-gallery`, `cms-media-bento`, `orbit-spiral-gallery`, `3d-flow-gallery`.
- Verification: `node scripts/check-contentful.mjs` → **71 published entries, 71 unique slugs, 0 duplicates**.
- Follow-up (optional): add preview media for the 7 media-less entries if/when MP4s are captured.
- One-off creation script used: `/var/folders/.../T/opencode/create-contentful-entries.cjs` (outside repo; not committed).

### Prior investigation (2026-11-21): work paused when credits ran out

- Conclusion: source tree is consistent/clean; no half-written files. The remaining unfinished work is the failing repo validators below, not an in-progress file edit.

## Known unfinished / failing checks

Run these before claiming the repo is green.

### 1. `pnpm validate:docs` — green (2026-11-22)

- All 145 pages pass. The previously missing registry entries (`ambient-audio-toggle`, `interaction-sound-kit`, `keyboard-command-sounds`, `upload-sound-status`, `voice-recorder`) and `focus-carousel` notes were fixed in the uncommitted docs work (`apps/web/registry/index.ts`, `apps/web/lib/docs-content/sections/{accessibility,motion}.ts`, `apps/web/components/docs/focus-carousel.tsx`).

### 2. `pnpm validate:registry` — green (2026-11-22)

- 169 items validated, 145 documented slugs checked. `preloader-pro-v1` was added to `apps/web/public/r/registry.json` items and the validator allowlist.

### 3. `next build` — green (2026-11-22)

- `npx next build` passes (Turbopack, Next 16.0.10); route table includes `/docs/[...slug]`, `/llms.txt`, `/llms-full.txt`, `/sitemap`, `/sitemap.xml`.
- Fixes: `scroll-media-expand.tsx` (`overlay.tabIndex`, `playFontSize`), `blocks/[category]/[name]/page.tsx` explicit return type, `orbit-spiral-gallery.tsx` ref casts for duplicate `@types/three`, and the `/sitemap` page vs `app/sitemap.ts` metadata conflict (XML moved to `app/sitemap.xml/route.ts` + `lib/sitemap-entries.ts`).

## Suggested next steps

1. Manual launch actions only: add a real Google Search Console verification token (or DNS/file verification), then submit `https://www.davinciui.com/sitemap.xml`; post the X announcement.
2. Performance Step 4: final re-audit (`pnpm perf:audit` + `pnpm check:perf-budgets`), commit, deploy, IndexNow resubmission (198 URLs); GSC verification remains manual. Experience pages are at 83 perf / 4.8 s lab LCP / 1.07 MB; the Three.js chunks are still prefetched via linked routes (deeper change needed); all component detail pages remain under the 550 kB JS bar.
3. Optional docs fidelity/scalability work remains in `docs/preview-scalability-checklist.md`.

## Useful commands

```bash
pnpm validate:docs
pnpm validate:registry
pnpm registry:blocks
pnpm --filter web typecheck   # or: cd apps/web && npx tsc --noEmit
pnpm lint
pnpm build
```

## Open questions

- None blocking. Only external credentials are missing: Google Search Console API access and X posting API/CLI.

## Completed / verified

- (2026-11-30) Performance steps 0–3 implemented and verified (uncommitted): audit harness, home code-split, lazy/compressed spiral preview image policy, global scripts/CSP/a11y fixes and CI byte budgets; best practices 92→100 on all pages, home 87→89 perf / 4.1→3.8 s LCP, experience 76→83 / 7.7→4.8 s and −127 KB; typecheck/lint/validators/build/Playwright green.
- (2026-11-30) Performance steps 0–2 implemented and verified (uncommitted): reusable Lighthouse audit (`pnpm perf:audit`), three below-fold home sections code-split, and a lazy/compressed spiral preview image policy; home 87→89 perf / 4.1→3.8 s LCP, experience 76→80 / 7.7→5.5 s and −120 KB; no media, copy, or layout changes; typecheck/lint/validators/build/Playwright green.
- (2026-11-30) Performance steps 0–1 implemented and verified (uncommitted): reusable Lighthouse audit (`pnpm perf:audit`), badge deferred no more, three below-fold home sections code-split behind an in-view boundary; home 87→89 perf and LCP 4.1→3.7 s with 0 CLS, no media/content changes; typecheck/lint/validators/build/Playwright green.
- (2026-11-30) SEO Phase 3 implemented and verified (uncommitted): E-E-A-T bylines/dates/About page, 17 category hubs with CollectionPage schema, 3 comparison/tutorial guides with FAQPage schema, foundations/TechArticle coverage, and a home LCP pass; 198 sitemap URLs all 200, 0 schema/description/canonical failures, Lighthouse guide 99/100/92/100 and home 84/100/92/100.
- (2026-11-29) SEO Phase 2 committed (`4ce2a16`): per-page breadcrumbs + TechArticle, removed invalid sitewide BreadcrumbList/SearchAction, all 394 descriptions within 70–155 chars, 0 JSON-LD parse errors.
- (2026-11-29) SEO Phase 1 committed (`eda8be1..aa0026c`): single-brand titles, canonicals/noindex, duplicate consolidation, blocks index, 177-URL sitemap.
- (2026-11-29) Launch follow-through complete: production smoke passed; Dependabot **0** open alerts; Shoogle/shadcn registry visible; IndexNow **202** for 168 URLs; Lighthouse button **93/100/96/100**, home **79/100/96/100**; `pnpm lint`, web typecheck, docs/registry validators, and production build all green. Deployed `5dba3fc`.
- (2026-11-22) Docs-site rebuild implemented and verified: MDX pages, `.md`/`llms` endpoints, assistant/feedback stubs, copy menu, mobile 24px padding; `next build` green; `/sitemap.xml` 148 URLs.
- (2026-11-22) Prompt-fidelity pass implemented and verified: brand active states, 4-column props tables, standard footer on component pages, central mobile TOC dropdown, streaming assistant, search headings/recents/highlighting, PM persistence + AI code actions, preview toolbar controls, per-page MDX OG/canonical, theming playground, starter-content sections; `tsc`, targeted ESLint, both validators, `next build`, and Playwright 11/11 all green.
- (2026-11-21) Glitch Liquid Text Studio Lumio implementation QA passed: clean/no-overflow/no-console-error runs and tuned hover defaults completed.
- (2026-11-21) Confirmed clean working tree, no dangling references to the 6 removed components.
- (2026-11-21) Confirmed customize-panel migration artifacts and no broken imports for deleted `personalize-controller`/`personalize-drawer`.
- (2026-11-21) Added the `@davinciui` registry entry to the sibling shadcn clone (`../ui/apps/v4/registry/directory.json`), appended at the bottom like the `@componentry` reference PR (#9757). Entry: homepage `https://davinciui.com`, url `https://davinciui.com/r/{name}.json`, author `Manthan Sorkhade`, and a traced inline SVG of the real leaf logo (`var(--foreground)`). `/r/registries.json` is a dynamic route in this shadcn version, so no generated artifact needed. Validated JSON against the directory schema manually (594 entries, no duplicates; the only pre-existing oddity is `@awwwardedui` with logo `" "`). Change is uncommitted in `../ui`.
