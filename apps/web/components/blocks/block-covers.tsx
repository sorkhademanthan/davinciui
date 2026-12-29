import { FocusDeckCover } from "@/registry/blocks/focus-deck/focus-deck";
import { AlpinePanorama } from "@/registry/blocks/alpine-footer/alpine-footer";
import {
  FooterEmblem,
  FooterWordmark,
} from "@/registry/blocks/wordmark-footer/wordmark-footer";
import { OrbitDashboard } from "@/registry/blocks/product-tour-01/orbit-dashboard";
import { PricingCover } from "./pricing-cover";
import { LeafMark } from "@/registry/blocks/docs-sidebar/docs-sidebar";
import {
  DEFAULT_FOOTER_LINKS,
  sidebarSections,
} from "@/registry/blocks/docs-sidebar/nav-data";
import { ArrowUpRight, ChevronDown, Info, Search } from "lucide-react";
import type { BlockIndexName } from "@/registry/generated/block-index";

// Catalog artwork has no interactive elements or independent scroll containers.
function TourCover() {
  return (
    <div className="flex size-full items-center justify-center bg-[#f2efec] dark:bg-[#1c1b1b]">
      <div className="relative w-[77%] overflow-hidden rounded-[2cqw] border border-black/10 bg-white shadow-[0_2cqw_5cqw_-1cqw_#37200f38] dark:border-white/10 dark:bg-zinc-800 dark:shadow-black/60">
        <div className="flex gap-[.6cqw] border-b border-black/10 p-[1cqw] dark:border-white/10">
          {["#ff625a", "#ffbd44", "#28c840"].map((color) => (
            <span
              key={color}
              className="size-[.9cqw] rounded-full"
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
        <OrbitDashboard />
        {[
          [15, 21],
          [61, 37],
          [92, 30],
          [55, 75],
        ].map(([left, top]) => (
          <span
            key={left}
            style={{ left: left + "%", top: top + "%" }}
            className="absolute size-[2cqw] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-[#fa5425] ring-[.9cqw] ring-orange-500/20"
          />
        ))}
      </div>
    </div>
  );
}

function AlpineCover() {
  return (
    <div className="flex size-full flex-col justify-end bg-[#dce8f2] text-[#132639] dark:bg-[#111933] dark:text-white">
      <div className="flex items-center justify-between px-[4cqw] pb-[2cqw]">
        <div className="text-[3.7cqw] font-semibold tracking-[-.06em]">
          Let’s build together.
        </div>
        <div className="flex gap-[2cqw] text-[1.55cqw] font-medium">
          <span>Explore</span>
          <span>Resources</span>
          <span>Community</span>
          <span>Support</span>
        </div>
      </div>
      <AlpinePanorama still />
    </div>
  );
}

function WordmarkFooterCover() {
  return (
    <div className="relative flex size-full flex-col justify-end overflow-hidden bg-[#241f19] font-sans text-[#f7f3ef]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center text-[#514538] opacity-[0.22] [container-type:size]"
      >
        <FooterEmblem className="w-[max(125cqw,125cqh)] max-w-none shrink-0" />
      </div>
      <div className="relative px-[4.5cqw] pt-[7cqw]">
        <div className="grid grid-cols-[1.15fr_.75fr_1.4fr] gap-[3cqw]">
          <div>
            <p className="mb-[2.2cqw] text-[1.15cqw] leading-[1.5] tracking-[0.01em] text-[#f7f3ef]/70">
              Contact
            </p>
            <div className="text-[1.25cqw] leading-[1.25]">
              <p>DavinciUI</p>
              <p>Open source UI library</p>
              <p>React and Tailwind CSS</p>
              <p>sorkhademanthan@gmail.com</p>
              <p>davinciui.com</p>
              <div className="h-[1.25em]" />
              <p>Registry: @davinciui</p>
              <p>License: MIT</p>
            </div>
          </div>
          <div>
            <p className="mb-[2.2cqw] text-[1.15cqw] leading-[1.5] tracking-[0.01em] text-[#f7f3ef]/70">
              Explore
            </p>
            <div className="font-serif text-[2.9cqw] leading-[1.18]">
              <p>Components</p>
              <p>Blocks</p>
              <p>Documentation</p>
              <p>Guides</p>
              <p>About</p>
            </div>
          </div>
          <div>
            <p className="mb-[2.2cqw] text-[1.15cqw] leading-[1.5] tracking-[0.01em] text-[#f7f3ef]/70">
              Newsletter
            </p>
            <p className="text-[1.25cqw] leading-[1.25]">
              Sign-up for our newsletter
            </p>
            <div className="relative mt-[1.6cqw] flex h-[5cqw] items-center justify-between rounded-full bg-[#514538] pr-[.55cqw] pl-[1.8cqw] text-[1.25cqw] text-[#f7f3ef]/55">
              Email
              <span className="flex h-[4cqw] items-center gap-[.6cqw] rounded-full bg-[#241f19] px-[1.4cqw] text-[1.15cqw] font-medium text-[#f7f3ef]">
                Sign-up
                <span aria-hidden="true">→</span>
              </span>
            </div>
            <p className="mt-[1.4cqw] text-[.95cqw] leading-[1.15] text-[#f7f3ef]/75">
              By subscribing to the newsletter, you agree to our{" "}
              <span className="underline underline-offset-2">
                privacy policy
              </span>
              .
            </p>
            <div className="mt-[3.6cqw] flex items-center gap-[1.4cqw]">
              <span className="inline-grid h-[4.6cqw] w-[4.6cqw] place-items-center border border-current text-[#f7f3ef]">
                <span className="flex flex-col items-center gap-[.3cqw] leading-none">
                  <FooterEmblem className="size-[1.45cqw]" />
                  <span className="text-[.75cqw] font-semibold tracking-[0.08em]">
                    MIT
                  </span>
                </span>
              </span>
              <span className="inline-flex items-center gap-[.55cqw] leading-none">
                <span className="text-[2.5cqw] font-semibold leading-none tracking-[-0.05em]">
                  shadcn
                </span>
                <span className="max-w-[5.4cqw] text-[.75cqw] leading-[1.15]">
                  registry
                </span>
              </span>
            </div>
          </div>
        </div>
        <div className="mt-[5cqw]">
          <FooterWordmark wordmark="DavinciUI" />
        </div>
      </div>
      <div className="relative flex items-center justify-between px-[4.5cqw] py-[3.4cqw] text-[1.2cqw] leading-[1.15]">
        <span>© 2026 DavinciUI</span>
        <span>Privacy Policy</span>
        <span>Back to top</span>
        <span>Built by Manthan Sorkhade</span>
      </div>
    </div>
  );
}

function DocsSidebarCover() {
  return (
    <div className="flex size-full overflow-hidden bg-[#f5f5f6] text-[#111111] dark:bg-[#141415] dark:text-[#f5f5f6]">
      <div className="flex w-[30%] shrink-0 flex-col border-r border-black/[.08] bg-white dark:border-white/10 dark:bg-[#212122]">
        <div className="flex h-[9.4cqw] shrink-0 items-center gap-[1.2cqw] border-b border-black/[.08] px-[2.3cqw] dark:border-white/10">
          <LeafMark className="size-[2.5cqw] shrink-0" />
          <span
            aria-hidden="true"
            className="h-[2.2cqw] w-px rounded-full bg-black/15 dark:bg-white/15"
          />
          <span className="text-[1.95cqw] leading-none tracking-[-0.014em] [font-weight:510]">
            Docs
          </span>
          <span className="ml-auto flex h-[3.2cqw] items-center gap-[0.65cqw] rounded-[0.8cqw] border border-black/[.08] bg-[#f5f5f6] px-[0.85cqw] text-[1.1cqw] leading-none text-black/45 dark:border-white/10 dark:bg-[#141415] dark:text-white/45">
            <Search className="size-[1.5cqw]" strokeWidth={1.75} aria-hidden="true" />
            <span className="tracking-[0.02em]">⌘K</span>
          </span>
        </div>
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <div className="flex flex-col gap-[1.7cqw] px-[1.9cqw] pt-[2.2cqw]">
            {sidebarSections.map((section, sectionIndex) => (
              <div key={section.title} className="flex flex-col gap-[0.5cqw]">
                <div className="px-[0.8cqw] text-[1.2cqw] leading-none tracking-[-0.004em] [font-weight:510] text-black/40 dark:text-white/40">
                  {section.title}
                </div>
                {section.items
                  .slice(0, sectionIndex === 0 ? 4 : 1)
                  .map((item, itemIndex) => {
                    const active = sectionIndex === 0 && itemIndex === 0;
                    const expanded = itemIndex === 0;
                    const Icon = item.icon;
                    return (
                      <div key={item.title}>
                        <div
                          className={`flex h-[3.5cqw] items-center gap-[1.25cqw] rounded-[0.8cqw] px-[0.9cqw] text-[1.58cqw] leading-none tracking-[-0.01em] [font-weight:510] ${
                            active
                              ? "bg-[#111111] text-[#f5f5f6] shadow-sm dark:bg-[#f5f5f6] dark:text-[#141415]"
                              : "text-black/55 dark:text-white/55"
                          }`}
                        >
                          <Icon
                            className={`size-[1.75cqw] shrink-0 ${
                              active ? "opacity-95" : "opacity-60"
                            }`}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.title}</span>
                          {active ? (
                            <ChevronDown
                              className="ml-auto size-[1.5cqw] shrink-0 opacity-70"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          ) : null}
                        </div>
                        {expanded && item.children?.length ? (
                          <div className="relative mt-[0.4cqw] flex flex-col gap-[0.35cqw] pl-[3.5cqw]">
                            <span
                              aria-hidden="true"
                              className="absolute bottom-[1.3cqw] left-[1.7cqw] top-[0.1cqw] w-px bg-black/10 dark:bg-white/10"
                            />
                            {item.children.map((child) => (
                              <div
                                key={child.title}
                                className="relative flex h-[2.6cqw] items-center pr-[0.8cqw] text-[1.48cqw] leading-none text-black/45 dark:text-white/45"
                              >
                                <span
                                  aria-hidden="true"
                                  className="absolute left-[-1.8cqw] top-1/2 h-px w-[1.25cqw] bg-black/10 dark:bg-white/10"
                                />
                                <span className="truncate">{child.title}</span>
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
              </div>
            ))}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[6cqw] bg-gradient-to-t from-white via-white/85 to-transparent dark:from-[#212122] dark:via-[#212122]/85"
          />
        </div>
        <div className="flex h-[6.6cqw] shrink-0 items-center justify-between gap-[0.8cqw] border-t border-black/[.08] px-[1.7cqw] text-[1.08cqw] leading-none tracking-[-0.01em] [font-weight:510] text-black/50 dark:border-white/10 dark:text-white/50">
          {DEFAULT_FOOTER_LINKS.map((link) => {
            const Icon = link.icon;
            return (
              <span
                key={link.label}
                className={`flex items-center gap-[0.45cqw] ${
                  link.current ? "text-[#111111] dark:text-[#f5f5f6]" : ""
                }`}
              >
                <Icon
                  className="size-[1.3cqw] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                {link.label}
              </span>
            );
          })}
        </div>
      </div>
      <div className="relative flex min-w-0 flex-1 flex-col">
        <div className="flex h-[9.4cqw] shrink-0 items-center gap-[0.9cqw] border-b border-black/[.08] px-[3cqw] text-[1.3cqw] leading-none text-black/45 dark:border-white/10 dark:text-white/45">
          <span>Getting started</span>
          <span className="text-black/25 dark:text-white/25">/</span>
          <span className="[font-weight:510] text-[#111111] dark:text-[#f5f5f6]">
            Introduction
          </span>
          <span className="ml-auto flex h-[3.4cqw] items-center gap-[0.6cqw] rounded-full border border-black/[.08] bg-white px-[1.4cqw] text-[1.22cqw] [font-weight:510] text-[#111111] shadow-sm dark:border-white/10 dark:bg-[#212122] dark:text-[#f5f5f6]">
            Open page
            <ArrowUpRight
              className="size-[1.5cqw]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </span>
        </div>
        <div className="flex min-h-0 flex-1 gap-[3.6cqw] overflow-hidden px-[3.4cqw] pt-[3.3cqw]">
          <div className="min-w-0 flex-1">
            <div className="text-[4.6cqw] leading-[1.02] tracking-[-0.04em] [font-weight:560]">
              Docs Sidebar
            </div>
            <p className="mt-[1.7cqw] max-w-[41cqw] text-[1.46cqw] leading-[1.55] tracking-[-0.005em] text-black/50 dark:text-white/50">
              Grouped navigation, command search and a reading pane in one
              self-contained block.
            </p>
            <div className="mt-[3.1cqw] text-[2.4cqw] leading-none tracking-[-0.025em] [font-weight:560]">
              Overview
            </div>
            <p className="mt-[1.4cqw] max-w-[42cqw] text-[1.42cqw] leading-[1.62] tracking-[-0.004em] text-black/50 dark:text-white/50">
              Every page is defined once in nav-data.ts. The sidebar,
              breadcrumb and search all read from the same list.
            </p>
            <div className="mt-[2.4cqw] flex max-w-[43cqw] items-center gap-[1.1cqw] rounded-[1.1cqw] border border-black/[.08] bg-white px-[1.3cqw] py-[1.15cqw] shadow-sm dark:border-white/10 dark:bg-[#212122]">
              <Info
                className="size-[1.6cqw] shrink-0 text-black/45 dark:text-white/45"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="text-[1.28cqw] leading-[1.45] tracking-[-0.004em] text-black/50 dark:text-white/50">
                Nested groups expand in place and connect with a guide line.
              </span>
            </div>
          </div>
          <div className="hidden w-[19%] shrink-0 flex-col gap-[1.05cqw] border-l border-black/[.08] pl-[1.7cqw] pt-[0.5cqw] text-[1.28cqw] leading-none dark:border-white/10 @min-[420px]:flex">
            <span className="relative [font-weight:510] text-[#111111] dark:text-[#f5f5f6]">
              <span
                aria-hidden="true"
                className="absolute -left-[1.73cqw] top-1/2 h-[1.8cqw] w-px -translate-y-1/2 bg-[#111111] dark:bg-[#f5f5f6]"
              />
              Overview
            </span>
            <span className="text-black/45 dark:text-white/45">Good to know</span>
            <span className="text-black/45 dark:text-white/45">Related pages</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export const covers = {
  "alpine-footer": AlpineCover,
  "wordmark-footer": WordmarkFooterCover,
  "product-tour-01": TourCover,
  "pricing-01": PricingCover,
  "pricing-02": () => <PricingCover billing />,
  "focus-deck": FocusDeckCover,
  "docs-sidebar": DocsSidebarCover,
} satisfies Record<BlockIndexName, React.ComponentType>;
