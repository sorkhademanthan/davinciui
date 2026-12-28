"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, LayoutGrid, List } from "lucide-react";

const sections = [
  "Preview",
  "Features",
  "Installation",
  "Usage",
  "Customization",
  "Props",
];

export type BlockNavigationData = {
  links: { title: string; href: string }[];
  current: string;
};

export function BlockNavigation({
  links,
  current,
  onPreview,
}: BlockNavigationData & { onPreview: () => void }) {
  const router = useRouter();
  const [active, setActive] = useState("Preview");
  useEffect(() => {
    const anchors = [...sections].reverse().map((label) => ({
      label,
      element: document.getElementById(label.toLowerCase()),
    }));
    function update() {
      const section = anchors.find(
        ({ element }) => element && element.getBoundingClientRect().top <= 160,
      );
      setActive(section?.label ?? "Preview");
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return (
    <nav
      aria-label="Block documentation"
      className="sticky top-18 z-30 mb-4 flex items-center justify-between gap-2 border-y border-line bg-background py-2"
    >
      <label className="relative flex min-w-0 flex-1 items-center rounded-lg border border-line text-sm lg:hidden">
        <List className="pointer-events-none absolute left-3 hidden size-4 min-[380px]:block" />
        <select
          aria-label="Jump to section"
          value=""
          onChange={(event) => {
            const section = event.currentTarget.value;
            if (section === "preview") onPreview();
            window.location.hash = section;
          }}
          className="h-9 w-full cursor-pointer appearance-none rounded-lg bg-transparent pl-3 pr-7 min-[380px]:pl-9"
        >
          <option value="" disabled>
            On this page
          </option>
          {sections.map((label) => (
            <option key={label} value={label.toLowerCase()}>
              {label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 size-4" />
      </label>
      <div className="hidden items-center gap-5 text-sm font-medium text-muted-foreground lg:flex">
        {sections.map((label) => (
          <a
            key={label}
            href={`#${label.toLowerCase()}`}
            aria-current={active === label ? "location" : undefined}
            onClick={label === "Preview" ? onPreview : undefined}
            className="py-1.5 hover:text-foreground aria-[current=location]:text-foreground"
          >
            {label}
          </a>
        ))}
      </div>
      <label className="relative flex min-w-0 flex-[1.25] items-center rounded-lg border border-line text-sm lg:flex-none">
        <LayoutGrid className="pointer-events-none absolute left-3 hidden size-4 min-[380px]:block" />
        <select
          aria-label="Switch block"
          value={current}
          onChange={(event) => router.push(event.currentTarget.value)}
          className="h-9 w-full cursor-pointer appearance-none truncate rounded-lg bg-transparent pl-3 pr-7 min-[380px]:pl-9 lg:w-auto lg:max-w-72 lg:pr-9"
        >
          {links.map((link) => (
            <option key={link.href} value={link.href}>
              {link.title}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 size-4" />
      </label>
    </nav>
  );
}
