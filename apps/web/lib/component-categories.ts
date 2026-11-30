import { docsComponentCategories } from "@/config/docs";
import { getComponentUpdatedAt } from "@/lib/content-dates";
import { isHiddenComponentSlug } from "@/lib/hidden-components";
import {
  components,
  sortByFeatured,
  type ComponentCategory,
  type ComponentMetadata,
} from "@/registry";

export type CategoryMeta = {
  /** Short phrase used in the hub intro and metadata. */
  tagline: string;
  /** 2–3 sentence editorial intro. */
  intro: string;
  /** Concrete jobs this category is good for. */
  useCases: string[];
  /** Slugs of sibling categories to link next. */
  related: string[];
};

export const CATEGORY_META: Record<string, CategoryMeta> = {
  "Text Animations": {
    tagline: "Kinetic typography for headlines and labels",
    intro:
      "Text animations move the words themselves: morphing, revealing, scrambling, and replacing letters without swapping the surrounding layout. Use them for hero headlines, section intros, status labels, and any moment where type should carry the interaction.",
    useCases: [
      "Animated hero and section headings",
      "Text that reacts to hover, scroll, or pointer movement",
      "Replacing a static headline with a small piece of motion",
    ],
    related: ["Premium Components", "Visual Effects", "Hero Backgrounds", "Interactions"],
  },
  "Premium Components": {
    tagline: "Large, polished building blocks for product pages",
    intro:
      "Premium components are the bigger, more opinionated pieces: galleries, carousels, showcases, and hero-scale compositions. They combine layout, motion, and media, so they are a good starting point when the page itself needs to feel designed rather than assembled.",
    useCases: [
      "Portfolio and product galleries",
      "Marketing sections that need a focal interaction",
      "Replacing a custom animation build with readable source",
    ],
    related: ["Visual Effects", "Hero Backgrounds", "Interactions", "Scroll"],
  },
  "Hero Backgrounds": {
    tagline: "Full-bleed animated backdrops",
    intro:
      "Hero backgrounds fill the space behind a headline: gradients, meshes, ink, noise, and light sweeps. They are decorative by design, so each one should sit behind real content with sufficient contrast and a reduced-motion fallback.",
    useCases: [
      "Landing page hero sections",
      "Full-width section dividers",
      "Subtle atmosphere behind a product screenshot",
    ],
    related: ["Visual Effects", "Premium Components", "Text Animations", "Scroll"],
  },
  Sound: {
    tagline: "Optional audio feedback for interactions",
    intro:
      "Sound components add audio to UI events without making noise mandatory. They are built for user-initiated playback, with controls that let people mute or opt out, and they should never be the only way an interaction communicates.",
    useCases: [
      "Keyboard and command menu feedback",
      "Ambient audio toggles with a visible mute control",
      "Recording or upload status that benefits from audible cues",
    ],
    related: ["Interactions", "Actions", "Forms", "Feedback"],
  },
  "Visual Effects": {
    tagline: "Cinematic motion for images and surfaces",
    intro:
      "Visual effects apply motion to media and surfaces: ripples, trails, reveals, wipes, and parallax-style movement. They are strongest when one effect carries a section, rather than several competing for attention.",
    useCases: [
      "Image reveals and scroll-linked transitions",
      "Hero or gallery moments that need atmosphere",
      "Small hover effects that reward exploration",
    ],
    related: ["Premium Components", "Hero Backgrounds", "Text Animations", "Scroll"],
  },
  Preloaders: {
    tagline: "Entrance sequences and loading states",
    intro:
      "Preloaders cover the first frame of an experience: curtain reveals, pixel wipes, fill animations, and editorial entrances. Keep them short, skippable by reduced-motion settings, and tied to real loading work rather than an arbitrary delay.",
    useCases: [
      "First-load or route-change transitions",
      "Brand-led entrance sequences",
      "Loading states that need more character than a spinner",
    ],
    related: ["Visual Effects", "Feedback", "Motion", "Interactions"],
  },
  Interactions: {
    tagline: "Hover, click, and drag responses",
    intro:
      "Interaction components respond to a pointer or a tap: cards, buttons, docks, accordions, and carousels that change state. The best ones make the response obvious without hiding the underlying action or breaking keyboard access.",
    useCases: [
      "Hover cards and spotlight surfaces",
      "Buttons and docks with tactile feedback",
      "Draggable or expanding media sections",
    ],
    related: ["Actions", "Cursor Effects", "Premium Components", "Motion"],
  },
  "Cursor Effects": {
    tagline: "Custom pointer treatments",
    intro:
      "Cursor effects replace or decorate the pointer with a follower, trail, or ambient shape. Treat them as enhancement: the normal cursor and every click target must keep working, and touch devices should fall back to a standard interaction.",
    useCases: [
      "Portfolio and studio landing pages",
      "Creative sections where the pointer is part of the brand",
      "Subtle trails that follow real pointer movement",
    ],
    related: ["Interactions", "Visual Effects", "Hero Backgrounds", "Motion"],
  },
  Actions: {
    tagline: "Buttons, toggles, and direct controls",
    intro:
      "Actions are the controls people click to do something: buttons, button groups, toggles, and links. DavinciUI keeps these accessible first, then layers motion on top so the feedback is clear without becoming the whole interaction.",
    useCases: [
      "Primary and secondary calls to action",
      "Grouped controls with shared state",
      "Links and toggles that need a visible pressed state",
    ],
    related: ["Forms", "Interactions", "Feedback", "Navigation"],
  },
  Forms: {
    tagline: "Inputs, selects, and validation states",
    intro:
      "Form components cover the full input path: fields, selects, checkboxes, radios, switches, calendars, and sliders. They are controlled by default, work with native form submission, and should always pair a visual state with text or an accessible label.",
    useCases: [
      "Settings and account forms",
      "Date and option pickers",
      "Multi-step or validated data entry",
    ],
    related: ["Actions", "Feedback", "Overlays", "Data Display"],
  },
  Feedback: {
    tagline: "Status, progress, and empty states",
    intro:
      "Feedback components tell people what just happened or what to expect: alerts, toasts, progress bars, spinners, skeletons, and empty states. Use them to make system status visible, not as decoration.",
    useCases: [
      "Success and error messages",
      "Loading and skeleton states",
      "Empty or zero-result screens",
    ],
    related: ["Forms", "Overlays", "Actions", "Motion"],
  },
  Navigation: {
    tagline: "Tabs, menus, and page structure",
    intro:
      "Navigation components help people move through a product: tabs, breadcrumbs, pagination, sidebars, and menus. They should preserve expected keyboard behavior and current-page semantics before any visual customization.",
    useCases: [
      "In-page tabs and section switching",
      "Application sidebars and menu bars",
      "Pagination and breadcrumb trails",
    ],
    related: ["Layout", "Overlays", "Actions", "Data Display"],
  },
  Overlays: {
    tagline: "Dialogs, drawers, menus, and tooltips",
    intro:
      "Overlays layer content above the page: dialogs, alerts, drawers, sheets, popovers, dropdowns, context menus, and tooltips. Focus management and dismissal matter more than the entrance animation, so both are built into the component.",
    useCases: [
      "Confirmation and edit dialogs",
      "Mobile drawers and sheets",
      "Contextual menus and tooltips",
    ],
    related: ["Navigation", "Forms", "Feedback", "Layout"],
  },
  "Data Display": {
    tagline: "Cards, badges, tables, and content blocks",
    intro:
      "Data display components present information: cards, badges, avatars, separators, tables, charts, messages, and attachments. They are intentionally quiet so the content leads and the surrounding motion stays optional.",
    useCases: [
      "Dashboard cards and stat blocks",
      "User identity and attachment rows",
      "Lightweight charts and message threads",
    ],
    related: ["Layout", "Feedback", "Navigation", "Forms"],
  },
  Layout: {
    tagline: "Structure, sizing, and disclosure",
    intro:
      "Layout components define how content is arranged and revealed: accordions, carousels, collapsibles, aspect ratios, scroll areas, and large media grids. They are the quiet scaffolding that keeps a page stable while the more expressive components do their thing.",
    useCases: [
      "Collapsible FAQ or settings sections",
      "Media carousels and scroll regions",
      "Stable media boxes with a fixed aspect ratio",
    ],
    related: ["Navigation", "Data Display", "Overlays", "Premium Components"],
  },
  Motion: {
    tagline: "Small motion primitives and animated indicators",
    intro:
      "Motion components are compact, reusable animations: hamburger transforms, wave loaders, radial decks, and animated metrics. They are small enough to drop into existing UI without adopting a full animation framework.",
    useCases: [
      "Animated numbers and metrics",
      "Menu and loader micro-interactions",
      "Small state changes that deserve a transition",
    ],
    related: ["Feedback", "Interactions", "Text Animations", "Preloaders"],
  },
  Scroll: {
    tagline: "Scroll-linked movement and progress",
    intro:
      "Scroll components respond to scroll position: pinned timelines, stacked galleries, curved type, and scroll-driven reveals. They should degrade to readable static content when motion is reduced or JavaScript is unavailable.",
    useCases: [
      "Storytelling sections with pinned content",
      "Scroll progress indicators",
      "Galleries that reveal as the page moves",
    ],
    related: ["Visual Effects", "Premium Components", "Text Animations", "Layout"],
  },
};

