# DavinciUI Performance & Caching Audit

Date: 2026-12-11
Scope: `apps/web` production build (Next.js 16.4.6, App Router, webpack)
Status: Changes implemented and verified locally. **Not committed, pushed, or deployed.**
No UI, URL, install-command, or SEO changes were made.

---

## 1. Executive summary

The deployment was paying for server work it did not need. Five concrete causes were found
and fixed:

1. **Every route was ISR** because the root layout fetched Contentful.
   Before: 417 prerendered routes had `initialRevalidateSeconds: 86400`.
   After: **2** routes do (home and gallery); **587** are fully static.
2. **Docs code examples prefetched every variant** on mount, calling
   `POST /api/docs/source` once per variant per page view. Now only the active tab is
   highlighted, and only when the user changes it.
3. **Full component source was embedded** in every docs page's Markdown, HTML, and RSC
   payload. It now loads lazily from `/r/<slug>.json` only when the copy menu is used.
4. **Every docs page traced Shiki's entire language/theme registry** (732 files, ~15.9 MB
   per function). It now traces 4 languages via fine-grained imports.
5. **A dynamic-import context pulled all 171 registry JSON files** into every docs page
   (160 chunks, ~3.16 MB). Runtime reads now use `fs.readFile`; the JSON files are traced
   only into `/api/docs/source`.

Local result: docs-page function traces dropped from **~15.9 MB / 732 files** to
**~6.7 MB / 418 files**, with **0** registry JSON chunks. The docs Markdown endpoint is now
fully prerendered (167 paths) instead of runtime-compiled.

Actual Vercel metric improvements (Fluid Active CPU, Fast Origin Transfer, ISR writes,
Function/Deployment storage) require a preview or production deployment. No such
deployment was created in this pass.

---

## 2. Baseline architecture and measurements

### Architecture (before)

- Root layout `app/layout.tsx` called `getHomePreviewMedia()`, a Contentful fetch with
  `next.revalidate = 86400`. A layout fetch sets the revalidate floor for every route.
- Home and gallery needed the map; docs and scroll pages needed it for preview cards.
- Docs pages were prerendered, but still shipped source code and highlighted variants as
  props.
- `lib/shiki.ts` used `createHighlighter` with the full `shiki` bundle.
- `lib/source-code.ts` used a template-literal dynamic `import()` over `public/r`, which
  webpack turns into a context module containing every registry JSON file.
- `/api/docs-markdown/[...slug]` had `force-static` but no `generateStaticParams`.
- `/docs/[...slug]` had no `dynamicParams = false`, so unknown paths could hit runtime MDX.

### Measured baseline (clean build at `576bde30`)

| Metric | Baseline |
| --- | --- |
| Static generation | 426 pages in 3.4 s |
| Route classes | 377 `○` / 19 `●` / 18 `ƒ` |
| Prerender manifest | 417 routes with `initialRevalidateSeconds: 86400`, 5 `false` |
| Docs page function trace | 15.9 MB, 732 files |
| Registry JSON chunks in docs trace | 160 chunks, ~3.16 MB |
| Docs page chunks | 188 chunks, ~4.7 MB |
| `masked-arc-preloader` HTML | 357,847 bytes |
| `public/r` | 171 JSON files, 3.5 MB |
| Function storage | 565 MB (Vercel project) |
| Deployment storage | 5.13 GB (Vercel project) |

Evidence: `.next/server/app/docs/components/*/page.js.nft.json`, `.next/server/chunks`,
`.next/prerender-manifest.json`, and the baseline build log `/tmp/davinciui-build.log`.

---

## 3. Findings and fixes

### 3.1 Sitewide ISR caused by the root layout fetch

**Problem.** Because `app/layout.tsx` fetched Contentful, every prerendered route inherited
a 1-day revalidation window. That generated ISR writes and server renders for pages whose
content only changes on deploy.

**Fix.**

- `app/layout.tsx`: removed `getHomePreviewMedia()` and `HomePreviewMediaProvider`; the
  layout is synchronous again.
- `app/page.tsx`: fetches `getHomePreviewMedia()` and wraps `HomePageClient` in the
  provider. Keeps `revalidate = 86400`.
