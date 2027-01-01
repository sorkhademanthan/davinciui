export type PricingComparisonVariant = "minimal" | "expanded";

export type ComparisonPlan = {
  name: string;
  price: string;
  cadence?: string;
  tagline?: string;
  cta?: string;
  href?: string;
  badge?: string;
  featured?: boolean;
};

export type ComparisonValue = boolean | string;

export type ComparisonFeature = {
  name: string;
  description?: string;
  values: readonly ComparisonValue[];
};

export type ComparisonGroup = {
  id?: string;
  name: string;
  description?: string;
  features: readonly ComparisonFeature[];
};

export const comparisonPlans: readonly ComparisonPlan[] = [
  {
    name: "Starter",
    price: "$0",
    cadence: "/month",
    tagline: "For personal projects and early ideas.",
    cta: "Start for free",
    href: "#",
  },
  {
    name: "Studio",
    price: "$32",
    cadence: "/month",
    tagline: "For small teams shipping client work every week.",
    cta: "Choose Studio",
    href: "#",
    badge: "Most popular",
    featured: true,
  },
  {
    name: "Scale",
    price: "$96",
    cadence: "/month",
    tagline: "For growing organizations that need control.",
    cta: "Choose Scale",
    href: "#",
  },
];

export const featureGroups: readonly ComparisonGroup[] = [
  {
    id: "workspace",
    name: "Workspace",
    description: "How projects and teammates are organized.",
    features: [
      {
        name: "Active projects",
        description:
          "How many active projects you can run at the same time.",
        values: ["3 projects", "Unlimited", "Unlimited"],
      },
      {
        name: "Unlimited collaborators",
        description:
          "Invite as many teammates as you like to every project.",
        values: [true, true, true],
      },
      {
        name: "Custom domains",
        description:
          "Serve your published work from your own domain name.",
        values: [false, true, true],
      },
      {
        name: "Team permissions",
        description:
          "Give members roles and control who can view or publish.",
        values: [false, true, true],
      },
      {
        name: "Version history",
        description:
          "Restore earlier versions of a project after a change.",
        values: ["7 days", "Unlimited", "Unlimited"],
      },
    ],
  },
  {
    id: "analytics",
    name: "Analytics",
    description: "Traffic, funnels and reporting for every project.",
    features: [
      {
        name: "Core analytics",
        description:
          "Page views, referrers and engagement for every project.",
        values: [true, true, true],
      },
      {
        name: "Funnel & retention reports",
        description:
          "See where visitors drop off and how often they return.",
        values: [false, true, true],
      },
      {
        name: "Custom dashboards",
        description:
          "Arrange the metrics your team follows on one screen.",
        values: [false, true, true],
      },
      {
        name: "Data export",
        description:
          "Take your analytics out as a spreadsheet or through the API.",
        values: ["CSV", "CSV & API", "CSV & API"],
      },
      {
        name: "Attribution windows",
        description:
          "Choose how far back a visit counts toward a conversion.",
        values: [false, "30 days", "Unlimited"],
      },
    ],
  },
  {
    id: "support",
    name: "Support & security",
    description: "How you reach the team and protect your account.",
    features: [
      {
        name: "Community support",
        description:
          "Ask questions and share answers with other builders.",
        values: [true, true, true],
      },
      {
        name: "Support channels",
        description: "Where you can reach the team when you need a hand.",
        values: ["Community", "Email & chat", "Priority & Slack"],
      },
      {
        name: "Response time",
        description: "Typical first response time for support requests.",
        values: ["Best effort", "Under 24h", "Under 2h"],
      },
      {
        name: "Single sign-on",
        description:
          "Connect an identity provider so the team signs in with SSO.",
        values: [false, false, true],
      },
      {
        name: "Audit logs",
        description:
          "A record of sign-ins, permission changes and exports.",
        values: [false, false, true],
      },
      {
        name: "Uptime SLA",
        description: "Contractual uptime commitment with service credits.",
        values: [false, "99.9%", "99.99%"],
      },
    ],
  },
  {
    id: "scale",
    name: "Scale & administration",
    description: "Limits, retention and hands-on help as you grow.",
    features: [
      {
        name: "API rate limit",
        description: "Maximum number of API requests included each day.",
        values: ["10k / day", "100k / day", "Unlimited"],
      },
      {
        name: "Data retention",
        description: "How long project history and reports stay available.",
        values: ["30 days", "1 year", "Custom"],
      },
      {
        name: "Enterprise integrations",
        description: "Connect warehouses, data lakes and internal tools.",
        values: [false, false, true],
      },
      {
        name: "Custom contracts",
        description:
          "Negotiate billing terms, invoicing and security reviews.",
        values: [false, false, true],
      },
      {
        name: "Designated success manager",
        description:
          "A named contact who reviews your rollout and roadmap.",
        values: [false, false, true],
      },
    ],
  },
];
