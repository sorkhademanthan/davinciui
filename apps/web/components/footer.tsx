"use client";

import AlpineFooter, {
  alpineGroups,
} from "@/registry/blocks/alpine-footer/alpine-footer";
import { siteConfig } from "@/lib/site";

const groups = alpineGroups.map((group) =>
  group.title === "Support"
    ? {
        ...group,
        links: [
          ...group.links,
          { label: "Use this footer", href: "/blocks/footer/alpine-footer" },
        ],
      }
    : group,
);

export function Footer() {
  function scrollToTop() {
    const lenis = (
      window as Window & {
        __lenis?: {
          scrollTo: (
            position: number,
            options: { immediate: boolean; force: boolean },
          ) => void;
        };
      }
    ).__lenis;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (lenis) lenis.scrollTo(0, { immediate: reduced, force: true });
    else window.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" });
  }
  return (
    <AlpineFooter
      wordmark="DavinciUI"
      groups={groups}
      className="[--alpine-height:clamp(30cqw,calc(100svh-338px),38cqw)]"
      onBackToTop={scrollToTop}
      credit={
        <span>
          · Crafted by{" "}
          <a
            className="underline underline-offset-4"
            href={siteConfig.author.portfolio}
            target="_blank"
            rel="noopener noreferrer"
          >
            {siteConfig.author.name}
          </a>
        </span>
      }
    />
  );
}