- `app/experience/components/page.tsx`: fetches and wraps `ComponentsGalleryPage`; adds
  `revalidate = 86400`.
- `app/docs/layout.tsx`: wraps `DocsChrome` in
  `HomePreviewMediaProvider value={CONTENTFUL_PREVIEW_MEDIA}` — the static generated map,
  no fetch.
- `app/experience/scroll/animations/page.tsx`: static provider for `CmsPreviewVideo`.

**Result.** Prerender manifest now has 589 routes, of which only **2** (`/`,
`/experience/components`) have `initialRevalidateSeconds: 86400`; **587** have `false`.
The docs tree no longer regenerates on a timer.

Trade-off: the static Contentful map (~21.7 KB) is serialized on docs pages that use preview
media. That is smaller and far cheaper than fetch + ISR on every route.

### 3.2 Variant prefetch on every DynamicCodeBlock

**Problem.** `dynamic-code-block.tsx` requested highlighted HTML for all variants on mount.
A page with 39 alternatives made 39 server requests and ran Shiki 39 times per view.

**Fix.** Removed the prefetch effect. Highlighting is lazy: the effect runs only for
`activeVariantIndex`, guarded by `requestedVariantRef` and a `loadingVariantIndex` state.
`isLoadingActiveVariant` now reflects the loading variant, not untracked work.

**Result (Playwright, `/docs/components/button`, 40 tabs):** **0** `/api/docs/source`
requests on load; **1** after switching to the second tab; highlighted output renders.

### 3.3 Full component source embedded in docs pages

**Problem.** `installSourceCode` was inserted into `buildDocsPageMarkdown()` and passed to
`PageContextMenu`, so the full registry source was in the Markdown, HTML, and RSC payload of
every component page.

**Fix.**

- `lib/docs-page-markdown.ts`: removed `installSourceCode` / `installSourceFilename` and the
  Source Code block.
- `components/docs-page-layout.tsx`: stops passing source to the Markdown builder; passes
  `sourceSlug` to `PageContextMenu`.
- `components/page-context-menu.tsx`: fetches `/r/<slug>.json` on demand, with an in-memory
  cache and in-flight request dedupe; inserts the Source Code section into copied /
  downloaded Markdown; preloads on menu open or pointer enter.
- `components/live-code-block.tsx`: accepts `defaultHtml`, so build-time highlighted Usage
  code does not call the API.
- 12 docs pages (`rolling-text`, `pixel-flow`, `random-text-reveal`, `shake-text`,
  `gsap-text`, `liquid-chrome`, `shader-text`, `text-morph`, `text-video-mask`,
  `media-text-hover`, `character-field`, `encrypted-text`) highlight their Usage block at
  build time and pass `defaultHtml`.

**Result.**

- `masked-arc-preloader` HTML: **357,847 → 298,192 bytes** (−59,655, −16.7%). No source
  marker remains in the HTML.
- `PageContextMenu` (button): **0** `/r/button.json` requests on load; **1** after clicking
  Copy; clipboard Markdown is 14,708 bytes and contains `## Source Code`.

### 3.4 Shiki full bundle in every docs function

**Problem.** `createHighlighter` pulled every grammar and theme. NFT traced 245
`@shikijs/langs` files, 61 theme files, the oniguruma runtime, and large shared chunks.

**Fix.** `lib/shiki.ts` now uses:

- `createHighlighterCore` from `shiki/core`
- `createJavaScriptRegexEngine` from `shiki/engine/javascript`
- Explicit fine-grained `@shikijs/langs/{tsx,typescript,bash,json}` imports
- Only the languages actually used by pages and by the `/api/docs/source` whitelist
  (`tsx`, `typescript`, `bash`, `json`)

`@shikijs/langs@3.20.0` was added as a direct dependency to make the subpath imports
explicit and stable.

**Result.**

| Trace | Before | After |
| --- | --- | --- |
| `/docs/components/button` | 15.9 MB / 732 files | **6.74 MB / 418 files** |
| `/api/docs/source` | ~15.9 MB class | **5.75 MB / 415 files** |
| Registry JSON chunks | 160 / ~3.16 MB | **0** |

