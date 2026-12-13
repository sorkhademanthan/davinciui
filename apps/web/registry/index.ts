export type ComponentCategory =
  | "Text Animations"
  | "Premium Components"
  | "Hero Backgrounds"
  | "Sound"
  | "Visual Effects"
  | "Preloaders"
  | "Interactions"
  | "Cursor Effects"
  | "Actions"
  | "Forms"
  | "Feedback"
  | "Navigation"
  | "Overlays"
  | "Data Display"
  | "Layout"
  | "Motion"
  | "Scroll";

export interface ComponentMetadata {
  title: string;
  description: string;
  category: ComponentCategory;
  extraCategories?: ComponentCategory[];
  slug: string;
  addedAt?: string;
  previewVideo?: string;
  previewImage?: string;
}

const NEW_BADGE_DURATION_MS = 5 * 24 * 60 * 60 * 1000; // 5 days

export function isNewComponent(component: ComponentMetadata): boolean {
  if (!component.addedAt) return false;
  const addedTime = new Date(component.addedAt).getTime();
  return Date.now() - addedTime < NEW_BADGE_DURATION_MS;
}

export const components: Record<string, ComponentMetadata> = {
  "circle-cursor": {
    title: "Circle Cursor",
    description:
      "A single solid orange follower circle with smooth inertia, viewport-wide tracking, and automatic touch-device disablement.",
    category: "Cursor Effects",
    slug: "circle-cursor",
    addedAt: "2026-09-20",
  },
  "chromatic-cursor": {
    title: "Chromatic Cursor",
    description:
      "A smooth RGB canvas cursor with glowing, independently customizable color trails.",
    category: "Cursor Effects",
    slug: "chromatic-cursor",
    addedAt: "2026-09-19",
  },
  "magic-cursor-pro": {
    title: "Magic Cursor Pro",
    description:
      "A spring-driven outlined cursor with tactile click feedback, blend-mode contrast, and automatic touch-device disablement.",
    category: "Cursor Effects",
    slug: "magic-cursor-pro",
    addedAt: "2026-09-19",
  },
  "electric-vijdi-cursor": {
    title: "Electric Vijdi Cursor",
    description:
      "A white-hot violet lightning cursor that crackles through recent pointer movement and decays without blocking interaction.",
    category: "Cursor Effects",
    slug: "electric-vijdi-cursor",
    addedAt: "2026-09-19",
  },
  "elastic-blob-cursor": {
    title: "Elastic Blob Cursor",
    description:
      "A soft white blob that chases the pointer with inertia, stretches along the direction of travel, and relaxes back into a circle.",
    category: "Cursor Effects",
    slug: "elastic-blob-cursor",
    addedAt: "2026-09-21",
  },
  "tubes-cursor": {
    title: "Tubes Cursor",
    description:
      "A bundle of glowing 3D neon tubes that chases the pointer with fluid inertia and soft bloom. Click to randomize the palette.",
    category: "Premium Components",
    extraCategories: ["Cursor Effects"],
    slug: "tubes-cursor",
    addedAt: "2026-09-15",
  },
  "geometric-trail-cursor": {
    title: "Geometric Trail Cursor",
    description:
      "A procedural wireframe cursor history on pure black — pointer movement extrudes twisting chains of outlined polygons, bright at the head and preserved as a long-lived dark geometric skeleton.",
    category: "Cursor Effects",
    slug: "geometric-trail-cursor",
    addedAt: "2026-09-21",
  },
  "hover-trail": {
    title: "Hover Trail",
    description:
      "Pointer movement leaves a ribbon of overlapping photographic stills, each rotated, faded, and stacked just above the last — a contact sheet dragged through the air with six rotation modes.",
    category: "Cursor Effects",
    extraCategories: ["Interactions"],
    slug: "hover-trail",
    addedAt: "2026-12-11",
  },
  "hover-transition": {
    title: "Hover Transition",
    description:
      "Eight polished hover transitions with per-card animation, direction, color, and content controls.",
    category: "Interactions",
    slug: "hover-transition",
    addedAt: "2026-08-08",
  },
  "fluid-particle-text": {
    title: "Fluid Particle Text",
    description:
      "Interactive particle typography sampled from rasterized text — solid at rest, liquid around your cursor.",
    category: "Text Animations",
    slug: "fluid-particle-text",
    addedAt: "2026-09-10",
  },
  "text-morph": {
    title: "Text Morph",
    description:
      "Centered fluid text transitions that inherit the surrounding typography and theme.",
    category: "Text Animations",
    slug: "text-morph",
    addedAt: "2026-08-02",
  },
  "encrypted-text": {
    title: "Encrypted Text",
    description:
      "A continuously scrambling cipher that decrypts from left to right into a readable message.",
    category: "Text Animations",
    slug: "encrypted-text",
    addedAt: "2026-09-11",
  },
  "gsap-text": {
    title: "GSAP Text",
    description:
      "A cinematic kinetic typography component that creates a layered 3D depth effect using continuous vertical text motion.",
    category: "Text Animations",
    extraCategories: ["Premium Components"],
    slug: "gsap-text",
    addedAt: "2026-09-03",
  },
  "glitch-liquid-text": {
    title: "Glitch Liquid Text",
    description:
      "GPU-rendered interactive typography on a liquid membrane — cursor-driven fluid distortion with chromatic glitch edges, light rays, and a magnetic custom cursor.",
    category: "Text Animations",
    slug: "glitch-liquid-text",
    addedAt: "2026-09-10",
  },
  "media-text-hover": {
    title: "Media Text Hover",
    description:
      "A split branding headline that opens an image or video window with a responsive spring hover interaction.",
    category: "Text Animations",
    slug: "media-text-hover",
    addedAt: "2026-09-13",
  },
  "shader-text": {
    title: "Shader Text",
    description:
      "WebGL fragment shaders clipped inside text glyphs via a dynamic SVG mask — twelve animated presets with fluid gradient and noise typography.",
    category: "Text Animations",
    slug: "shader-text",
    addedAt: "2026-09-11",
  },
  "text-video-mask": {
    title: "Text Video Mask",
    description:
      "Large typography where playing video shows only inside the glyphs — one continuous footage surface revealed through the type.",
    category: "Text Animations",
    slug: "text-video-mask",
    addedAt: "2026-09-11",
  },
  "random-text-reveal": {
    title: "Random Text Reveal",
    description:
      "Per-character text reveal in shuffled order on scroll — faint glyphs resolve randomly into solid type.",
    category: "Text Animations",
    slug: "random-text-reveal",
    addedAt: "2026-09-11",
  },
  "text-reveal": {
    title: "Text Reveal",
    description:
      "Scroll-scrubbed text reveals with spatial ordering, soft transitions, and character or word splitting.",
    category: "Text Animations",
    slug: "text-reveal",
    addedAt: "2026-09-12",
  },
  button: {
    title: "Button",
    description:
      "Versatile buttons with variants, sizes, loading states, and as-child link rendering.",
    category: "Actions",
    slug: "button",
    addedAt: "2026-09-04",
  },
  "button-group": {
    title: "Button Group",
    description:
      "Joined button segments sharing borders for toolbars and split actions.",
    category: "Actions",
    slug: "button-group",
    addedAt: "2026-09-04",
  },
  toggle: {
    title: "Toggle",
    description:
      "Two-state pill buttons with pressed styling and size variants.",
    category: "Actions",
    slug: "toggle",
    addedAt: "2026-09-04",
  },
  link: {
    title: "Link",
    description:
      "Typographic links with variants, underline treatments, and icon support.",
    category: "Actions",
    slug: "link",
    addedAt: "2026-09-04",
  },
  input: {
    title: "Input",
    description:
      "Text inputs with variants, invalid states, icons, and full RTL support.",
    category: "Forms",
    slug: "input",
    addedAt: "2026-09-04",
  },
  textarea: {
    title: "Textarea",
    description:
      "Multiline text inputs with auto sizing, invalid states, and RTL support.",
    category: "Forms",
    slug: "textarea",
    addedAt: "2026-09-04",
  },
  label: {
    title: "Label",
    description:
      "Accessible form labels with proper control association and styling.",
    category: "Forms",
    slug: "label",
    addedAt: "2026-09-04",
  },
  select: {
    title: "Select",
    description:
      "Custom dropdown selects with search, grouping, and keyboard navigation.",
    category: "Forms",
    slug: "select",
    addedAt: "2026-09-04",
  },
  checkbox: {
    title: "Checkbox",
    description:
      "Checkboxes with indeterminate state, descriptions, and invalid styling.",
    category: "Forms",
    slug: "checkbox",
    addedAt: "2026-09-04",
  },
  radio: {
    title: "Radio",
    description:
      "Radio options with grouped layouts, descriptions, and invalid styling.",
    category: "Forms",
    slug: "radio",
    addedAt: "2026-09-04",
  },
  switch: {
    title: "Switch",
    description: "Toggle switches with sizes, labels, and smooth thumb motion.",
    category: "Forms",
    slug: "switch",
    addedAt: "2026-09-04",
  },
  form: {
    title: "Form",
    description:
      "Validated forms with field wiring, error display, and submit handling.",
    category: "Forms",
    slug: "form",
    addedAt: "2026-09-04",
  },
  alert: {
    title: "Alert",
    description:
      "Callouts with five unmistakable tones, icon tiles, and action slots.",
    category: "Feedback",
    slug: "alert",
    addedAt: "2026-09-04",
  },
  toast: {
    title: "Toast",
    description:
      "Stacked notifications with variants, actions, and auto-dismiss.",
    category: "Feedback",
    slug: "toast",
    addedAt: "2026-09-04",
  },
  progress: {
    title: "Progress",
    description:
      "Determinate and indeterminate progress bars with sizes and tones.",
    category: "Feedback",
    slug: "progress",
    addedAt: "2026-09-04",
  },
  spinner: {
    title: "Spinner",
    description: "Loading spinners in five sizes with label support.",
    category: "Feedback",
    slug: "spinner",
    addedAt: "2026-09-04",
  },
  "wave-bars-loader": {
    title: "Wave Bars Loader",
    description:
      "A deterministic 4-bar traveling-wave loader with mint bars morphing through descending, flat, and ascending states.",
    category: "Motion",
    slug: "wave-bars-loader",
    addedAt: "2026-09-23",
  },
  skeleton: {
    title: "Skeleton",
    description: "Content placeholders with shimmer and configurable shapes.",
    category: "Feedback",
    slug: "skeleton",
    addedAt: "2026-09-04",
  },
  tabs: {
    title: "Tabs",
    description:
      "Tabbed interfaces with animated indicators and keyboard navigation.",
    category: "Navigation",
    slug: "tabs",
    addedAt: "2026-09-04",
  },
  breadcrumb: {
    title: "Breadcrumb",
    description:
      "Trail hierarchies with auto separators and self-collapsing overflow.",
    category: "Navigation",
    slug: "breadcrumb",
    addedAt: "2026-09-04",
  },
  pagination: {
    title: "Pagination",
    description:
      "Page navigation with ranges, ellipsis, and boundary controls.",
    category: "Navigation",
    slug: "pagination",
    addedAt: "2026-09-04",
  },
  sidebar: {
    title: "Sidebar",
    description:
      "App sidebars with collapsible sections, nesting, and mobile drawers.",
    category: "Navigation",
    slug: "sidebar",
    addedAt: "2026-09-04",
  },
  "navigation-menu": {
    title: "Navigation Menu",
    description: "A collection of links for navigating websites.",
    category: "Navigation",
    slug: "navigation-menu",
    addedAt: "2026-09-04",
  },
  "motion-hamburger": {
    title: "Motion Hamburger",
    description:
      "A premium animated hamburger toggle that morphs into a close icon with SVG path-drawing, elastic rotation, and an optional ring.",
    category: "Motion",
    slug: "motion-hamburger",
    addedAt: "2026-09-21",
  },
  "liquid-chrome-button": {
    title: "Liquid Chrome Button",
    description:
      "A circular WebGL liquid-metal button with a frosted glass lens, depth reflections, and springy hover feedback.",
    category: "Motion",
    slug: "liquid-chrome-button",
    addedAt: "2026-09-25",
  },
  "radial-fan-deck": {
    title: "Radial Fan Deck",
    description:
      "An editorial card deck that unfolds from a shared hinge into a full radial fan before folding back into a centered stack.",
    category: "Motion",
    slug: "radial-fan-deck",
    addedAt: "2026-09-22",
  },
  dialog: {
    title: "Dialog",
    description:
      "A window overlaid on either the primary window or another dialog window, rendering the content underneath inert.",
    category: "Overlays",
    slug: "dialog",
    addedAt: "2026-09-04",
  },
  "alert-dialog": {
    title: "Alert Dialog",
    description:
      "A modal interruption that demands acknowledgement — destructive confirmations with focus lock and escape handling.",
    category: "Overlays",
    slug: "alert-dialog",
    addedAt: "2026-09-04",
  },
  drawer: {
    title: "Drawer",
    description: "A drawer component for React. Built on top of Vaul.",
    category: "Overlays",
    slug: "drawer",
    addedAt: "2026-09-04",
  },
  popover: {
    title: "Popover",
    description: "Displays rich content in a portal, triggered by a button.",
    category: "Overlays",
    slug: "popover",
    addedAt: "2026-09-04",
  },
  tooltip: {
    title: "Tooltip",
    description:
      "A popup that displays information related to an element when the element receives keyboard focus or the mouse hovers over it.",
    category: "Overlays",
    slug: "tooltip",
    addedAt: "2026-09-04",
  },
  "dropdown-menu": {
    title: "Dropdown Menu",
    description:
      "Displays a menu to the user - such as a set of actions or functions - triggered by a button.",
    category: "Overlays",
    slug: "dropdown-menu",
    addedAt: "2026-09-04",
  },
  card: {
    title: "Card",
    description: "Displays a card with header, content, and footer.",
    category: "Data Display",
    slug: "card",
    addedAt: "2026-09-04",
  },
  badge: {
    title: "Badge",
    description:
      "Pills with nine tones, three sizes, status dots, and removable chips.",
    category: "Data Display",
    slug: "badge",
    addedAt: "2026-09-04",
  },
  avatar: {
    title: "Avatar",
    description:
      "Identity circles with sizes, presence badges, generative fallbacks, and auto-collapsing groups.",
    category: "Data Display",
    slug: "avatar",
    addedAt: "2026-09-04",
  },
  accordion: {
    title: "Accordion",
    description:
      "Keyboard-navigable disclosure stacks with animated panels and card layouts.",
    category: "Layout",
    slug: "accordion",
    addedAt: "2026-09-04",
  },
  "aspect-ratio": {
    title: "Aspect Ratio",
    description:
      "Responsive containers that preserve a fixed width-to-height ratio.",
    category: "Layout",
    slug: "aspect-ratio",
    addedAt: "2026-09-04",
  },
  carousel: {
    title: "Carousel",
    description: "A carousel with motion and swipe built using Embla.",
    category: "Layout",
    slug: "carousel",
    addedAt: "2026-09-04",
  },
  collapsible: {
    title: "Collapsible",
    description: "An interactive component which expands/collapses a panel.",
    category: "Layout",
    slug: "collapsible",
    addedAt: "2026-09-04",
  },
  "scroll-area": {
    title: "Scroll Area",
    description:
      "Augments native scroll functionality for custom, cross-browser styling.",
    category: "Layout",
    slug: "scroll-area",
    addedAt: "2026-09-04",
  },
  "shake-text": {
    title: "Shake Text",
    description:
      "A premium 3D layered text effect with four colored depth copies that move continuously behind a stable foreground.",
    category: "Text Animations",
    slug: "shake-text",
    addedAt: "2026-09-04",
  },
  "rolling-text": {
    title: "Rolling Text",
    description:
      "Mechanical slot-machine typography — every character is an independent clipped column rolling a vertical stack of its own glyphs into place.",
    category: "Text Animations",
    slug: "rolling-text",
    addedAt: "2026-09-12",
  },
  calendar: {
    title: "Calendar",
    description:
      "A dependency-free date picker with single and range selection, Jalali and Hijri calendar systems, time selects, presets, booked dates, week numbers, and full RTL support.",
    category: "Forms",
    slug: "calendar",
    addedAt: "2026-09-04",
  },
  combobox: {
    title: "Combobox",
    description:
      "An autocomplete dropdown with single and multiple selection, chips, grouped collections, custom rows, keyboard navigation, and RTL — dependency-free.",
    category: "Forms",
    slug: "combobox",
    addedAt: "2026-09-04",
  },
  "date-picker": {
    title: "Date Picker",
    description:
      "An input-anchored single-date picker with presets, time selects, booked dates, popup placement, and RTL — built on Calendar, dependency-free.",
    category: "Forms",
    slug: "date-picker",
    addedAt: "2026-09-04",
  },
  field: {
    title: "Field",
    description:
      "Compound form primitives — labels, descriptions, errors, groups, and layouts that compose around any control with shared ids and invalid state.",
    category: "Forms",
    slug: "field",
    addedAt: "2026-09-04",
  },
  "input-group": {
    title: "Input Group",
    description:
      "Compound field with dockable addons — icons, text, buttons, and hints arranged inline or stacked around an input or textarea.",
    category: "Forms",
    slug: "input-group",
    addedAt: "2026-09-04",
  },
  "input-otp": {
    title: "Input OTP",
    description:
      "One-time code input with per-digit slots, paste-to-fill, patterns, separators, completion callback, and RTL.",
    category: "Forms",
    slug: "input-otp",
    addedAt: "2026-09-04",
  },
  "native-select": {
    title: "Native Select",
    description:
      "A styled native select with grouped options, invalid and disabled states, and RTL — the OS picker on mobile, zero JavaScript.",
    category: "Forms",
    slug: "native-select",
    addedAt: "2026-09-04",
  },
  slider: {
    title: "Slider",
    description:
      "Pointer and keyboard multi-thumb slider with range fill, vertical layout, controlled values, and RTL mirroring.",
    category: "Forms",
    slug: "slider",
    addedAt: "2026-09-04",
  },
  "context-menu": {
    title: "Context Menu",
    description:
      "A cursor-anchored right-click menu with type-ahead, submenus, checkable states, and viewport-aware flipping. Opens on right-click, Ctrl+click, long-press, or Shift+F10.",
    category: "Overlays",
    slug: "context-menu",
    addedAt: "2026-09-04",
  },
  "hover-card": {
    title: "Hover Card",
    description:
      "A hover preview panel with intent delays, four sides, alignment control, keyboard support, and RTL.",
    category: "Overlays",
    slug: "hover-card",
    addedAt: "2026-09-04",
  },
  sheet: {
    title: "Sheet",
    description:
      "A modal side panel docked to any edge with directional motion, header/footer primitives, and RTL.",
    category: "Overlays",
    slug: "sheet",
    addedAt: "2026-09-04",
  },
  // Components
  "lens-drift-grid": {
    title: "Lens Drift Grid",
    description:
      "A dense draggable image wall warped as one continuous fisheye surface with weighted momentum and a gentle idle auto-drift.",
    category: "Visual Effects",
    extraCategories: ["Premium Components"],
    slug: "lens-drift-grid",
    addedAt: "2026-08-08",
  },
  "cms-media-bento": {
    title: "CMS Media Bento",
    description:
      "A CMS-ready media bento whose weighted slicing tree re-solves the whole composition around the tile you hover. Ten color portraits from the Spiral Media Gallery set, adaptive captions, and a keyboard-friendly lightbox.",
    category: "Premium Components",
    extraCategories: ["Layout"],
    slug: "cms-media-bento",
    addedAt: "2026-11-09",
  },
  "curved-inline-type": {
    title: "Curved Inline Type",
    description:
      "A sticky scroll stage where headline lines ride an invisible vertical drum, rising, flattening, and fading over the top with images and looping videos inline between words.",
    category: "Text Animations",
    extraCategories: ["Scroll"],
    slug: "curved-inline-type",
    addedAt: "2026-11-06",
  },
  "interactive-media-accordion": {
    title: "Interactive Media Accordion",
    description:
      "Sticky scroll-driven media accordion — each scroll band expands the next card while the rest collapse into pills.",
    category: "Interactions",
    slug: "interactive-media-accordion",
    addedAt: "2026-09-15",
  },
  "scroll-reveal-image": {
    title: "Scroll Reveal Image",
    description:
      "A scroll-scrubbed image sequence where each new frame arrives in a centered window before taking over the backdrop.",
    category: "Visual Effects",
    slug: "scroll-reveal-image",
    addedAt: "2026-09-15",
  },
  "stacked-scroll-gallery": {
    title: "Stacked Scroll Gallery",
    description:
      "Pinned layered media stack — the next panel rises from below and physically covers the current one, driven directly by scroll.",
    category: "Scroll",
    slug: "stacked-scroll-gallery",
    addedAt: "2026-09-15",
  },
  "scroll-timeline": {
    title: "Scroll Timeline",
    description:
      "Pinned fullscreen year timeline — vertical scroll collapses each panel horizontally via clip-path while the oversized year rotates around its bottom-left anchor, exposing the next era underneath.",
    category: "Scroll",
    slug: "scroll-timeline",
    addedAt: "2026-09-17",
  },
  "arc-carousel": {
    title: "Arc Carousel",
    description:
      "A drag, wheel, and keyboard driven fan of media riding a circular arc with tangent tiles, infinite wrap, and critically damped inertia.",
    category: "Premium Components",
    slug: "arc-carousel",
    addedAt: "2026-10-21",
  },
  "arcwave-carousel": {
    title: "Arcwave Carousel",
    description:
      "An infinite CSS-3D carousel with cards wrapped around the inside of a cylinder, featuring depth blur, drag, snap, autoplay, captions, and video.",
    category: "Premium Components",
    extraCategories: ["Interactions"],
    slug: "arcwave-carousel",
    addedAt: "2026-11-03",
  },
  "streamline-carousel": {
    title: "Streamline Carousel",
    description:
      "An infinite WebGL carousel on a single canvas; the flat centre stays level while cards grow taller at the edges and the strip bows outward, with an edge chromatic fringe that strengthens with speed. Drag, wheel, keyboard, click-to-focus, autoplay, and video built in.",
    category: "Premium Components",
    extraCategories: ["Interactions"],
    slug: "streamline-carousel",
    addedAt: "2026-11-03",
  },
  "depth-carousel-3d": {
    title: "Depth Carousel 3D",
    description:
      "An infinite 3D carousel in plain DOM and CSS 3D transforms; the active card sits centred and flat while neighbours fan out smaller, rotated, and pushed back in Z, swinging edge-on and disappearing. Frosted-glass edge blur, drag, swipe, wheel, keyboard, and click-to-focus built in.",
    category: "Premium Components",
    extraCategories: ["Interactions"],
    slug: "depth-carousel-3d",
    addedAt: "2026-11-03",
  },
  "tilt-flip-polaroid": {
    title: "Tilt Flip Polaroid",
    description:
      "A Polaroid print that tilts away from the pointer with a damped 3D spring and flips to a handwritten note on click, tap, or keyboard.",
    category: "Premium Components",
    extraCategories: ["Interactions"],
    slug: "tilt-flip-polaroid",
    addedAt: "2026-10-23",
  },
  "interactive-3d-svg": {
    title: "Interactive 3D SVG",
    description:
      "Any SVG becomes a holographic liquid-glass object: sampled contours, real extruded front, back, chamfer, and sidewalls, GPU flow and pointer ripples, thin-film iridescence, and precise RGB fringing.",
    category: "Premium Components",
    extraCategories: ["Visual Effects"],
    slug: "interactive-3d-svg",
    previewImage: "/preview-stills/interactive-3d-svg-light.webp",
    addedAt: "2026-12-12",
  },
  "crumpled-paper-reveal": {
    title: "Crumpled Paper Reveal",
    description:
      "A faceted paper wad that unfolds into a flat print with creases intact, driven by a procedural WebGL2 spring with hover, click, scroll, and in-view triggers.",
    category: "Visual Effects",
    extraCategories: ["Interactions"],
    slug: "crumpled-paper-reveal",
    addedAt: "2026-11-03",
  },
  "orbit-spiral-gallery": {
    title: "Orbit Spiral Gallery",
    description:
      "A compact, autoplaying image gallery that responds to scroll along a smooth 3D spiral.",
    category: "Premium Components",
    slug: "orbit-spiral-gallery",
    addedAt: "2026-08-08",
  },
  "infinite-image-gallery": {
    title: "Infinite Image Gallery",
    description:
      "A continuously rotating cylinder of image tiles built with CSS 3D transforms, filling the stage with a seamless editorial loop.",
    category: "Premium Components",
    extraCategories: ["Visual Effects"],
    slug: "infinite-image-gallery",
    addedAt: "2026-11-02",
  },
  "circular-gallery": {
    title: "Circular Gallery",
    description:
      "A cinematic 3D carousel of curved media panels orbiting on a themed stage, with drag, momentum, wheel, and click-through.",
    category: "Premium Components",
    extraCategories: ["Interactions"],
    slug: "circular-gallery",
    addedAt: "2026-11-04",
  },
  "hallway-gallery": {
    title: "Hallway Gallery",
    description:
      "A reflective WebGL corridor with image and video panels, scroll and drag navigation, and a focus viewer.",
    category: "Premium Components",
    extraCategories: ["Visual Effects", "Interactions"],
    slug: "hallway-gallery",
    previewImage: "/preview-stills/hallway-gallery-light.webp",
    addedAt: "2026-12-09",
  },
  "water-reflection-carousel": {
    title: "Water Reflection Carousel",
    description:
      "A theme-aware curved gallery of editorial image panels floating over a living water reflection, with drag, wheel, keyboard control, and a glass lens that refracts the panel under the cursor.",
    category: "Premium Components",
    extraCategories: ["Visual Effects", "Interactions"],
    slug: "water-reflection-carousel",
    addedAt: "2026-12-05",
  },
  "phone-stack-carousel": {
    title: "Phone Stack Carousel",
    description:
      "A metallic smartphone centred over an infinitely looping stack of overlapping media cards, with drag, wheel, swipe, and keyboard navigation and a liquid screen reveal.",
    category: "Premium Components",
    extraCategories: ["Interactions"],
    slug: "phone-stack-carousel",
    previewImage: "/preview-stills/phone-stack-carousel-light.webp",
    addedAt: "2026-12-10",
  },
  "particle-morph": {
    title: "Particle Morph",
    description:
      "A dense cloud of glowing particles that flows between a sphere, cube, pyramid, torus, galaxy, and wave, with curved arc transitions, swirl, dispersion, and bloom.",
    category: "Premium Components",
    extraCategories: ["Hero Backgrounds", "Visual Effects"],
    slug: "particle-morph",
    previewImage: "/preview-stills/particle-morph-light.webp",
    addedAt: "2026-12-12",
  },
  "curve-wall": {
    title: "Curve Wall",
    description:
      "A full-bleed wall of portrait media bowed into a soft lens, with drag momentum, a shared-wall hover lift, a spotlight vignette, and an in-place media viewer.",
    category: "Premium Components",
    extraCategories: ["Interactions"],
    slug: "curve-wall",
    addedAt: "2026-11-04",
  },
  "spiral-media-gallery": {
    title: "Spiral Media Gallery",
    description:
      "A 3D vertical helix of images that spins infinitely by drag, wheel, or arrow keys, with depth-based scale, opacity, and z-index written straight from one requestAnimationFrame loop.",
    category: "Premium Components",
    slug: "spiral-media-gallery",
    addedAt: "2026-11-07",
  },
  "3d-flow-gallery": {
    title: "3D Flow Gallery",
    description:
      "An infinite tunnel of image panels and a hairline grid, streamed toward the camera by wheel, drag, or auto-flow. Light and dark themes.",
    category: "Premium Components",
    slug: "3d-flow-gallery",
    addedAt: "2026-11-07",
  },
  "ambient-strip": {
    title: "Ambient Strip",
    description:
      "A horizontal portrait strip that expands the active frame while a blurred, full-bleed copy of the same artwork crossfades behind it — drag, wheel, keyboard, and center-snap on touch.",
    category: "Visual Effects",
    slug: "ambient-strip",
    addedAt: "2026-10-21",
  },
  // Hero Backgrounds
  "silk-aurora": {
    title: "Silk Aurora",
    description:
      "Premium WebGL hero background with satin-dark aurora ribbons, pearlescent highlights, fine grain, and cursor depth.",
    category: "Hero Backgrounds",
    extraCategories: ["Premium Components"],
    slug: "silk-aurora",
    addedAt: "2026-06-09",
  },
  "ink-flow": {
    title: "Ink Flow",
    description:
      "Slow native WebGL pigment flow inspired by fountain-pen ink dispersing through warm watercolor paper.",
    category: "Hero Backgrounds",
    extraCategories: ["Premium Components"],
    slug: "ink-flow",
    addedAt: "2026-09-13",
  },
  "soft-fluid-gradient": {
    title: "Soft Fluid Gradient",
    description:
      "A deep, hypnotic native WebGL background with an enormous looping ribbon of dark color and fluid illumination.",
    category: "Hero Backgrounds",
    slug: "soft-fluid-gradient",
    addedAt: "2026-09-14",
  },
  "neon-mesh-bg": {
    title: "Neon Mesh BG",
    description:
      "A dark cinematic WebGL background with an evolving purple neon mesh, fine pixel matrix, and soft atmospheric bloom.",
    category: "Premium Components",
    extraCategories: ["Hero Backgrounds"],
    slug: "neon-mesh-bg",
    addedAt: "2026-09-15",
  },
  "spectra-noise": {
    title: "Spectra Noise",
    description:
      "Luminous aurora folds with soft teal halos, pale green edges, fine grain, and moving scanlines.",
    category: "Hero Backgrounds",
    extraCategories: ["Premium Components"],
    slug: "spectra-noise",
    addedAt: "2026-09-14",
  },
  noiser: {
    title: "Noiser",
    description:
      "A crisp procedural SVG noise overlay with Gaussian, uniform, and colorized grain for hero backgrounds.",
    category: "Hero Backgrounds",
    slug: "noiser",
    addedAt: "2026-09-14",
  },
  "sunlight-effect": {
    title: "Sunlight Effect",
    description:
      "Animated multi-color rays radiating from a bright central glow, with adjustable density, reach, bloom, and motion.",
    category: "Premium Components",
    extraCategories: ["Hero Backgrounds"],
    slug: "sunlight-effect",
    addedAt: "2026-09-15",
  },
  "liquid-chrome": {
    title: "Liquid Chrome",
    description: "Premium fluid liquid metal shader background effect.",
    category: "Hero Backgrounds",
    extraCategories: ["Premium Components"],
    slug: "liquid-chrome",
    addedAt: "2026-06-24",
    previewVideo:
      "https://pub-a50e7f4ea75a4970a1738e50d53b6eb1.r2.dev/preview-videos/hero-backgrounds/liquidchrome.webm",
  },
  // Preloaders
  "fill-preloader": {
    title: "Fill Preloader",
    description:
      "A fullscreen bottom-up blue fill loader with a giant bottom-right percentage counter and a vertical slide-away reveal.",
    category: "Preloaders",
    slug: "fill-preloader",
    addedAt: "2026-09-18",
  },
  "staircase-preloader": {
    title: "Staircase Preloader",
    description:
      "A fullscreen orange stepped-curtain loader that exits upward with a left-to-right staircase edge and a top-right finish.",
    category: "Preloaders",
    slug: "staircase-preloader",
    addedAt: "2026-09-15",
  },
  "pixel-preloader": {
    title: "Pixel Preloader",
    description:
      "A fullscreen pixel-grid loader that takes over the viewport bottom-up behind a jagged orange frontier, with a top-left finish.",
    category: "Premium Components",
    extraCategories: ["Preloaders"],
    slug: "pixel-preloader",
    addedAt: "2026-09-15",
  },
  "editorial-wipe-preloader": {
    title: "Editorial Wipe Preloader",
    description:
      "A fullscreen forest-to-cream horizontal wipe with a giant split-tone counter and a vertical slide-away reveal.",
    category: "Preloaders",
    slug: "editorial-wipe-preloader",
    addedAt: "2026-09-18",
  },
  "geometric-preloader": {
    title: "Geometric Preloader",
    description:
      "A fullscreen geometric loader with nested rotating squares and a diamond-scale reveal.",
    category: "Preloaders",
    slug: "geometric-preloader",
    addedAt: "2026-09-15",
  },
  "cinematic-panel-preloader": {
    title: "Cinematic Panel Preloader",
    description:
      "A cinematic two-stage loader: heavy percentage with a thin red line on white, then a sliding panel reveal into a dark PRELOADER PRO hero.",
    category: "Preloaders",
    slug: "cinematic-panel-preloader",
    addedAt: "2026-09-19",
  },
  "glitch-shred-preloader": {
    title: "Glitch Shred Preloader",
    description:
      "A cinematic strip preloader: drifting portrait cards on near-black, a zero-padded counter, random glitch bursts, and a sliced-shred RGB exit.",
    category: "Preloaders",
    slug: "glitch-shred-preloader",
    addedAt: "2026-11-12",
  },
  "editorial-card-arc-preloader": {
    title: "Editorial Card Arc Preloader",
    description:
      "A theme-aware seven-card editorial preloader with a rising pile, fanned arc, percentage counter, centre-card lift, and a full-bleed 16:9 image expansion.",
    category: "Preloaders",
    slug: "editorial-card-arc-preloader",
    addedAt: "2026-11-13",
  },
  "masked-arc-preloader": {
    title: "Masked Arc Preloader",
    description:
      "A cinematic image preloader with masked typography, a seven-card 3D arc, featured full-bleed expansion, and split, lift, or iris reveals.",
    category: "Preloaders",
    slug: "masked-arc-preloader",
    addedAt: "2026-11-13",
  },
  "editorial-curtain-preloader": {
    title: "Editorial Curtain Preloader",
    description:
      "A theme-aware editorial curtain with a three-line tagline, a centered DAVINCIUI wordmark, and mirrored streams of portrait cards.",
    category: "Preloaders",
    slug: "editorial-curtain-preloader",
    addedAt: "2026-11-10",
  },
  // Visual Effects
  "pixel-wipe-carousel": {
    title: "Pixel Wipe Carousel",
    description:
      "An editorial image carousel with fast right-to-left mosaic wipes that resolve into crisp stills.",
    category: "Visual Effects",
    extraCategories: ["Premium Components"],
    slug: "pixel-wipe-carousel",
    addedAt: "2026-09-22",
  },
  "burn-plus": {
    title: "Burn Plus",
    description:
      "A WebGL organic burn/dissolve mask — warped multi-octave noise eats through a dark surface to reveal your media, driven by hover, scroll, tap, load, or direct control.",
    category: "Visual Effects",
    slug: "burn-plus",
    addedAt: "2026-09-24",
  },
  "cinematic-card-carousel": {
    title: "Cinematic Card Carousel",
    description:
      "A cinematic depth-based card gallery — one sharp hero portrait with progressively blurred, compressed neighbors and pointer-driven spring promotion.",
    category: "Visual Effects",
    extraCategories: ["Premium Components"],
    slug: "cinematic-card-carousel",
    addedAt: "2026-09-22",
  },
  "focus-carousel": {
    title: "Focus Carousel",
    description:
      "An infinite, horizontally centred media gallery where one sharp card holds focus while neighbours shrink, desaturate, and blur as a continuous function of distance.",
    category: "Visual Effects",
    extraCategories: ["Premium Components"],
    slug: "focus-carousel",
    addedAt: "2026-10-22",
  },
  "vertical-image-marquee": {
    title: "Vertical Image Marquee",
    description:
      "A seamless vertical editorial image strip with generous monochrome gutters and a theme-aware light or dark stage.",
    category: "Visual Effects",
    slug: "vertical-image-marquee",
    addedAt: "2026-09-23",
  },
  "wavy-flow-carousel": {
    title: "Wavy Flow Carousel",
    description:
      "An infinite horizontal ribbon of portrait media rendered in one WebGL canvas on your theme background — slides rise and grow taller on the crests, sink and shrink on the troughs, auto-scroll, drag with momentum, and answer the wheel.",
    category: "Premium Components",
    extraCategories: ["Scroll"],
    slug: "wavy-flow-carousel",
    addedAt: "2026-11-06",
  },
  "hover-cards": {
    title: "Hover Cards",
    description:
      "An editorial portrait row that expands the active card over a blurred, full-bleed image backdrop.",
    category: "Visual Effects",
    extraCategories: ["Premium Components"],
    slug: "hover-cards",
    addedAt: "2026-09-23",
  },
  "profile-carousel": {
    title: "Profile Carousel",
    description:
      "An editorial team carousel with full portrait cards, one traveling profile detail card, edge clipping, and seamless looping.",
    category: "Visual Effects",
    slug: "profile-carousel",
    addedAt: "2026-09-23",
  },
  "services-showcase": {
    title: "Services Showcase",
    description:
      "A layered portrait stack that unfolds on hover, tap, or keyboard activation, with subtle pointer depth and a display-only animated preview.",
    category: "Visual Effects",
    slug: "services-showcase",
    addedAt: "2026-09-23",
  },
  "glass-scene-dock": {
    title: "Glass Scene Dock",
    description:
      "A floating glass navigation dock pinned over scroll-driven gradient scenes with zero image dependencies — a travelling glass highlight glides between icons while scrolling crossfades the backdrop. Light/dark aware, photography optional per scene.",
    category: "Interactions",
    slug: "glass-scene-dock",
    addedAt: "2026-09-24",
  },
  "liquid-reveal-button": {
    title: "Liquid Reveal Button",
    description:
      "A substantial acid-yellow pill CTA with a pointer-driven black liquid reveal — the mask originates at the real cursor position, expands to full cover with spatially-masked two-tone text, then retracts toward the exit point.",
    category: "Interactions",
    slug: "liquid-reveal-button",
    addedAt: "2026-09-24",
  },
  "animated-metric": {
    title: "Animated Metric",
    description:
      "An editorial count-up statistic — the number eases to its exact final figure on viewport entry, with a subtle rise-and-fade entrance and a screen-reader-friendly final value.",
    category: "Motion",
    slug: "animated-metric",
    addedAt: "2026-09-24",
  },
  "nudge-button": {
    title: "Nudge Button",
    description:
      "A white pill CTA with a directional nudge interaction — concentric blue, red, and yellow rings burst from the pointer entry point before a white reveal pushes them out through the clipped edges.",
    category: "Interactions",
    slug: "nudge-button",
    addedAt: "2026-09-24",
  },
  "animated-pill-button": {
    title: "Animated Pill Button",
    description:
      "A black pill CTA with a directional liquid wipe — cyan bursts from the right-side dot with a curved leading edge while the dot morphs into an arrow circle and the label flips contrast inside the same mask.",
    category: "Interactions",
    slug: "animated-pill-button",
    addedAt: "2026-09-24",
  },
  "team-slide-reveal": {
    title: "Team Slide Reveal",
    description:
      "An editorial portrait card with a story sheet that rises into the frame and returns to the profile on demand.",
    category: "Interactions",
    slug: "team-slide-reveal",
    addedAt: "2026-09-24",
  },
  "character-field": {
    title: "Character Field",
    description:
      "A dense ambient surface of monospace glyphs that mutate independently on canvas.",
    category: "Hero Backgrounds",
    slug: "character-field",
    addedAt: "2026-09-14",
  },
  "pixel-flow": {
    title: "Pixel Flow",
    description:
      "Flowing violet light rendered through a fine, animated dithered pixel field.",
    category: "Hero Backgrounds",
    extraCategories: ["Premium Components"],
    slug: "pixel-flow",
    addedAt: "2026-09-14",
  },
  questionnaire: {
    title: "Questionnaire",
    description:
      "A multi-step questionnaire with single-choice, multiple-choice, freeform, and skippable questions.",
    category: "Forms",
    slug: "questionnaire",
    addedAt: "2026-09-07",
  },
  separator: {
    title: "Separator",
    description:
      "A visual divider between sections — horizontal by default, vertical inside row layouts.",
    category: "Data Display",
    slug: "separator",
    addedAt: "2026-09-07",
  },
  bubble: {
    title: "Bubble",
    description:
      "Conversational message bubbles with variants, alignment, grouping, and edge-anchored reactions.",
    category: "Data Display",
    slug: "bubble",
    addedAt: "2026-09-07",
  },
  "toggle-group": {
    title: "Toggle Group",
    description:
      "A set of two-state buttons for single or multiple selection with full keyboard support.",
    category: "Actions",
    slug: "toggle-group",
    addedAt: "2026-09-07",
  },
  attachment: {
    title: "Attachment",
    description:
      "File and image attachments with media, metadata, upload states, actions, and triggers.",
    category: "Data Display",
    slug: "attachment",
    addedAt: "2026-09-07",
  },
  chart: {
    title: "Chart",
    description:
      "Beautiful charts built on Recharts v3 with config-driven theming, tooltips, and legends.",
    category: "Data Display",
    slug: "chart",
    addedAt: "2026-09-07",
  },
  item: {
    title: "Item",
    description:
      "Versatile rows with media, title, description, and actions — groupable into lists.",
    category: "Data Display",
    slug: "item",
    addedAt: "2026-09-07",
  },
  "message-scroller": {
    title: "Message Scroller",
    description:
      "Chat scroll container with turn anchoring, live-edge follow, history preservation, and jumps.",
    category: "Data Display",
    slug: "message-scroller",
    addedAt: "2026-09-07",
  },
  empty: {
    title: "Empty",
    description:
      "Empty states with media, title, description, and actions for lists, search, and errors.",
    category: "Feedback",
    slug: "empty",
    addedAt: "2026-09-07",
  },
  menubar: {
    title: "Menubar",
    description:
      "Horizontal bar of dropdown menus with checkbox, radio, submenu, and shortcut support.",
    category: "Navigation",
    slug: "menubar",
    addedAt: "2026-09-07",
  },
  message: {
    title: "Message",
    description:
      "Conversation rows with avatar, alignment, header, and footer around any message surface.",
    category: "Data Display",
    slug: "message",
    addedAt: "2026-09-07",
  },
  marker: {
    title: "Marker",
    description:
      "Inline status, system notes, bordered rows, and labeled separators for conversations.",
    category: "Data Display",
    slug: "marker",
    addedAt: "2026-09-07",
  },
  "ambient-audio-toggle": {
    title: "Ambient Audio Toggle",
    description:
      "A visitor-controlled background music toggle with animated wave and bar visualizers, persistent playback, and keyboard-accessible controls.",
    category: "Sound",
    slug: "ambient-audio-toggle",
  },
  "interaction-sound-kit": {
    title: "Interaction Sound Kit",
    description:
      "Subtle generated interface sounds for trash, drop, confirm, and warning actions, with a mute control.",
    category: "Sound",
    slug: "interaction-sound-kit",
  },
  "keyboard-command-sounds": {
    title: "Keyboard Command Sounds",
    description:
      "Optional keypress and command feedback with an on/off toggle, live status, and a try-it input.",
    category: "Sound",
    slug: "keyboard-command-sounds",
  },
  "upload-sound-status": {
    title: "Upload Sound Status",
    description:
      "Sound-backed upload progress with speed, ETA, cancel, and completion feedback.",
    category: "Sound",
    slug: "upload-sound-status",
  },
  "voice-recorder": {
    title: "Voice Recorder",
    description:
      "Browser microphone capture with a live waveform, duration cap, and playback preview.",
    category: "Sound",
    slug: "voice-recorder",
  },
};

