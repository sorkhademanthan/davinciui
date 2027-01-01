import type { BlockIndexName } from "@/registry/generated/block-index";

type Guide = {
  component: string;
  features: string[];
  usage: string;
  customization: string;
  example: string;
  props: [name: string, defaultValue: string, purpose: string][];
  accessibility: string;
};

export const guides = {
  "csv-data-pro": {
    component: "CsvDataPro",
    features: [
      "Browse customers with status tabs, search, plan/country filters, and clearable filter chips.",
      "Sort columns, select rows, toggle density and visible columns, and export the full or filtered CSV.",
      "Sticky header/footer with MRR, seats and average health summaries plus pagination controls.",
      "Responsive horizontal table layout with sticky customer column and theme-aware light/dark styling.",
    ],
    usage:
      "Use CsvDataPro for customer, subscriber or CRM datasets where operators need quick filtering and export. The demo ships with 72 sample rows and 13 rows per page.",
    customization:
      "Pass your own rows and title. Keep row fields (name, email, company, plan, status, mrr, seats, health, joined, country) or remap columns in the component. Wire Import/Export to your backend when data is not local.",
    example: `import CsvDataPro from "@/components/csv-data-pro"

const customers = [
  {
    id: "cus_1",
    name: "Rhea Kapoor",
    email: "rhea@northpeak.io",
    company: "Northpeak",
    plan: "Scale",
    status: "Active",
    mrr: 620,
    seats: 18,
    health: 88,
    joined: "2025-02-14",
    country: "India",
  },
]

export function CustomersBlock() {
  return <CsvDataPro title="Customers" data={customers} />
}`,
    props: [
      ["title", "Customers", "Heading shown above the table."],
      ["data", "Built-in 72 sample customers", "Array of customer rows used by tabs, filters, totals and export."],
      ["status", "Active | Trial | Paused | Churned", "Status value used for tabs, badges and row coloring."],
      ["className", "—", "Wrap the block in your own section to control outer spacing/width."],
    ],
    accessibility:
      "Tabs, search, filters, view controls, export menu, sort headers, row checkboxes and pagination are keyboard reachable. Controls include labels and visible focus/hover states.",
  },
  "dataflow-table": {
    component: "DataflowTable",
    features: [
      "Search people, departments, positions, offices and availability from one field.",
      "Filter by department, position, office and availability with clearable dropdown menus.",
      "Sort any column, export the current result set as CSV and switch between light and dark surfaces.",
      "Paginate long lists and collapse rows into labeled cards on small screens.",
    ],
    usage:
      "Use Dataflow Table for team directories, CRM exports or any CSV-shaped dataset that needs quick scanning. The default demo includes 32 sample rows and shows 11 rows per page.",
    customization:
      "Pass your own rows and title. Keep row keys as member, team, role, location and status, or rename the columns and data mapping in the component. Replace the CSV filename and hook Download CSV into your own export when data comes from an API.",
    example: `import DataflowTable from "@/components/dataflow-table"

const rows = [
  {
    member: "Mina Park",
    team: "Operations",
    role: "Program Manager",
    location: "Singapore",
    status: "Available",
  },
]

export function TeamDirectory() {
  return <DataflowTable title="Team directory" data={rows} />
}`,
    props: [
      ["title", "Turn CSV Data Into Interactive Tables", "Heading shown above the table card."],
      ["data", "Built-in sample rows", "Array of rows with member, team, role, location and status."],
      ["status", "Available | In a meeting | Out of office | Offline", "Controls the status dot color and label."],
      ["className", "—", "Add layout classes by wrapping the component in your own section."],
    ],
    accessibility:
      "Search, filters, sort buttons, pagination and theme toggle are keyboard reachable. Dropdowns close on Escape or outside click, and table rows expose labels in the mobile card layout.",
  },
  "alpine-footer": {
    component: "AlpineFooter",
    features: [
      "Brush across the letters or tap to grow pines, autumn trees and wildflowers. Choose Grow forest to fill the whole wordmark.",
      "Select the sun or moon to change the sky, cottage lights and windows independently of the page.",
      "Watch a cable car follow its line, birds cross the valley and fireflies light the treetops at night.",
      "The illustration uses Canvas 2D and your own font. No image downloads or animation packages are required.",
    ],
    usage:
      "Place a single footer after your main content. The default scene uses DavinciUI navigation. You can pause the scene, switch the time of day or clear the forest at any time after choosing Grow forest.",
    customization:
      "Replace the default links, including the legal links and contact address, before publishing. Use a short name with bold uppercase letters. The renderer reads the letter edges to position the trees and buildings. A density of 0 turns off the interactive forest.",
    example: `import { AlpineFooter } from "@/components/alpine-footer/alpine-footer"

export function StudioFooter() {
  return (
    <AlpineFooter
      wordmark="SUMMIT"
      heading="Meet us outside."
      action={{ label: "Plan a trip", href: "/trips" }}
      groups={[
        { title: "Visit", links: [
          { label: "Trail map", href: "/map" },
          { label: "Cabins", href: "/cabins" }
        ]},
        { title: "Studio", links: [
          { label: "Our story", href: "/about" }
        ]}
      ]}
      legal={[{ label: "Privacy", href: "/privacy" }]}
      density={1.3}
    />
  )
}`,
    props: [
      [
        "wordmark",
        "DAVINCIUI",
        "Name shown in the scene and credit. The drawing uses up to 16 uppercase characters.",
      ],
      ["heading", "Let’s build together.", "Heading above the main action."],
      ["action", "Get in touch", "A link with label and href."],
      [
        "groups",
        "DavinciUI links",
        "Array of groups with title and links. Each link needs a label and href.",
      ],
      ["legal", "Privacy, Terms", "Array of links in the bottom row."],
      ["credit", "None", "Optional React content after the copyright."],
      ["density", "1", "Tree density from 0 to 2."],
      ["className", "—", "Classes applied to the footer."],
      [
        "onBackToTop",
        "Window scroll",
        "Optional client callback for a custom scroll container.",
      ],
    ],
    accessibility:
      "Grow forest and the day and night controls work with a keyboard. Animation pauses offscreen. Reduced motion keeps the scene still and applies changes immediately. All links are ordinary HTML anchors.",
  },
  "product-tour-01": {
    component: "ProductTour",
    features: [
      "Start a timed walkthrough or select a hotspot to explore one detail at a time.",
      "Pan and zoom to a highlighted area while the surrounding screen dims.",
      "Pause, resume, jump between steps or replay the tour. Playback pauses when the screen leaves view.",
      "Use a separate dark image and dock the explanation below the screen on phones and tablets. The built-in Orbit dashboard switches to dedicated tablet and phone layouts.",
    ],
    usage:
      "Place the tour below a product introduction or inside an onboarding page. The default example includes the Orbit podcast dashboard and six steps.",
    customization:
      "Replace both images with screenshots of the same size and layout. Each area contains the left offset, top offset, width and height as percentages of the original screen. For a 1440 px image, a panel starting at 144 px has a left offset of 10.",
    example: `import { ProductTour } from "@/components/product-tour-01/product-tour-01"

export function StudioTour() {
  return (
    <ProductTour
      address="studio.example.com"
      screen={{
        src: "/studio.png", darkSrc: "/studio-dark.png",
        width: 1440, height: 900, alt: "Studio dashboard"
      }}
      marker="number"
      durationMs={6000}
      steps={[
        {
          title: "Open your projects",
          description: "Choose a project to see its latest files.",
          area: [2, 10, 18, 42], hotspot: [18, 12], zoom: 1.7
        },
        {
          title: "Share your work",
          description: "Invite someone to edit the project.",
          area: [80, 2, 18, 8], zoom: 2,
          link: { href: "/help/sharing", label: "Sharing guide" }
        }
      ]}
    />
  )
}`,
    props: [
      [
        "screen",
        "Orbit dashboard",
        "Provide src, alt, width and height. Add darkSrc for dark mode.",
      ],
      [
        "steps",
        "orbitSteps",
        "Each step needs a title, description and area. Optional fields include hotspot, zoom, image with src and alt, and link with href and label.",
      ],
      ["address", "studio.orbit.fm/audience", "Text in the browser bar."],
      ["frame", "browser", "Choose browser, rounded or bare."],
      ["marker", "pulse", "Choose pulse, number or plus."],
      [
        "autoplay",
        "true",
        "Advance after pressing Start tour. Hotspots always open paused.",
      ],
      [
        "startInView",
        "false",
        "Start once when at least 35% of the screen enters view.",
      ],
      ["durationMs", "8000", "Milliseconds per step, with a minimum of 1000."],
      ["loop", "false", "Repeat after the last timed step."],
      [
        "accent",
        "#fa5425",
        "CSS color for markers, the focus ring and progress.",
      ],
      [
        "cardWidth",
        "304",
        "Desktop card width in pixels, clamped from 240 to 500.",
      ],
      ["cardRadius", "18", "Corner radius in pixels."],
      ["className", "—", "Additional classes for the section."],
      [
        "onComplete",
        "—",
        "Called on Done or at the end of a non-looping tour. Pass this callback from a client component.",
      ],
    ],
    accessibility:
      "Use Tab to reach a hotspot. Left and right arrows change steps, Space toggles playback while the card has focus, and Escape returns to the starting control. Reduced motion disables automatic start and camera transitions.",
  },
  "pricing-01": {
    component: "Pricing01",
    features: [
      "Compare three plans with a price, billing period and feature checklist on every card.",
      "Reveal a short note above each card on hover or keyboard focus.",
      "Highlight a recommended tier with a Popular badge and use the entire card as a link.",
      "Stack the cards when the section is narrower than 1024 px.",
    ],
    usage:
      "Use this layout when every plan shares one billing period. The included cardPlans array contains Starter, Studio and Scale examples. Hover a card or focus it with Tab to see its note.",
    customization:
      "The demo links are placeholders. In this preview they jump here. Give every plan its own signup or checkout URL before publishing. The example below changes the recommended plan and connects each card to a signup page.",
    example: `import { Pricing01, cardPlans } from "@/components/pricing-01"

export function Plans() {
  const plans = cardPlans.map(plan => ({
    ...plan,
    highlighted: plan.name === "Scale",
    href: "/signup?plan=" + encodeURIComponent(plan.name),
  }))

  return (
    <Pricing01
      title="Choose your workspace"
      description="Start with a free account and upgrade as your team grows."
      plans={plans}
    />
  )
}`,
    props: [
      ["title", "A plan for every stage.", "Heading above the cards."],
      ["description", "Introductory copy", "Explain how to choose a tier."],
      [
        "plans",
        "cardPlans",
        "An array of PricingCardPlan objects. Give each plan a unique name and description.",
      ],
      [
        "plan.price / cadence",
        "$29 · /month",
        "Formatted strings displayed together. Change the currency and period here.",
      ],
      [
        "plan.features",
        "Per plan",
        "A list of included benefits. Keep each entry short.",
      ],
      ["plan.highlighted", "Studio only", "Show the Popular badge."],
      ["plan.hoverNote", "Per plan", "A short note revealed above the card."],
      [
        "plan.href",
        "#",
        "Destination for the whole card, including its action label.",
      ],
    ],
    accessibility:
      "Each card is one keyboard-accessible link. Keep essential terms in the visible description or feature list so touch users can read them without hovering.",
  },
  "pricing-02": {
    component: "Pricing02",
    features: [
      "Switch every tier between monthly and annual totals with one billing control.",
      "Animate price changes with staggered digits and a sliding selection indicator.",
      "Separate the price and action from the detailed list of benefits.",
      "Connect monthly and yearly selections to different checkout URLs.",
    ],
    usage:
      "Use this version for subscriptions with two billing periods. Try Yearly in the preview. The Studio price changes from $32 per month to $307 per year. The yearly value is the full annual total.",
    customization:
      "Supply both prices and both checkout URLs for each plan. The block displays the amounts you pass and does not calculate a discount. Update yearlyLabel to match your actual offer. Preview links jump here until you supply destinations.",
    example: `"use client"

import { Pricing02, billingPlans } from "@/components/pricing-02"

export function Subscriptions() {
  const plans = billingPlans.map(plan => {
    const url = "/checkout?plan=" + encodeURIComponent(plan.name)
    return {
      ...plan,
      monthlyHref: url + "&cycle=monthly",
      yearlyHref: url + "&cycle=yearly",
    }
  })

  return (
    <Pricing02
      plans={plans}
      defaultCycle="yearly"
      yearlyLabel="Annual billing"
    />
  )
}`,
    props: [
      [
        "plans",
        "billingPlans",
        "An array of BillingPlan objects with unique names and descriptions.",
      ],
      [
        "defaultCycle",
        "monthly",
        "Initial selection, either monthly or yearly.",
      ],
      [
        "yearlyLabel",
        "Yearly · save 20%",
        "Text on the annual billing control.",
      ],
      ["currencySymbol", "$", "Prefix displayed before each amount."],
      [
        "plan.monthlyPrice / yearlyPrice",
        "Per plan",
        "Numeric amounts charged for the full month or year.",
      ],
      [
        "plan.monthlyHref / yearlyHref",
        "#",
        "Separate destinations for each billing cycle.",
      ],
      [
        "plan.featured",
        "Studio only",
        "Apply the high-contrast action and highlighted panel.",
      ],
      ["plan.cta", "Per plan", "Action label above the feature list."],
      [
        "plan.includesLabel / features",
        "Per plan",
        "Heading and string array for included benefits.",
      ],
    ],
    accessibility:
      "Tab to the billing control, then use the arrow keys, Home or End to change the cycle. Reduced motion turns off the digit and selection animations.",
  },
  "pricing-03": {
    component: "Pricing03",
    features: [
      "Compare every plan side by side with a sticky header row that stays visible as you scroll.",
      "Filter to only the features that differ between plans, or collapse individual groups to shorten a long list.",
      "Explain each feature with an info button that opens a tooltip on hover, keyboard focus or tap.",
      "Switch plans in a native tablist on narrow screens instead of squeezing the table, with sticky plan tabs.",
      "Use the expanded variant for taglines and group descriptions or the minimal variant for a tighter table.",
    ],
    usage:
      "Use this layout when plans differ across many dimensions and a feature-by-feature table is clearer than cards. The default dataset compares three plans across four groups with 21 features, 18 of which differ. Toggle Show differences only or collapse a group to see how the table adapts; on mobile, the plan tabs replace the columns.",
    customization:
      "Pass your own plans and groups to replace the demo data. Each feature's values array maps to plans by position, so keep its length equal to the number of plans. Booleans render as a check or dash with hidden screen-reader labels, while strings render as written. Mark one plan as featured to highlight its column and select it first on mobile. Set variant, defaultDifferencesOnly, defaultCollapsedGroups or footnote to tune the initial state without changing the component.",
    example: `"use client"

import { Pricing03 } from "@/components/pricing-03"
import {
  comparisonPlans,
  featureGroups,
} from "@/components/pricing-03-data"

export function FeatureComparison() {
  const plans = comparisonPlans.map(plan => ({
    ...plan,
    href: "/signup?plan=" + encodeURIComponent(plan.name),
  }))

  return (
    <Pricing03
      plans={plans}
      groups={featureGroups}
      variant="expanded"
      defaultDifferencesOnly
    />
  )
}`,
    props: [
      [
        "plans",
        "comparisonPlans",
        "Array of plans shown as columns. Each plan accepts name, price, cadence, tagline, cta, href, badge and featured.",
      ],
      [
        "groups",
        "featureGroups",
        "Array of feature groups with name, optional id and description, and a features array.",
      ],
      [
        "variant",
        '"expanded"',
        'Use "expanded" to show plan taglines and group descriptions, or "minimal" for a tighter table.',
      ],
      ["title", "Every feature, side by side.", "Heading above the comparison."],
      [
        "description",
        "Introductory copy",
        "Short paragraph explaining how to read the comparison.",
      ],
      ["eyebrow", "Pricing", "Small label above the heading."],
      [
        "defaultDifferencesOnly",
        "false",
        "Start with the differences-only switch enabled.",
      ],
      [
        "defaultCollapsedGroups",
        "[]",
        "Group ids or names to start collapsed. Groups without an id fall back to their name.",
      ],
      [
        "footnote",
        "Prices in USD. Switch or cancel at any time.",
        "Small note below the table. Pass an empty string to hide it.",
      ],
      [
        "plan.href / cta",
        "#",
        "Destination and label for the plan's action in each header and mobile panel.",
      ],
      [
        "plan.featured / badge",
        "Studio only",
        "Highlight a plan column and show its badge. The featured plan is selected first on mobile.",
      ],
      [
        "feature.values",
        "Per plan",
        "Positional array matching plans. true and false render a check or dash with hidden screen-reader text; strings render as written.",
      ],
      [
        "feature.description",
        "—",
        "Adds an info button beside the feature name that reveals a tooltip.",
      ],
    ],
    accessibility:
      "The desktop table uses column and row headers, so each value is announced with its feature and plan. On mobile, Tab reaches the plan tabs and the arrow keys, Home and End switch plans; the switch and group toggles expose their state with aria-checked and aria-expanded. Info buttons open on focus and close on Escape or blur, with the tooltip linked through aria-describedby. Check and dash cells include hidden Included or Not included text, and state changes are announced politely.",
  },
  "focus-deck": {
    component: "FocusDeck",
    features: [
      "Choose a session length, start or pause the countdown and add five minutes at a time. The circular dial shows how much time remains.",
      "Use the arrows to switch between Fireside, Forest brook and Night garden. Press Play to hear the sound and drag the liquid slider vertically to adjust volume. Web Audio generates each sound locally. The animated ribbon responds to the low and high frequencies as you listen.",
      "Select the wind icon for six guided cycles. Follow the expanding and contracting orb. Each cycle includes a four-second inhale, seven-second hold and eight-second exhale.",
      "Complete a focus session to advance the day streak. The seven segments fill over a week and the number keeps counting consecutive days.",
    ],
    usage:
      "Place the deck in a dashboard or a standalone focus page. It adapts to its container. Changing duration or switching to breathing resets the timer. Quiet mode stops the deck’s ambience. Pressing Play on the sound player leaves quiet mode. Your device settings stay unchanged.",
    customization:
      "Set the initial minutes and give each profile a separate storage key. Only the last completion day, session count and streak are saved in this browser. Reloading resets the current countdown. Use onComplete in a client component to sync completed minutes. Adjust the palette and ribbon gradients in styles.ts or tune the crackles, bubbles and cricket chirps in sound.ts.",
    example: `"use client"

import { FocusDeck } from "@/components/focus-deck/focus-deck"

export function StudyRoom() {
  return (
    <FocusDeck
      minutes={45}
      storageKey="study-room"
      onComplete={(minutes) => console.log("Finished", minutes)}
    />
  )
}`,
    props: [
      [
        "minutes",
        "25",
        "Initial focus length in whole minutes from 1 to 90. The picker also offers 5, 15, 25, 45 and 60 minutes.",
      ],
      [
        "storageKey",
        "focus-deck-v1",
        "Local storage key for daily progress. If storage is unavailable, progress lasts until unmount.",
      ],
      [
        "onComplete",
        "—",
        "Receives the total focus minutes including extensions. Breathing cycles do not count.",
      ],
      ["className", "—", "Extra classes on the outer container."],
    ],
    accessibility:
      "Use Tab to reach each control and the arrow keys to change volume or duration. Screen readers announce timer state changes. Reduced motion stops the looping artwork and breathing animation while the text instructions continue.",
  },
  "wordmark-footer": {
    component: "WordmarkFooter",
    features: [
      "A full-bleed footer with a faint emblem and an oversized serif wordmark that scales to the footer's own width and height.",
      "Contact details, two link columns, a newsletter form, legal links and a back-to-top button adapt across mobile, tablet and desktop.",
      "The newsletter validates the email address and shows clear success or error states; pass `onSubscribe` to send it anywhere.",
      "Link lists dim their siblings on hover while the hovered or focused link stays bright and underlined.",
    ],
    usage:
      "Render one Wordmark Footer after your page content. On tablet and larger screens it fills at least one viewport height and aligns to the bottom, so short pages keep the footer grounded.",
    customization:
      "Set `wordmark` to change both the giant serif name and the copyright label. Override `contact`, `columns`, `newsletter` or `legal` to replace or merge the default content, and pass `copyright` or `credit` for custom copy. Set newsletter `badges` to an empty array to hide the MIT seal and shadcn registry mark.",
    example: `import { WordmarkFooter } from "@/components/wordmark-footer/wordmark-footer"

export function SiteFooter() {
  return (
    <WordmarkFooter
      wordmark="Studio"
      contact={{
        name: "Studio",
        description: ["Independent design practice", "Rotterdam"],
        links: [{ label: "hello@studio.com", href: "mailto:hello@studio.com" }],
      }}
      columns={[
        { title: "Explore", links: [
          { label: "Work", href: "/work" },
          { label: "About", href: "/about" }
        ]},
        { title: "Social", links: [
          { label: "Instagram", href: "https://instagram.com" },
          { label: "LinkedIn", href: "https://linkedin.com" }
        ]}
      ]}
      newsletter={{ prompt: "Sign-up for our newsletter" }}
      onSubscribe={async (email) => console.log(email)}
    />
  )
}`,
    props: [
      [
        "wordmark",
        "DavinciUI",
        "Name set in the giant serif wordmark and used in the default copyright line.",
      ],
      [
        "contact",
        "See defaults",
        "Merged over the default contact block: `title`, `name`, `description`, `links`, `meta` and `socials`.",
      ],
      [
        "columns",
        "Explore, Resources",
        "Link columns. Passing an array replaces the default columns entirely.",
      ],
      [
        "newsletter",
        "See defaults",
        "Merged over the default newsletter: `title`, `prompt`, `placeholder`, `buttonLabel`, `note`, `privacyLabel`, `privacyHref` and `badges`.",
      ],
      [
        "legal",
        "Privacy Policy",
        "Legal links shown beside the back-to-top control in the copy bar.",
      ],
      [
        "copyright",
        "© current year + wordmark",
        "Custom copyright content for the copy bar.",
      ],
      [
        "credit",
        "Built by Manthan Sorkhade",
        "Custom credit content for the copy bar.",
      ],
      [
        "onSubscribe",
        "—",
        "Called with the trimmed email address on submit. The button shows a success state unless the promise rejects.",
      ],
      [
        "onBackToTop",
        "Smooth scroll to top",
        "Override the back-to-top action. By default the page scrolls up smoothly, or instantly with reduced motion.",
      ],
      ["className", "—", "Extra classes on the outer footer element."],
    ],
    accessibility:
      "The footer is a labelled landmark with each link column grouped as a navigation region and headings for its titles. The email field has a screen-reader label and linked privacy note; errors use an alert role and success messages are announced politely. Focus outlines appear on links, inputs and buttons, and the back-to-top button has a padded hit area. The emblem and giant wordmark are hidden from assistive technology.",
  },
  "docs-sidebar": {
    component: "DocsSidebar",
    features: [
      "Pages switch in place. Selecting a link updates the breadcrumb, heading, overview copy and related links without a route change.",
      "Nested groups use independent, labelled disclosure buttons, compact child links and a clear selected-page surface. The active page scrolls into view.",
      "Search and the install link stay in the top bar. The collapsible sidebar and article scroll independently.",
      "A visible search field opens a ranked command palette with Command K or Control K, keyboard navigation, highlighted matches and focus restored on close.",
      "When the block is narrower than 620px, the sidebar opens as a drawer below the header.",
      "Readers can switch between pnpm, npm, Yarn and Bun for shadcn commands, copy the selected command and follow related links or step through pages in order.",
      "The sticky table of contents tracks the current section. On smaller screens a collapsible page section menu provides the same jump links.",
      "Both themes are supported through CSS variables. The block includes its own reading pane, so it also works as a standalone documentation shell.",
    ],
    usage:
      "Place the block inside a page that gives it a height, such as h-screen or a fixed-height preview. Choosing a page updates the built-in reading pane in place; pass onNavigate if you would rather route to a real URL. Most projects only need to edit nav-data.ts to match their own documentation.",
    customization:
      "Edit nav-data.ts to define sections, pages, descriptions, icons and footer links. Add children to an item for nested pages. Set content on a page or child to provide its overview, optional notes, terminal command and related page keys. Set content.illustration to true to show the component stack. Commands beginning with pnpm dlx shadcn@ include a package manager selector. Override the --sb-* CSS variables on the root to customize the interface palette. Use className to size the block when it is not in a full-height container. Interface icons come from lucide-react.",
    example: `"use client"

import { DocsSidebar } from "@/components/docs-sidebar/docs-sidebar"
import { sidebarSections } from "@/components/docs-sidebar/nav-data"

export function DocumentationShell() {
  return (
    <DocsSidebar
      title="Docs"
      sections={sidebarSections}
      defaultActive="Getting started/Introduction"
      className="h-screen"
      onNavigate={(page) => console.log(page.href)}
    />
  )
}`,
    props: [
      ["title", "Docs", "Documentation label next to the brand when space allows."],
      ["brandName", "DaVinciUI", "Product or organization name in the header."],
      [
        "sections",
        "sidebarSections",
        "Groups with a title and items. Each item takes a title, description, icon, optional href, optional content (SidebarArticle) and optional nested children.",
      ],
      [
        "defaultActive",
        "Getting started/Introduction",
        "Page selected on first render, matched as section title followed by page titles separated by slashes.",
      ],
      [
        "footerLinks",
        "Docs, Components, Blocks, GitHub",
        "Links pinned to the bottom of the sidebar. Mark one with current: true.",
      ],
      [
        "action",
        "Install → /docs/installation",
        "Action link in the header. Pass null to hide it.",
      ],
      [
        "onNavigate",
        "—",
        "Called with the chosen page's section, title, href and optional parent after it opens.",
      ],
      ["className", "—", "Extra classes on the outer container, such as a height."],
    ],
    accessibility:
      "The sidebar is a labelled navigation landmark with a separate breadcrumb landmark in the reading pane. The active page uses aria-current, while expandable groups expose aria-expanded and aria-controls and remove collapsed children from the tab order. Search behaves as a modal dialog with a listbox of options, arrow-key selection, Escape to close and focus returned to the trigger. Focus outlines stay visible on every control, and scrolling switches to an instant jump when reduced motion is requested.",
  },
} satisfies Record<BlockIndexName, Guide>;