The 975 KB `diff` grammar was removed separately after the first verification pass
(7.31 MB → 6.74 MB). Unknown `lang` values already fell back to `tsx`; supported languages
are now explicit.

### 3.5 Dynamic import context pulled all registry JSON

**Problem.** `readComponentSource()` used a template-literal `import()` over `public/r`.
Webpack created a context module containing all 171 JSON files and traced them into every
docs page.

**Fix.** `lib/source-code.ts` reads
`path.join(process.cwd(), "public", "r", `${name}.json`)` with `fs.readFile`, plus a slug
regex guard and a `firstFileContent` helper.
`next.config.mjs` adds:

```js
outputFileTracingIncludes: {
  "/api/docs/source": ["./public/r/**/*.json"],
}
```

**Result.** Registry JSON chunks in docs traces: **160 → 0**. `/api/docs/source` still
returns highlighted source for `{"component":"button"}` (41,215-byte HTML, verified
against the local production server).

### 3.6 Runtime docs Markdown compilation

**Problem.** `/api/docs-markdown/[...slug]` was `force-static` but had no static params, so
unknown paths could compile MDX at runtime. `/docs/[...slug]` also accepted arbitrary
paths.

**Fix.**

- `app/docs/[...slug]/page.tsx`: `export const dynamicParams = false`.
- `app/api/docs-markdown/[...slug]/route.ts`: `generateStaticParams` now returns MDX docs,
  docs nav pages, and `/docs/components/<slug>` entries (deduped).

**Result.** 167 Markdown paths are prerendered; `/docs/components/button.md` returns
`x-nextjs-cache: HIT` with `text/markdown`. Unknown docs and Markdown paths return 404.

---

## 4. Before / after summary

| Metric | Before | After |
| --- | --- | --- |
| Prerender routes with 1-day ISR | 417 | **2** |
| Fully static prerender routes | 5 | **587** |
| Route classes | 377 `○` / 19 `●` / 18 `ƒ` | 376 `○` / 23 `●` / 18 `ƒ` |
| Static pages generated | 426 | 593 |
| Docs page function trace | 15.9 MB / 732 files | **6.74 MB / 418 files** |
| `/api/docs/source` trace | full Shiki registry | **5.75 MB / 415 files** |
| Registry JSON chunks in docs trace | 160 / 3.16 MB | **0** |
| `/api/docs/source` calls on docs page load | 1 per variant | **0** |
| Docs page source payload | full source in HTML/RSC | lazy `/r/<slug>.json` |
| `masked-arc-preloader` HTML | 357,847 B | **298,192 B** |
| Markdown endpoint | runtime-compiled | **167 static paths** |

Compile time in this environment was 23.3 s / 18.0 s after the changes versus 29.9 s at
baseline, but webpack cache warmth varies; treat compile time as indicative, not a
regression metric.

Function storage and deployment storage numbers (565 MB / 5.13 GB at baseline) must be
re-measured after a preview deployment. No deployments were deleted or modified, and no
retention settings were changed.

---

## 5. Verification performed locally

### Build and static checks

- `pnpm build` (poster generation → registry blocks → route generation → `next build
  --webpack`): **exit 0**, compiled in 18.0 s, 593/593 static pages, `Failed: 0`.
- `pnpm --filter web typecheck`: clean.
- Targeted ESLint on every changed file with `--max-warnings 0`: clean.
- `next-env.d.ts` changes produced by the build were reverted; they are generated churn,
  not part of this change set.

### Production server (`next start -p 3101`)

- `/`, `/docs`, `/docs/components/button`, `/experience/components`: **200**.
- `/docs/installation.md`, `/docs/components/button.md`: **200**, `text/markdown`.
- `/r/button.json`: **200**.
- Unknown `/docs/...` and `/docs/....md`: **404**.
- `/docs/components/button.md`: `x-nextjs-cache: HIT`,
  `public, max-age=3600, stale-while-revalidate=86400`.

### Browser checks (system Chrome via Playwright)

