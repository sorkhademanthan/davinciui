import type { BlockCategoryItem, BlockRegistryItem } from "@/lib/blocks/types";

export const blockCategories = [
  {
    name: "product-tours",
    title: "Product Tours",
    description:
      "Guided walkthroughs that let visitors explore an interface at their own pace.",
  },
  {
    name: "pricing",
    title: "Pricing",
    description:
      "Pricing layouts for comparing plans, benefits, and purchase options clearly.",
  },
  {
    name: "dashboards",
    title: "Dashboards",
    description:
      "Interactive workspaces for tracking activity and managing everyday tasks.",
  },
  {
    name: "sidebar",
    title: "Sidebar",
    description:
      "Documentation sidebars with grouped navigation, nested pages, search and responsive drawers.",
  },
  {
    name: "integrations",
    title: "Integrations",
    description:
      "Connected ecosystem sections that present the tools and services a product works with.",
  },
  {
    name: "footer",
    title: "Footer",
    description:
      "Structured footers for navigation, product resources, company details, and legal links.",
  },
  {
    name: "header",
    title: "Header",
    description:
      "Navigation headers with branding, links, menus, and focused product actions.",
  },
  {
    name: "hero-section",
    title: "Hero Section",
    description:
      "High-impact introductions that pair product messaging with clear primary actions.",
  },
  {
    name: "logo-cloud",
    title: "Logo Cloud",
    description:
      "Customer, partner, and integration logo groups designed to establish trust quickly.",
  },
  {
    name: "feature",
    title: "Feature",
    description:
      "Flexible feature sections for explaining product value, workflows, and capabilities.",
  },
  {
    name: "faq",
    title: "FAQ",
    description:
      "Question and answer sections that resolve common concerns without adding clutter.",
  },
  {
    name: "testimonial",
    title: "Testimonial",
    description:
      "Customer stories, quotes, and proof sections that give products real-world credibility.",
  },
  {
    name: "call-to-action",
    title: "Call to Action",
    description:
      "Focused conversion sections that guide visitors toward the next meaningful step.",
  },
  {
    name: "not-found",
    title: "Not Found",
    description:
      "Polished not-found screens that help visitors recover and continue exploring.",
  },
] satisfies BlockCategoryItem[];