export function categoryToSlug(category: string): string {
  return category.toLowerCase().replace(/\s+/g, "-");
}

export function getCategoryFromSlug(slug: string): string | undefined {
  return docsComponentCategories().find(
    (category) => categoryToSlug(category) === slug,
  );
}

export function getCategoryComponents(
  category: string,
): ComponentMetadata[] {
  return sortByFeatured(
    Object.values(components).filter(
      (component) =>
        !isHiddenComponentSlug(component.slug) &&
        (component.category === category ||
          component.extraCategories?.includes(category as ComponentCategory)),
    ),
  );
}

export function getCategoryMeta(category: string): CategoryMeta {
  return (
    CATEGORY_META[category] ?? {
      tagline: `React ${category.toLowerCase()} components`,
      intro: `Browse DavinciUI's ${category.toLowerCase()} components. Each page includes a live preview, install command, source code, props, and examples.`,
      useCases: ["Browse the live previews", "Copy the source you need"],
      related: docsComponentCategories().filter((item) => item !== category).slice(0, 4),
    }
  );
}

/** Latest real update across a category's component pages and sources. */
export function getCategoryUpdatedAt(category: string): string | undefined {
  let latest: string | undefined;
  for (const component of getCategoryComponents(category)) {
    const date = getComponentUpdatedAt(component.slug);
    if (date && (!latest || date > latest)) latest = date;
  }
  return latest;
}

export function getCategoryHubPath(category: string): string {
  return `/docs/categories/${categoryToSlug(category)}`;
}