- Docs page with 40 tabs: 0 source requests on load, 1 after tab change; 0 page errors.
- Live Usage block: 0 API requests on load, highlighted output present.
- Page context menu: 0 `/r` requests before click, 1 after; copied Markdown includes
  Source Code.
- Gallery: 228 cards, 69 images, 0 horizontal overflow; hovering a card mounts a
  `videos.ctfassets.net` video and plays it.
- Scroll animations: 2 videos, Contentful `currentSrc`.
- Home: 10 posters, 0 horizontal overflow, 0 page errors.
- Theme switch still updates the docs page.
- Docs and experience pages: 0 horizontal overflow, 0 console/page errors.

---

## 6. Deployment verification plan (not executed)

When approved, deploy a preview and verify:

1. **ISR writes** stop for docs routes. In Vercel → Observability, `/docs/*` should no
   longer show periodic revalidation. `/` and `/experience/components` should still use
   the 1-day window.
2. **Fluid Active CPU** drops for `/docs/*` and `/api/docs/source`. Compare a 24-hour
   window before/after at similar traffic.
3. **Fast Origin Transfer** drops because docs pages are no longer re-rendered and variant
   highlighting no longer runs on every view.
4. **Function size / storage** drops for docs functions. Confirm
   `/api/docs/source` includes `public/r/**/*.json` in its trace and returns 200.
5. **Preview deployment smoke test:** home, gallery, one docs page, one experience page,
   one Markdown URL, `/r/button.json`, and `POST /api/docs/source` with
   `{ "component": "button" }`.
6. **Browser smoke test:** variant tab click highlights code; copy menu includes Source
   Code; gallery hover plays Contentful video; theme toggle works; mobile drawer works.
7. Only then promote to production. Do not delete old deployments or change retention
   without separate approval.

---

## 7. Remaining opportunities

- **Deployment history storage (5.13 GB).** The largest remaining Vercel storage item is
  likely accumulated deployments (~259 MB server output each). Reducing retention or
  removing old deployments would need explicit approval.
- **OG image routes.** `/api/docs-og`, `/opengraph-image`, etc. remain dynamic/edge and
  trigger the build warning about edge runtime disabling static generation. They are
  low-volume, but could be memoized or moved if OG traffic grows.
- **Docs provider payload.** The static Contentful map is ~21.7 KB serialized on docs
  pages. A per-component subset or lazy client fetch would shrink it further, at the cost
  of a request.
- **Docs function traces are still ~6.7 MB**, mostly shared preview modules and Shiki.
  Since docs pages are now fully static, this mainly affects the dynamic fallback
  `/docs/components/[slug]`; it is not on the hot path.
- **Optional `dynamicParams = false` on docs Markdown** is already effectively covered by
  the generated params and 404 behavior; no further action needed.
- **Home and gallery still fetch Contentful at runtime** (1-day ISR). That is intentional:
  they are the pages that actually consume the map. A Contentful webhook + `revalidateTag`
  would make them fully static if the map changes infrequently.

---

## 8. Files changed

Rendering / caching:

- `apps/web/app/layout.tsx`
- `apps/web/app/page.tsx`
- `apps/web/app/docs/layout.tsx`
- `apps/web/app/experience/components/page.tsx`
- `apps/web/app/experience/scroll/animations/page.tsx`
- `apps/web/app/docs/[...slug]/page.tsx`
- `apps/web/app/api/docs-markdown/[...slug]/route.ts`

Code highlighting / source loading:

- `apps/web/lib/shiki.ts`
- `apps/web/lib/source-code.ts`
- `apps/web/next.config.mjs`
- `apps/web/components/dynamic-code-block.tsx`
- `apps/web/components/live-code-block.tsx`
- `apps/web/components/docs-page-layout.tsx`
- `apps/web/components/page-context-menu.tsx`
- `apps/web/lib/docs-page-markdown.ts`
- 12 files under `apps/web/components/docs/` (build-time `defaultHtml`)

Dependencies:

- `apps/web/package.json`, `pnpm-lock.yaml` (`@shikijs/langs@3.20.0`)

No component visuals, public URLs, install commands, or SEO metadata were changed.

---

