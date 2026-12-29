import {
  Accessibility,
  Blocks,
  BookOpen,
  Boxes,
  Compass,
  CreditCard,
  Download,
  Github,
  History,
  LayoutDashboard,
  LayoutGrid,
  Palette,
  PanelBottom,
  Plug,
  Sparkles,
  Terminal,
  type LucideIcon,
} from "lucide-react";

export type SidebarChild = {
  title: string;
  description: string;
  href?: string;
};

export type SidebarItem = {
  title: string;
  description: string;
  href?: string;
  icon: LucideIcon;
  children?: readonly SidebarChild[];
};

export type SidebarSection = {
  title: string;
  items: readonly SidebarItem[];
};

export type SidebarFooterLink = {
  label: string;
  href: string;
  icon: LucideIcon;
  current?: boolean;
};

export type SidebarAction = {
  label: string;
  href: string;
};

export const DEFAULT_TITLE = "Docs";

export const DEFAULT_ACTIVE_KEY = "Getting started/Introduction";

export const DEFAULT_ACTION: SidebarAction = {
  label: "Install",
  href: "/docs/installation",
};

export const DEFAULT_FOOTER_LINKS: readonly SidebarFooterLink[] = [
  { label: "Docs", href: "/docs", icon: BookOpen, current: true },
  { label: "Components", href: "/experience/components", icon: LayoutGrid },
  { label: "Blocks", href: "/blocks", icon: Blocks },
  {
    label: "GitHub",
    href: "https://github.com/sorkhademanthan/davinciui",
    icon: Github,
  },
];

export const sidebarSections: readonly SidebarSection[] = [
  {
    title: "Getting started",
    items: [
      {
        title: "Introduction",
        description:
          "What DavinciUI is, how the pieces fit together and where to begin.",
        href: "/docs",
        icon: Compass,
        children: [
          {
            title: "Overview",
            description:
              "The library at a glance and the ideas every component shares.",
          },
          {
            title: "Principles",
            description:
              "The defaults that keep components accessible, fast and easy to theme.",
          },
          {
            title: "FAQ",
            description:
              "Short answers about licensing, frameworks and customisation.",
          },
        ],
      },
      {
        title: "Installation",
        description:
          "Add the registry, install your first component and connect the styles.",
        href: "/docs/installation",
        icon: Download,
      },
      {
        title: "Theming",
        description:
          "Change colour, type and surfaces with one set of CSS variables.",
        href: "/docs/theming",
        icon: Palette,
      },
      {
        title: "CLI",
        description: "Search, add and update components from the terminal.",
        href: "/docs/cli",
        icon: Terminal,
      },
    ],
  },
  {
    title: "Components",
    items: [
      {
        title: "Browse components",
        description:
          "Every animated component, filtered by category and effect.",
        href: "/experience/components",
        icon: Boxes,
        children: [
          {
            title: "Basic",
            description:
              "Buttons, inputs, dialogs and the foundational interface kit.",
            href: "/experience/components",
          },
          {
            title: "Text Animations",
            description:
              "Kinetic type that stages headlines and reveals copy.",
            href: "/experience/components?tab=Text%20Animations",
          },
          {
            title: "Premium Components",
            description:
              "Signature hero pieces built with canvas and WebGL.",
            href: "/experience/components?tab=Premium%20Components",
          },
        ],
      },
      {
        title: "Accessibility",
        description:
          "Keyboard, focus and reduced-motion expectations across the library.",
        href: "/docs/guides/accessibility",
        icon: Accessibility,
      },
    ],
  },
  {
    title: "Blocks",
    items: [
      {
        title: "Dashboards",
        description:
          "Complete interfaces like focus timers and analytics decks.",
        href: "/blocks/dashboards",
        icon: LayoutDashboard,
      },
      {
        title: "Product tours",
        description:
          "Guided walkthroughs with hotspots, zoom and playback controls.",
        href: "/blocks/product-tours",
        icon: Compass,
      },
      {
        title: "Pricing",
        description:
          "Plan cards and billing comparisons with clear feature lists.",
        href: "/blocks/pricing",
        icon: CreditCard,
      },
      {
        title: "Footers",
        description:
          "Full-bleed footers with navigation, contact and newsletter forms.",
        href: "/blocks/footer",
        icon: PanelBottom,
      },
    ],
  },
  {
    title: "Resources",
    items: [
      {
        title: "Registry",
        description:
          "How installable items and shared dependencies are organised.",
        href: "/docs/registry",
        icon: Plug,
      },
      {
        title: "MCP",
        description:
          "Connect the component catalogue to your AI coding assistant.",
        href: "/docs/mcp",
        icon: Sparkles,
      },
      {
        title: "Changelog",
        description:
          "New components, improvements and fixes shipped to the library.",
        href: "/docs/changelog",
        icon: History,
      },
      {
        title: "GitHub",
        description:
          "Source code, issues and releases for the open-source project.",
        href: "https://github.com/sorkhademanthan/davinciui",
        icon: Github,
      },
    ],
  },
];

export function pageKey(section: string, ...parts: string[]) {
  return [section, ...parts].join("/");
}
