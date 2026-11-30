import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";

import { Footer } from "@/components/footer";
import { SiteHeader } from "@/components/site-header";
import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-json-ld"
import { DocByline } from "@/components/doc-byline";
import { absoluteUrl, siteConfig } from "@/lib/site";
import { canonical, metaDescription } from "@/lib/seo";

const description = metaDescription(
  "DavinciUI is a free, open-source React component library by Manthan Sorkhade. Animated, accessible components you copy into your project.",
);

export const metadata: Metadata = {
  title: "About",
  description,
  alternates: canonical("/about"),
  openGraph: {
    title: "About DavinciUI",
    description,
    url: absoluteUrl("/about"),
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "About DavinciUI",
    description,
  },
};

const principles = [
  {
    title: "Copy, don't install",
    body: "Components live in your repository. Add one with the shadcn CLI, then edit it like any other file — no package to fight, no version to pin.",
  },
  {
    title: "Motion is part of the component",
    body: "Animation ships with the code, built with Framer Motion and tuned to respect reduced-motion preferences out of the box.",
  },
  {
    title: "Free and open",
    body: "MIT licensed. Use it at work, in side projects, or as the starting point for a system of your own.",
  },
] as const;

const elsewhere = [
  { label: "GitHub", href: siteConfig.repository, note: "Source, issues, releases" },
  { label: "X", href: siteConfig.author.twitter, note: "Build notes and new components" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/sorkhademanthan/", note: "Work and background" },
  { label: "manthansorkhade.in", href: "https://www.manthansorkhade.in/", note: "Portfolio and writing" },
] as const;

export default function AboutPage() {
  const schema = {
    "@context": "https://schema.org",
    "@type": ["AboutPage", "ProfilePage"],
    name: "About DavinciUI",
    description,
    url: absoluteUrl("/about"),
    dateModified: "2026-11-30",
    about: {
      "@type": "SoftwareApplication",
      name: siteConfig.name,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Cross-platform",
      url: siteConfig.url,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    mainEntity: {
      "@type": "Person",
      name: siteConfig.author.name,
      jobTitle: "Frontend developer",
      url: "https://www.manthansorkhade.in/",
      sameAs: [
        siteConfig.author.twitter,
        siteConfig.author.github,
        "https://www.linkedin.com/in/sorkhademanthan/",
      ],
      knowsAbout: [
        "React",
        "TypeScript",
        "Tailwind CSS",
        "Framer Motion",
        "Next.js",
        "UI design",
      ],
      worksFor: { "@type": "Organization", name: siteConfig.name, url: siteConfig.url },
    },
  };

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", path: "/" },
          { name: "About", path: "/about" },
        ]}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <SiteHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-28 sm:px-6 lg:px-8">
        <header className="border-b border-border pb-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
            About
          </p>
          <h1 className="mt-4 max-w-3xl font-serif text-5xl leading-[0.95] tracking-[-0.02em] sm:text-6xl md:text-7xl">
            A component library built in the open.
          </h1>
          <p className="mt-6 max-w-2xl text-[16px] leading-7 text-muted-foreground">
            DavinciUI is a free, open-source collection of animated React
            components. Each one ships with a live preview, documentation, and
            copy-paste source, so you can start with something finished and make
            it yours.
          </p>
          <DocByline date="2026-11-30" className="mt-4" />
        </header>

        <div className="grid gap-12 py-14 lg:grid-cols-[1fr_280px] lg:gap-16">
          <section aria-labelledby="what-you-get">
            <h2
              id="what-you-get"
              className="font-serif text-3xl leading-tight tracking-[-0.01em]"
            >
              What you get
            </h2>
            <div className="mt-8 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3">
              {principles.map((item) => (
                <div key={item.title} className="bg-background p-6">
                  <h3 className="text-[15px] font-semibold tracking-tight">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>

            <section aria-labelledby="how-its-made" className="mt-16">
              <h2
                id="how-its-made"
                className="font-serif text-3xl leading-tight tracking-[-0.01em]"
              >
                How it is made
              </h2>
              <div className="mt-6 max-w-2xl space-y-5 text-[15px] leading-7 text-muted-foreground">
                <p>
                  DavinciUI is built and maintained by one developer. New
                  components are designed in the open, tested in light and dark
                  themes, and documented before they ship.
                </p>
                <p>
                  The registry is the source of truth. Every component on this
                  site is generated from the same files the CLI installs, so the
                  preview you see and the code you copy never drift apart.
                </p>
              </div>
              <blockquote className="mt-10 border-l-2 border-foreground/15 pl-6 font-serif text-2xl leading-snug text-foreground sm:text-[28px]">
                The goal is not more components. It is fewer decisions between
                an idea and a working interface.
              </blockquote>
            </section>
          </section>

          <aside className="lg:pt-1">
            <div className="rounded-xl border border-border p-6">
              <div className="flex size-14 items-center justify-center rounded-full bg-muted font-serif text-2xl tracking-tight">
                MS
              </div>
              <p className="mt-5 text-[15px] font-semibold tracking-tight">
                {siteConfig.author.name}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Frontend developer and maintainer of DavinciUI
              </p>
              <p className="mt-4 text-sm leading-6 text-muted-foreground">
                I build interfaces for the web and write about the parts that are
                hard to get right.
              </p>
              <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                <a
                  href={siteConfig.author.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
                >
                  GitHub
                </a>
                <a
                  href={siteConfig.author.twitter}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
                >
                  X
                </a>
                <a
                  href="https://www.manthansorkhade.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium underline decoration-border underline-offset-4 transition-colors hover:text-foreground"
                >
                  Portfolio
                </a>
              </div>
            </div>
          </aside>
        </div>

        <section aria-labelledby="elsewhere" className="border-t border-border pt-12">
          <h2
            id="elsewhere"
            className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground"
          >
            Elsewhere
          </h2>
          <ul className="mt-6 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2">
            {elsewhere.map((item) => (
              <li key={item.label}>
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between gap-4 bg-background p-5 transition-colors hover:bg-muted/40"
                >
                  <span>
                    <span className="block text-[15px] font-medium">
                      {item.label}
                    </span>
                    <span className="mt-1 block text-sm text-muted-foreground">
                      {item.note}
                    </span>
                  </span>
                  <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-14 flex flex-col gap-4 border-t border-border pt-10 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-md text-[15px] leading-7 text-muted-foreground">
            Start with a component, or read how the library is put together.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/experience/components"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-foreground px-4 text-sm font-medium text-background transition-opacity hover:opacity-90"
            >
              Browse components
              <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/docs"
              className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-medium transition-colors hover:bg-muted"
            >
              Read the docs
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