## 9. Follow-up audit and preview release checkpoint (2026-12-30)

This is a follow-up to the measurements above, not a new live Vercel audit.
The latest changes are still local; the two reviewed Contentful components
have already been published and their new URLs are in the generated map.

### Implemented scope

| Workstream | Status |
| --- | --- |
| Phase 1: bound OG generation, source highlighting and registry lookups | Implemented; production build passes |
| Phase 2: deploy-time catalog rendering and lazy block source | Implemented; cache and payload budgets pass |
| Phase 3: demand-driven preview playback, posters and theme-specific media | Implemented; poster coverage passes |
| Two-component Contentful pilot | Four compressed files uploaded and CDN byte verification reported by the upload script |
| Release readiness: static build, storage baseline, regression checks | Build passes; browser checks await a network/loopback-enabled terminal |
| Preview deployment and production comparison | Pending; Vercel API DNS inaccessible in current session |
| Existing deployment/asset deletion | Deferred; no deletion authorized |

No new bulk compression, deletion, production promotion, or account/region/firewall
change was made. Asset names and public registry/install URLs are preserved.

### Local release baseline

- Production build: 930/930 pages generated, exit 0.
- Prerender manifest: 925 routes, 925 with deploy-time static caching,
  zero timed revalidation entries. These counts are not request-level
  Vercel cache hit rates; dynamic APIs still exist.
- Initial gzip JS/CSS: home 356/68 KiB; docs button 378/71 KiB;
  experience spiral gallery 374/68 KiB. All configured budgets passed.
- 173 registry items and 143 documented slugs validated; docs and asset checks passed.
- All 67 Contentful-mapped components (134 theme URLs) have local posters.
- Local file footprint: public 13.64 MiB, static build 10.56 MiB,
  generated server output 227.08 MiB. These are uncompressed local bytes,
  **not** Vercel billed storage.
- 22 focused browser/API tests discovered; execution blocked by the
  sandbox's loopback listen EPERM. Includes four new tests checking
  optimized preview URL selection for both themes using a mocked CDN.
- Changed-source ESLint (errors only) and production TypeScript compilation passed.

### Before preview deployment

From the repository root, using the authenticated DaVinciUI Vercel account:

```bash
pnpm --filter web build
pnpm check:perf-budgets
pnpm perf:footprint
PLAYWRIGHT_CHANNEL=chrome pnpm exec playwright test e2e/preview-media.spec.ts e2e/registry.spec.ts e2e/blocks.spec.ts --workers=2
vercel whoami
vercel deploy --scope manthan-sorkhades-projects
```

The final command requests a preview, not production. Confirm the linked project
is davinciui (root directory apps/web); do not deploy to the Aadas account.
Do not push the existing main branch or promote the preview until approved.

### Preview acceptance and production monitoring

- Browse gallery and search for Silk Aurora and Wavy Flow Carousel; test
  both themes, hover and leave, mobile touch playback, poster fallback.
  In browser Network verify only the appropriate optimized URL loads after
  intent, and visually compare with retained originals. The mocked local
  tests do not validate actual CDN playback or subjective quality.
- Test public registry, install/copy commands, docs Markdown, OG images,
  and block code tabs. Check console errors and mobile layout.
- Track production only after promotion: compare matched complete 7-day
  periods and, when available, equivalent 30-day windows. Record visits,
  CDN requests, Fluid Active CPU, Fast Origin Transfer, ISR read/write
  units, deployment storage and Speed Insights. Normalize resource metrics
  by CDN requests (e.g. per 1,000 requests) and compare the same
  environment/project. Do not interpret ISR units as visitor counts.
- Screenshot baseline (last 30 days, rounded): 310 visitors, 1,551 page
  views, 216K CDN requests, about 3h active CPU, 6.58 GB origin transfer,
  541,445 ISR read units, 77,566 write units, 5.9 GB deployment storage.
  A rolling 30-day total includes earlier deployments and will not drop
  immediately. Production effects remain unmeasured.
- Reassess retained deployments and assets only after confirming the
  preview/production build and rollback requirements. Do not block regions
  based on compute geography; it does not identify visitor origin.