export const blocks = [
  {
    name: "product-tour-01",
    title: "Product Tour",
    description:
      "A guided walkthrough with animated zoom, interactive hotspots and playback controls.",
    type: "registry:block",
    categories: ["product-tours"],
    files: [
      {
        path: "blocks/product-tour-01/product-tour-01.tsx",
        target: "@components/product-tour-01/product-tour-01.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/product-tour-01/orbit-dashboard.tsx",
        target: "@components/product-tour-01/orbit-dashboard.tsx",
        type: "registry:component",
      },
    ],
    dependencies: ["lucide-react"],
    meta: {
      createdAt: "2026-12-27",
      previewClassName:
        "grid place-items-center bg-[#f3f1ef] dark:bg-[#101012]",
    },
  },
  {
    name: "pricing-01",
    title: "Pricing 01",
    description:
      "Three plan cards with hover notes, feature checklists and a popular plan badge.",
    type: "registry:block",
    categories: ["pricing"],
    files: [
      {
        path: "blocks/pricing-01/pricing-01.tsx",
        target: "@components/pricing-01.tsx",
        type: "registry:component",
      },
    ],
    dependencies: ["lucide-react"],
    meta: {
      createdAt: "2026-07-29",
    },
  },
  {
    name: "pricing-02",
    title: "Pricing 02",
    description:
      "Compare monthly and yearly prices with animated totals and tiered feature lists.",
    type: "registry:block",
    categories: ["pricing"],
    files: [
      {
        path: "blocks/pricing-02/pricing-02.tsx",
        target: "@components/pricing-02.tsx",
        type: "registry:component",
      },
    ],
    dependencies: ["lucide-react"],
    meta: {
      createdAt: "2026-07-29",
    },
  },
  {
    name: "dataflow-table",
    title: "Dataflow Table",
    description:
      "A searchable directory table with filters, sorting, CSV export and responsive cards.",
    type: "registry:block",
    categories: ["dashboards"],
    files: [
      {
        path: "blocks/dataflow-table/dataflow-table.tsx",
        target: "@components/dataflow-table.tsx",
        type: "registry:component",
      },
    ],
    dependencies: ["lucide-react"],
    meta: {
      createdAt: "2026-12-28",
      previewClassName: "grid items-center bg-[#ECEDEF] dark:bg-[#0A0A0B]",
    },
  },
  {
    name: "csv-data-pro",
    title: "CSV Data Pro",
    description:
      "A customer data table with status tabs, filters, column controls, CSV export and summary footer.",
    type: "registry:block",
    categories: ["dashboards"],
    files: [
      {
        path: "blocks/csv-data-pro/csv-data-pro.tsx",
        target: "@components/csv-data-pro.tsx",
        type: "registry:component",
      },
    ],
    dependencies: ["lucide-react"],
    meta: {
      createdAt: "2026-12-28",
      previewClassName: "grid items-center bg-[#F3F3F4] dark:bg-[#111113]",
    },
  },
  {
    name: "focus-deck",
    title: "Focus Deck",
    description:
      "A soft, tactile timer with a liquid volume slider, ambient sounds and guided breathing.",
    type: "registry:block",
    categories: ["dashboards"],
    files: [
      {
        path: "blocks/focus-deck/focus-deck.tsx",
        target: "@components/focus-deck/focus-deck.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/focus-deck/sound.ts",
        target: "@components/focus-deck/sound.ts",
        type: "registry:lib",
      },
      {
        path: "blocks/focus-deck/styles.ts",
        target: "@components/focus-deck/styles.ts",
        type: "registry:lib",
      },
    ],
    dependencies: ["lucide-react"],
    meta: {
      createdAt: "2026-12-27",
      previewClassName: "grid items-center bg-[#f4ebe3] dark:bg-[#2b211b]",
    },
  },
  {
    name: "docs-sidebar",
    title: "Docs Sidebar",
    description:
      "A monochrome documentation shell with collapsible navigation, ranked command search, a responsive reading pane, copyable commands and a scroll-synced table of contents.",
    type: "registry:block",
    categories: ["sidebar"],
    files: [
      {
        path: "blocks/docs-sidebar/docs-sidebar.tsx",
        target: "@components/docs-sidebar/docs-sidebar.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/docs-sidebar/nav-data.ts",
        target: "@components/docs-sidebar/nav-data.ts",
        type: "registry:lib",
      },
    ],
    dependencies: ["lucide-react"],
    meta: {
      createdAt: "2026-12-29",
      previewClassName: "flex h-[min(720px,100dvh)] flex-col",
    },
  },
  {
    name: "integrations-01",
    title: "Connected Ecosystem",
    description:
      "A calm integrations section with an editorial header, a twelve-logo grid and a centered call to action.",
    type: "registry:block",
    categories: ["integrations"],
    files: [
      {
        path: "blocks/integrations-01/integrations-01.tsx",
        target: "@components/integrations-01/integrations-01.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/integrations-01/logos.tsx",
        target: "@components/integrations-01/logos.tsx",
        type: "registry:lib",
      },
    ],
    dependencies: [],
    meta: {
      createdAt: "2026-12-30",
    },
  },
  {
    name: "alpine-footer",
    title: "Alpine Footer",
    description:
      "Grow a forest on your wordmark, follow the cable car and turn the alpine skyline from day to night.",
    type: "registry:block",
    categories: ["footer"],
    files: [
      {
        path: "blocks/alpine-footer/alpine-footer.tsx",
        target: "@components/alpine-footer/alpine-footer.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/alpine-footer/alpine-scene.ts",
        target: "@components/alpine-footer/alpine-scene.ts",
        type: "registry:lib",
      },
    ],
    dependencies: ["lucide-react"],
    meta: {
      createdAt: "2026-12-27",
      previewClassName: "flex flex-col justify-end",
    },
  },
  {
    name: "wordmark-footer",
    title: "Wordmark Footer",
    description:
      "A full-bleed footer with contact details, link columns, a newsletter form and an oversized serif wordmark over a faint emblem.",
    type: "registry:block",
    categories: ["footer"],
    files: [
      {
        path: "blocks/wordmark-footer/wordmark-footer.tsx",
        target: "@components/wordmark-footer/wordmark-footer.tsx",
        type: "registry:component",
      },
    ],
    dependencies: ["lucide-react"],
    meta: {
      createdAt: "2026-12-28",
      previewClassName: "flex flex-col justify-end",
    },
  },
] satisfies BlockRegistryItem[];