export function getComponent(slug: string) {
  return components[slug];
}

// ─────────────────────────────────────────────────────────────
// Featured order — best components first, everywhere.
// Cinematic Card Carousel stays #1. The rest is a fixed shuffled
// mix so categories don't clump (Premium / Visual / Text / Hero /
// Cursor / Preloader interleaved). Anything not listed falls back
// to alphabetical after the featured set.
// ─────────────────────────────────────────────────────────────
export const FEATURED_SLUGS = [
  "spiral-media-gallery",
  "text-video-mask",
  "focus-carousel",
  "depth-carousel-3d",
  "lens-drift-grid",
  "curved-inline-type",
  "circular-gallery",
  "water-reflection-carousel",
  "phone-stack-carousel",
  "particle-morph",
  "streamline-carousel",
  "cinematic-card-carousel",
  "gsap-text",
  "silk-aurora",
  "arc-carousel",
  "curve-wall",
  "glitch-liquid-text",
  "infinite-image-gallery",
  "arcwave-carousel",
  "neon-mesh-bg",
  "shake-text",
  "wavy-flow-carousel",
  "cms-media-bento",
  "pixel-flow",
  "pixel-preloader",
  "crumpled-paper-reveal",
  "hover-cards",
  "ambient-strip",
  "rolling-text",
  "orbit-spiral-gallery",
  "tilt-flip-polaroid",
  "media-text-hover",
  "sunlight-effect",
  "tubes-cursor",
  "pixel-wipe-carousel",
  "soft-fluid-gradient",
  "profile-carousel",
  "scroll-timeline",
  "electric-vijdi-cursor",
  "random-text-reveal",
  "scroll-reveal-image",
  "fill-preloader",
  "geometric-trail-cursor",
  // ── Shuffled tail — every remaining component in a fixed mixed
  // order so categories stay interleaved after the top 27.
  "burn-plus",
  "chromatic-cursor",
  "text-morph",
  "cinematic-panel-preloader",
  "glitch-shred-preloader",
  "editorial-card-arc-preloader",
  "editorial-curtain-preloader",
  "masked-arc-preloader",
  "liquid-reveal-button",
  "interactive-media-accordion",
  "services-showcase",
  "radial-fan-deck",
  "ink-flow",
  "magic-cursor-pro",
  "shader-text",
  "staircase-preloader",
  "glass-scene-dock",
  "motion-hamburger",
  "character-field",
  "circle-cursor",
  "fluid-particle-text",
  "geometric-preloader",
  "nudge-button",
  "hover-transition",
  "vertical-image-marquee",
  "liquid-chrome-button",
  "spectra-noise",
  "elastic-blob-cursor",
  "encrypted-text",
  "editorial-wipe-preloader",
  "team-slide-reveal",
  "animated-metric",
  "animated-pill-button",
  "text-reveal",
  "noiser",
  "wave-bars-loader",
] as const;

const FEATURED_RANK = new Map<string, number>(
  FEATURED_SLUGS.map((slug, index) => [slug, index]),
);

export function getFeaturedRank(slug: string): number {
  return FEATURED_RANK.get(slug) ?? Number.MAX_SAFE_INTEGER;
}

export function sortByFeatured<T extends { slug: string; title: string }>(
  items: T[],
): T[] {
  return [...items].sort((a, b) => {
    const rankDiff = getFeaturedRank(a.slug) - getFeaturedRank(b.slug);
    if (rankDiff !== 0) return rankDiff;
    return a.title.localeCompare(b.title);
  });
}
