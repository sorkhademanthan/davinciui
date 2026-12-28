# Publishing a block

A block is a complete section that a developer can put on a page. Keep individual controls and effects in Components. Give each block one primary category based on the visitor’s task. Product Tours covers guided walkthroughs and interactive feature demos. A pricing comparison belongs in Pricing, even if it includes an animated switch.

## Where visitors find it

| Route | Purpose |
| --- | --- |
| `/blocks` | Search titles, descriptions and categories. Only populated categories appear. |
| `/blocks/product-tours` | Browse the blocks in one category. |
| `/blocks/product-tours/product-tour-01` | Try the block, switch screen sizes, inspect files and copy the install command. |
| `/preview/product-tour-01` | Run the standalone preview. Append `?theme=light` or `?theme=dark` for a specific appearance. |
| `/r/product-tour-01.json` | Installable shadcn registry item with source and dependencies. |

Keep the same slug when improving a block. Use a new one, such as `product-tour-02`, for a separate design. Keep marker styles, colors and timing options as props. Add a new category when a distinct use case has a ready example.

## Add the next block

1. Create a folder under `apps/web/registry/blocks/<slug>/`. The first file must export a named function as its default export so it can render without props. For example, use `export default function ProductTour() { … }`. The installer converts this to a named export. Use named exports for helpers.
2. Register it in `apps/web/registry/blocks/_registry.ts`. Include a unique slug, title, searchable description, category, creation date, npm dependencies and every source file. Keep relative imports and installation targets in the same folder structure. The preview renders inline. Let its content set the height and use CSS container queries for responsive layouts. Avoid nested vertical scroll areas.
3. Run `pnpm registry:blocks` and `pnpm validate:registry` from the repository root. Commit the generated files together with the sources. Category counts, search, preview routes, detail routes and sitemap entries follow the registry.
4. Add a non-interactive 2:1 preview to `apps/web/components/blocks/block-covers.tsx` and a guide to `apps/web/components/blocks/block-guides.ts`. Both maps require every registered slug. Include the installed component name, features, usage, a working customization example, props, defaults and accessibility notes. The guide generates the install command, file paths, dependency list and basic example from the registry. Keep gallery artwork and documentation out of installed files.
5. Check the catalog, category, detail and standalone routes. Verify both themes, reduced motion, keyboard controls, phone and tablet sizing, copied source and the installation target. Test the local JSON in a disposable shadcn project before release.

## Customize Product Tour

Replace the demo by passing a screen and steps together. Use the screen’s original pixel dimensions. Divide each rectangle’s left offset and width by the image width, and its top offset and height by the image height. Multiply by 100 for the four values in `area`. Both theme images should share the same layout and aspect ratio.

| Setting | Behavior |
| --- | --- |
| `screen`, `address`, `frame` | Supply the image, optional dark image, address text and browser, rounded or bare frame. |
| `steps` | Set each title, description, focus area and optional hotspot, zoom, image or link. |
| `marker`, `accent` | Choose pulse, plus or number and a CSS color. |
| `cardWidth`, `cardRadius`, `className` | Adjust the desktop card and section styling. Narrow layouts place the text below the screen. |
| `autoplay`, `durationMs` | Start tour advances every eight seconds by default. Direct hotspot selection pauses at that step. |
| `startInView`, `loop`, `onComplete` | Opt into automatic start or repetition. Handle completion in a client component. |
