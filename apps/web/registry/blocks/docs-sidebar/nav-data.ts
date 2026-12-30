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

export type SidebarArticle = {
  overview: string;
  illustration?: boolean;
  notes?: readonly string[];
  command?: { label: string; text: string; description?: string };
  related?: readonly string[];
};

export type SidebarChild = {
  title: string;
  description: string;
  content?: SidebarArticle;
  href?: string;
};

export type SidebarItem = {
  title: string;
  description: string;
  content?: SidebarArticle;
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
        content: {
          illustration: true,
          overview:
            "Choose a component or a complete page section. The CLI adds the source files to your project, so you can edit the layout, styling and motion directly.",
          command: {
            label: "Install a component",
            description:
              "Try Text Morph in a project already set up with shadcn/ui.",
            text: "pnpm dlx shadcn@latest add https://www.davinciui.com/r/text-morph.json",
          },
          related: [
            "Getting started/Installation",
            "Components/Browse components",
            "Getting started/Theming",
          ],
        },
        description: "Animated React components and blocks you can customize.",
        href: "/docs",
        icon: Compass,
        children: [
          {
            title: "Overview",
            content: {
              overview:
                "Start with the component gallery or pick a complete block. Each registry item includes source code and declares the dependencies it needs.",
              related: [
                "Components/Browse components",
                "Getting started/Installation",
              ],
            },
            description:
              "The library at a glance and the ideas every component shares.",
          },
          {
            title: "Principles",
            content: {
              overview:
                "Keep the interface predictable, the source readable and motion purposeful.",
              notes: [
                "Respect reduced-motion preferences and preserve keyboard access.",
                "Use shared design tokens rather than fixed colours where possible.",
                "Keep interactions responsive and avoid unnecessary animation work.",
              ],
            },
            description:
              "The defaults that keep components accessible, fast and easy to theme.",
          },
          {
            title: "FAQ",
            content: {
              overview:
                "Components are installed as source rather than as a locked visual runtime. Check each component's documentation for its dependencies, usage and licence.",
              notes: [
                "Use a React project with the required styling setup.",
                "Review the licence and package dependencies before shipping.",
              ],
            },
            description:
              "Short answers about licensing, frameworks and customisation.",
          },
        ],
      },
      {
        title: "Installation",
        content: {
          overview:
            "Set up your project with shadcn/ui, then install a component from the DaVinciUI registry. The CLI places the source in your configured component directory and resolves dependencies.",
          command: {
            label: "Initialize shadcn/ui",
            description:
              "Run this from your project root if shadcn/ui is not configured yet.",
            text: "pnpm dlx shadcn@latest init",
          },
          notes: [
            "Check your components.json aliases before installation.",
            "Follow the linked installation guide to configure the registry.",
          ],
        },
        description:
          "Add the registry, install your first component and connect the styles.",
        href: "/docs/installation",
        icon: Download,
      },
      {
        title: "Theming",
        content: {
          overview:
            "Use CSS variables to keep colours and surfaces consistent. Each component can then inherit the light or dark theme from its parent.",
          notes: [
            "Set background, foreground and border tokens together.",
            "Test contrast and hover states in both themes.",
          ],
        },
        description:
          "Change colour, type and surfaces with one set of CSS variables.",
        href: "/docs/theming",
        icon: Palette,
      },
      {
        title: "CLI",
        content: {
          overview:
            "The shadcn CLI installs registry items into your project. Use an item’s installation command to add its source and declared dependencies.",
          command: {
            label: "Install a component",
            text: "pnpm dlx shadcn@latest add https://www.davinciui.com/r/text-morph.json",
          },
        },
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
        content: {
          overview:
            "Explore components by interaction and purpose. Open a preview to compare behaviour, inspect props and choose the right component for your project.",
        },
        description:
          "Every animated component, filtered by category and effect.",
        href: "/experience/components",
        icon: Boxes,
        children: [
          {
            title: "Basic",
            content: {
              overview:
                "Start with foundational controls such as buttons, form inputs and overlays. Keep their states and spacing consistent throughout your interface.",
            },
            description:
              "Buttons, inputs, dialogs and the foundational interface kit.",
            href: "/experience/components",
          },
          {
            title: "Text Animations",
            content: {
              overview:
                "Choose kinetic typography for headings or short pieces of content. Match the animation to the reading rhythm, and provide a static experience when reduced motion is enabled.",
            },
            description: "Kinetic type that stages headlines and reveals copy.",
            href: "/experience/components?tab=Text%20Animations",
          },
          {
            title: "Premium Components",
            content: {
              overview:
                "These components create richer visual experiences using canvas, three-dimensional rendering or advanced motion. Check the individual component’s dependencies and performance notes before adding it.",
            },
            description: "Signature hero pieces built with canvas and WebGL.",
            href: "/experience/components?tab=Premium%20Components",
          },
        ],
      },
      {
        title: "Accessibility",
        content: {
          overview:
            "Accessible components support keyboard navigation, clear focus indicators and readable contrast. Motion should never be required to understand or operate a control.",
          notes: [
            "Verify keyboard navigation and screen-reader labels.",
            "Test with reduced motion enabled.",
            "Check both light and dark themes.",
          ],
        },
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
        content: {
          overview:
            "Dashboard blocks combine navigation, controls and information into a working interface. Adapt the layout to your own data and application state.",
        },
        description:
          "Complete interfaces like focus timers and analytics decks.",
        href: "/blocks/dashboards",
        icon: LayoutDashboard,
      },
      {
        title: "Product tours",
        content: {
          overview:
            "Use product tours to introduce features in context. Keep the sequence focused and allow users to pause, revisit or skip steps.",
        },
        description:
          "Guided walkthroughs with hotspots, zoom and playback controls.",
        href: "/blocks/product-tours",
        icon: Compass,
      },
      {
        title: "Pricing",
        content: {
          overview:
            "Make plans easy to compare by aligning their prices, included features and primary actions. Keep billing periods and upgrade choices explicit.",
        },
        description:
          "Plan cards and billing comparisons with clear feature lists.",
        href: "/blocks/pricing",
        icon: CreditCard,
      },
      {
        title: "Footers",
        content: {
          overview:
            "Use a footer to organise secondary navigation, contact details and legal links. Ensure essential links remain visible on smaller screens.",
        },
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
        content: {
          overview:
            "The registry describes installable components and their files, dependencies and metadata. Registry items can be added to compatible projects using the shadcn CLI.",
        },
        description:
          "How installable items and shared dependencies are organised.",
        href: "/docs/registry",
        icon: Plug,
      },
      {
        title: "MCP",
        content: {
          overview:
            "The MCP integration lets compatible coding assistants discover component information and installation instructions from the library. Follow the setup guide for your client.",
        },
        description:
          "Connect the component catalogue to your AI coding assistant.",
        href: "/docs/mcp",
        icon: Sparkles,
      },
      {
        title: "Changelog",
        content: {
          overview:
            "Review new releases, improvements and fixes before choosing to update components in an existing project. Visit the full changelog for release details.",
        },
        description:
          "New components, improvements and fixes shipped to the library.",
        href: "/docs/changelog",
        icon: History,
      },
      {
        title: "GitHub",
        content: {
          overview:
            "Browse the source repository to inspect implementation details, open issues and follow development. Use the repository links for the latest contribution guidance.",
        },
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
