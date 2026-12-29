"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  ArrowUpRight,
  CornerDownLeft,
  Info,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  DEFAULT_ACTION,
  DEFAULT_ACTIVE_KEY,
  DEFAULT_FOOTER_LINKS,
  DEFAULT_TITLE,
  pageKey,
  sidebarSections,
  type SidebarAction,
  type SidebarFooterLink,
  type SidebarSection,
} from "./nav-data";

export type {
  SidebarAction,
  SidebarChild,
  SidebarFooterLink,
  SidebarItem,
  SidebarSection,
} from "./nav-data";

export type DocsSidebarNavigation = {
  section: string;
  title: string;
  href?: string;
  parent?: string;
};

export type DocsSidebarProps = {
  title?: string;
  sections?: readonly SidebarSection[];
  defaultActive?: string;
  footerLinks?: readonly SidebarFooterLink[];
  action?: SidebarAction | null;
  onNavigate?: (page: DocsSidebarNavigation) => void;
  className?: string;
};

type FlatPage = {
  key: string;
  title: string;
  description: string;
  href?: string;
  icon: LucideIcon;
  sectionTitle: string;
  itemKey: string;
  parentTitle?: string;
};

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sb-accent)]";
const navFocusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--sb-accent)]";

const homeHref = `/docs`;

const rootVars =
  "[--sb-bg:#ffffff] [--sb-bg-2:#f9f8f9] [--sb-border:#e9e8ea] [--sb-border-3:#dcdbdd] [--sb-text:#282a30] [--sb-text-2:#3c4149] [--sb-text-3:#6f6e77] [--sb-text-4:#8a8a93] [--sb-accent:#5e6ad2] [--sb-shadow:0_16px_48px_rgba(0,0,0,0.18)] dark:[--sb-bg:#08090a] dark:[--sb-bg-2:#0f1011] dark:[--sb-border:#23252a] dark:[--sb-border-3:#3e3e44] dark:[--sb-text:#f7f8f8] dark:[--sb-text-2:#d0d6e0] dark:[--sb-text-3:#8a8f98] dark:[--sb-text-4:#62666d] dark:[--sb-accent:#7170ff] dark:[--sb-shadow:0_16px_48px_rgba(0,0,0,0.45)]";

const SECTION_BLURBS: Record<string, string> = {
  "Getting started":
    "New to DavinciUI? These pages cover installing the registry, matching components to your existing styles and finding your way around the library. Work through them in order the first time, then jump back to a specific page from the sidebar.",
  Components:
    "Every component shares the same tokens and accessibility rules. Browse the gallery to compare effects before installing, then open a page for its dependencies, motion notes and keyboard behaviour.",
  Blocks:
    "Blocks combine several components into a finished page section. Pick a category, try a design in both themes and adjust the layout to fit your own content.",
  Resources:
    "Reference pages for the CLI, the registry schema and the MCP server. Skim them when you need an exact flag, path or endpoint.",
};

const FALLBACK_BLURB =
  "This documentation sidebar groups pages into clear sections. Select a page to preview how the layout updates without leaving the block.";

const OVERVIEW_SECOND_PARAGRAPH =
  "The sidebar keeps its own scroll position and fades the list edges when more pages are available. On narrow screens the navigation moves into a drawer, and search works anywhere inside the block with Command K or Control K.";

export function LeafMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 5000 5000"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <g transform="translate(0 5000) scale(1 -1)" fill="currentColor">
        <path
          fillRule="nonzero"
          d="M1520 3854 c0 -85 32 -241 71 -346 78 -211 206 -405 389 -588 129 -130 243 -221 415 -330 379 -241 496 -331 600 -465 175 -224 220 -471 128 -703 -14 -35 -23 -65 -21 -68 10 -10 170 121 242 197 126 134 207 282 264 486 25 91 27 111 27 288 -1 178 -2 197 -29 295 -49 177 -109 300 -207 425 -190 243 -495 395 -889 444 -47 6 -150 15 -230 21 -252 18 -379 51 -500 128 -71 45 -156 133 -210 216 -24 36 -44 66 -46 66 -2 0 -4 -30 -4 -66z"
        />
        <path
          fillRule="nonzero"
          d="M1424 2944 c3 -26 6 -424 6 -886 l0 -839 638 3 637 4 95 26 c98 27 150 47 150 57 0 3 -13 20 -28 36 -38 42 -289 321 -332 369 -19 22 -64 72 -100 111 -36 39 -162 178 -280 310 -561 623 -773 855 -783 855 -6 0 -7 -20 -3 -46z"
        />
      </g>
    </svg>
  );
}

function flattenPages(sections: readonly SidebarSection[]): FlatPage[] {
  const pages: FlatPage[] = [];
  for (const section of sections) {
    for (const item of section.items) {
      const itemKey = pageKey(section.title, item.title);
      pages.push({
        key: itemKey,
        title: item.title,
        description: item.description,
        href: item.href,
        icon: item.icon,
        sectionTitle: section.title,
        itemKey,
      });
      for (const child of item.children ?? []) {
        pages.push({
          key: pageKey(section.title, item.title, child.title),
          title: child.title,
          description: child.description,
          href: child.href ?? item.href,
          icon: item.icon,
          sectionTitle: section.title,
          itemKey,
          parentTitle: item.title,
        });
      }
    }
  }
  return pages;
}

function Highlight({ text, query }: { text: string; query: string }) {
  const term = query.trim();
  if (!term) return <>{text}</>;
  const lowerText = text.toLowerCase();
  const lowerTerm = term.toLowerCase();
  const parts: ReactNode[] = [];
  let cursor = 0;
  let index = lowerText.indexOf(lowerTerm);
  while (index !== -1) {
    if (index > cursor) parts.push(text.slice(cursor, index));
    parts.push(
      <mark
        key={`${index}-${cursor}`}
        className="bg-transparent text-[var(--sb-text)] underline decoration-[var(--sb-accent)] underline-offset-2"
      >
        {text.slice(index, index + term.length)}
      </mark>,
    );
    cursor = index + term.length;
    index = lowerText.indexOf(lowerTerm, cursor);
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return <>{parts}</>;
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-[var(--sb-border)] bg-[var(--sb-bg)] px-1 font-sans text-[11px] leading-none text-[var(--sb-text-3)]">
      {children}
    </kbd>
  );
}

function SidebarFooter({ links }: { links: readonly SidebarFooterLink[] }) {
  if (links.length === 0) return null;
  return (
    <div className="flex shrink-0 flex-col border-t border-[var(--sb-border)] p-5">
      {links.map((link) => {
        const Icon = link.icon;
        return (
          <a
            key={link.label}
            href={link.href}
            aria-current={link.current ? "page" : undefined}
            className={`flex min-h-9 items-center rounded-lg px-[5px] text-sm leading-[1.5] tracking-[-0.013em] [font-weight:510] text-[var(--sb-text-3)] transition-colors duration-150 hover:text-[var(--sb-text)] aria-[current=page]:text-[var(--sb-text)] ${focusRing}`}
          >
            <Icon
              className="mr-3 size-4 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            {link.label}
          </a>
        );
      })}
    </div>
  );
}

type SidebarNavProps = {
  sections: readonly SidebarSection[];
  pages: FlatPage[];
  activeKey: string;
  expandedKeys: Set<string>;
  onSelect: (page: FlatPage) => void;
  onToggle: (key: string) => void;
};

function SidebarNav({
  sections,
  pages,
  activeKey,
  expandedKeys,
  onSelect,
  onToggle,
}: SidebarNavProps) {
  const navId = useId();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  const [fade, setFade] = useState({ up: 0, down: 0 });

  const updateFade = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const up = el.scrollTop > 1 ? 20 : 0;
    const remaining = el.scrollHeight - el.clientHeight - el.scrollTop;
    const down = remaining > 1 ? 64 : 0;
    setFade((current) =>
      current.up === up && current.down === down ? current : { up, down },
    );
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    const content = contentRef.current;
    if (!el) return;
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updateFade);
    };
    updateFade();
    el.addEventListener("scroll", schedule, { passive: true });
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    if (content) observer.observe(content);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", schedule);
      observer.disconnect();
    };
  }, [updateFade]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const timer = window.setTimeout(() => {
      const active = scroller.querySelector<HTMLElement>(
        '[aria-current="page"]',
      );
      active?.scrollIntoView({ block: "nearest" });
      updateFade();
    }, 230);
    return () => window.clearTimeout(timer);
  }, [activeKey, updateFade]);

  const mask =
    fade.up > 0 || fade.down > 0
      ? `linear-gradient(to bottom, transparent 0px, #000 ${fade.up}px, #000 calc(100% - ${fade.down}px), transparent 100%)`
      : undefined;

  return (
    <div
      ref={scrollerRef}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={{ maskImage: mask, WebkitMaskImage: mask }}
    >
      <nav ref={contentRef} aria-label="Documentation" className="px-[14px]">
        <div className="flex flex-col gap-[18px]">
          {sections.map((section, sectionIndex) => (
            <div
              key={section.title}
              className="flex flex-col gap-[6px]"
            >
              <div className="flex min-h-7 items-center px-2 pr-[11px] text-xs leading-4 tracking-[-0.006em] [font-weight:510] text-[var(--sb-text-3)]">
                {section.title}
              </div>
              <ul className="m-0 flex list-none flex-col gap-px p-0">
                {section.items.map((item, itemIndex) => {
                  const itemKey = pageKey(section.title, item.title);
                  const itemPage = pages.find((page) => page.key === itemKey);
                  const children = item.children ?? [];
                  const hasChildren = children.length > 0;
                  const expanded = hasChildren && expandedKeys.has(itemKey);
                  const isActive = activeKey === itemKey;
                  const isTrailActive = activeKey.startsWith(`${itemKey}/`);
                  const panelId = `${navId}-panel-${sectionIndex}-${itemIndex}`;
                  const stateColor = isActive
                    ? "text-[var(--sb-text)]"
                    : isTrailActive
                      ? "text-[var(--sb-text-2)]"
                      : "text-[var(--sb-text-3)] hover:text-[var(--sb-text-2)]";
                  const iconState = isActive
                    ? "opacity-100"
                    : isTrailActive
                      ? "opacity-[0.68]"
                      : "opacity-[0.45] group-hover:opacity-[0.68]";
                  const Icon = item.icon;
                  return (
                    <li key={item.title} className="flex flex-col gap-px">
                      <button
                        type="button"
                        aria-current={isActive ? "page" : undefined}
                        aria-expanded={hasChildren ? expanded : undefined}
                        aria-controls={hasChildren ? panelId : undefined}
                        onClick={() => {
                          if (hasChildren && expanded && isActive) {
                            onToggle(itemKey);
                            return;
                          }
                          if (itemPage) onSelect(itemPage);
                        }}
                        className={`group flex h-8 w-full items-center rounded-lg px-2 pr-[11px] text-left text-sm leading-[1.5] tracking-[-0.013em] [font-weight:510] transition-colors duration-150 ${stateColor} ${navFocusRing}`}
                      >
                        <Icon
                          className={`mr-3 size-4 shrink-0 transition-opacity duration-150 ${iconState}`}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.title}</span>
                      </button>
                      {hasChildren ? (
                        <div
                          id={panelId}
                          aria-hidden={!expanded}
                          className={`grid transition-[grid-template-rows,opacity] duration-[187ms] ease-[cubic-bezier(0.25,0.46,0.45,0.94)] motion-reduce:transition-none ${
                            expanded
                              ? "grid-rows-[1fr] opacity-100"
                              : "grid-rows-[0fr] opacity-0"
                          }`}
                        >
                          <ul className="m-0 flex min-h-0 list-none flex-col gap-px overflow-hidden p-0">
                            {children.map((child, childIndex) => {
                              const childKey = pageKey(
                                section.title,
                                item.title,
                                child.title,
                              );
                              const childPage = pages.find(
                                (page) => page.key === childKey,
                              );
                              const childActive = activeKey === childKey;
                              const isLast = childIndex === children.length - 1;
                              return (
                                <li key={child.title}>
                                  <button
                                    type="button"
                                    tabIndex={expanded ? undefined : -1}
                                    aria-current={
                                      childActive ? "page" : undefined
                                    }
                                    onClick={() => {
                                      if (childPage) onSelect(childPage);
                                    }}
                                    className={`relative flex h-8 w-full items-center rounded-lg pl-2 pr-[11px] text-left text-sm leading-[1.5] tracking-[-0.013em] [font-weight:510] transition-colors duration-150 ${
                                      childActive
                                        ? "text-[var(--sb-text)]"
                                        : "text-[var(--sb-text-3)] hover:text-[var(--sb-text-2)]"
                                    } ${navFocusRing}`}
                                  >
                                    <span
                                      aria-hidden="true"
                                      className={`absolute left-4 top-[-1px] w-px bg-[var(--sb-border-3)] ${
                                        isLast ? "bottom-6" : "bottom-0"
                                      }`}
                                    />
                                    <svg
                                      aria-hidden="true"
                                      viewBox="0 0 10 10"
                                      fill="none"
                                      className="ml-2 mr-[10px] mt-2 size-2.5 shrink-0 self-start text-[var(--sb-border-3)]"
                                    >
                                      <path
                                        d="M1 0v2.4a3 3 0 0 0 3 3H9"
                                        stroke="currentColor"
                                        strokeWidth="1.25"
                                      />
                                    </svg>
                                    <span className="truncate">
                                      {child.title}
                                    </span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>
    </div>
  );
}

export default function DocsSidebar({
  title = DEFAULT_TITLE,
  sections = sidebarSections,
  defaultActive = DEFAULT_ACTIVE_KEY,
  footerLinks = DEFAULT_FOOTER_LINKS,
  action = DEFAULT_ACTION,
  onNavigate,
  className = "",
}: DocsSidebarProps = {}) {
  const pages = useMemo(() => flattenPages(sections), [sections]);
  const parentKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const section of sections) {
      for (const item of section.items) {
        if (item.children?.length) {
          keys.add(pageKey(section.title, item.title));
        }
      }
    }
    return keys;
  }, [sections]);

  const initialPage =
    pages.find((page) => page.key === defaultActive) ?? pages[0];

  const [activeKey, setActiveKey] = useState(initialPage?.key ?? "");
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => {
    const initialItem = initialPage?.itemKey;
    return new Set(
      initialItem && parentKeys.has(initialItem) ? [initialItem] : [],
    );
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeSection, setActiveSection] = useState("overview");

  const mainRef = useRef<HTMLElement>(null);
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const baseId = useId();
  const drawerId = `${baseId}-drawer`;
  const listboxId = `${baseId}-search`;

  const activePage =
    pages.find((page) => page.key === activeKey) ?? pages[0];
  const resolvedActiveKey = activePage?.key ?? "";

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return pages;
    return pages.filter((page) =>
      [
        page.title,
        page.description,
        page.sectionTitle,
        page.parentTitle ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [pages, query]);

  const relatedPages = useMemo(() => {
    if (!activePage || pages.length < 2) return [];
    const index = pages.findIndex((page) => page.key === activePage.key);
    if (index === -1) return [];
    const next: FlatPage[] = [];
    for (let offset = 1; offset < pages.length && next.length < 3; offset += 1) {
      const page = pages[(index + offset) % pages.length];
      if (page) next.push(page);
    }
    return next;
  }, [activePage, pages]);

  const tocItems = useMemo(
    () => [
      { id: "overview", label: "Overview" },
      { id: "good-to-know", label: "Good to know" },
      ...(relatedPages.length > 0
        ? [{ id: "related-pages", label: "Related pages" }]
        : []),
    ],
    [relatedPages.length],
  );

  const selectPage = useCallback(
    (page: FlatPage) => {
      setActiveKey(page.key);
      if (parentKeys.has(page.itemKey)) {
        setExpandedKeys((current) =>
          current.has(page.itemKey)
            ? current
            : new Set(current).add(page.itemKey),
        );
      }
      setMobileOpen(false);
      setActiveSection("overview");
      mainRef.current?.scrollTo({ top: 0 });
      onNavigate?.({
        section: page.sectionTitle,
        title: page.title,
        href: page.href,
        parent: page.parentTitle,
      });
    },
    [onNavigate, parentKeys],
  );

  const toggleExpanded = (key: string) => {
    setExpandedKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const openSearch = (trigger: HTMLElement | null) => {
    previousFocusRef.current =
      trigger ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    setQuery("");
    setSelectedIndex(0);
    setMobileOpen(false);
    setSearchOpen(true);
    requestAnimationFrame(() => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    });
  };

  const closeSearch = () => {
    setSearchOpen(false);
    const previous = previousFocusRef.current;
    previousFocusRef.current = null;
    requestAnimationFrame(() => {
      if (previous && document.contains(previous)) previous.focus();
      else menuButtonRef.current?.focus();
    });
  };

  const handleMainScroll = () => {
    const main = mainRef.current;
    if (!main) return;
    const threshold = main.getBoundingClientRect().top + 120;
    let current = "overview";
    for (const item of tocItems) {
      const target = main.querySelector<HTMLElement>(
        `[data-section="${item.id}"]`,
      );
      if (target && target.getBoundingClientRect().top <= threshold) {
        current = item.id;
      }
    }
    setActiveSection((previous) => (previous === current ? previous : current));
  };

  const scrollToSection = (id: string) => {
    const target = mainRef.current?.querySelector<HTMLElement>(
      `[data-section="${id}"]`,
    );
    if (!target) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      block: "start",
    });
  };

  const onRootKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      event.stopPropagation();
      if (searchOpen) closeSearch();
      else openSearch(searchTriggerRef.current ?? menuButtonRef.current);
      return;
    }
    if (event.key === "Escape" && searchOpen) {
      event.preventDefault();
      closeSearch();
      return;
    }
    if (event.key === "Escape" && mobileOpen) {
      event.preventDefault();
      setMobileOpen(false);
    }
  };

  const onSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeSearch();
      return;
    }
    if (event.key === "Tab") {
      event.preventDefault();
      searchInputRef.current?.focus();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (results.length > 0) {
        setSelectedIndex((index) => (index + 1) % results.length);
      }
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length > 0) {
        setSelectedIndex(
          (index) => (index - 1 + results.length) % results.length,
        );
      }
      return;
    }
    if (event.key === "Enter") {
      const page = results[selectedIndex];
      if (page) {
        event.preventDefault();
        selectPage(page);
        closeSearch();
      }
    }
  };

  const navProps = {
    sections,
    pages,
    activeKey: resolvedActiveKey,
    expandedKeys,
    onSelect: selectPage,
    onToggle: toggleExpanded,
  };

  const blurbs =
    SECTION_BLURBS[activePage?.sectionTitle ?? ""] ?? FALLBACK_BLURB;

  return (
    <div
      onKeyDown={onRootKeyDown}
      className={`@container relative flex h-full min-h-[640px] w-full flex-1 overflow-hidden bg-[var(--sb-bg)] text-[var(--sb-text)] antialiased ${rootVars} ${className}`}
      style={{
        fontFamily:
          '"Inter Display", var(--font-sans, ui-sans-serif), system-ui, sans-serif',
      }}
    >
      <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
        <aside
          aria-label="Sidebar"
          className="hidden h-full w-[280px] shrink-0 flex-col border-r border-[var(--sb-border)] bg-[var(--sb-bg)] @min-[768px]:flex"
        >
          <div className="flex h-[72px] shrink-0 items-center gap-3 border-b border-[var(--sb-border)] pl-6 pr-4">
            <a
              href={homeHref}
              className={`-ml-1 flex items-center gap-3 rounded-md text-[var(--sb-text)] ${focusRing}`}
            >
              <LeafMark className="size-5 shrink-0" />
              <span
                aria-hidden="true"
                className="h-5 w-px rounded-full bg-[var(--sb-border-3)]"
              />
              <span className="text-base leading-none tracking-[-0.014em] [font-weight:510]">
                {title}
              </span>
            </a>
            <button
              ref={searchTriggerRef}
              type="button"
              onClick={() => openSearch(searchTriggerRef.current)}
              aria-label="Search documentation"
              aria-keyshortcuts="Meta+K Control+K"
              className={`ml-auto flex size-8 items-center justify-center rounded-lg text-[var(--sb-text-3)] transition-colors duration-150 hover:bg-[var(--sb-bg-2)] hover:text-[var(--sb-text-2)] ${focusRing}`}
            >
              <Search
                className="size-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          </div>
          <SidebarNav {...navProps} />
          <SidebarFooter links={footerLinks} />
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <div className="flex h-[72px] shrink-0 items-center gap-3 border-b border-[var(--sb-border)] bg-[var(--sb-bg)] px-5 @min-[768px]:hidden">
            <a
              href={homeHref}
              className={`-ml-1 flex items-center gap-3 rounded-md text-[var(--sb-text)] ${focusRing}`}
            >
              <LeafMark className="size-5 shrink-0" />
              <span
                aria-hidden="true"
                className="h-5 w-px rounded-full bg-[var(--sb-border-3)]"
              />
              <span className="text-base leading-none tracking-[-0.014em] [font-weight:510]">
                {title}
              </span>
            </a>
            <div className="ml-auto flex items-center gap-2">
              {action ? (
                <a
                  href={action.href}
                  className={`inline-flex h-8 items-center rounded-full bg-[var(--sb-text)] px-3.5 text-sm leading-none tracking-[-0.011em] [font-weight:510] text-[var(--sb-bg)] transition-opacity duration-150 hover:opacity-85 ${focusRing}`}
                >
                  {action.label}
                </a>
              ) : null}
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setMobileOpen((open) => !open)}
                aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
                aria-expanded={mobileOpen}
                aria-controls={drawerId}
                className={`-mr-2 inline-flex size-12 items-center justify-center rounded-lg text-[var(--sb-text)] transition-colors duration-150 hover:bg-[var(--sb-bg-2)] ${focusRing}`}
              >
                <span aria-hidden="true" className="relative block size-4">
                  <span
                    className={`absolute left-0 top-[5px] h-[1.5px] w-4 rounded-full bg-current transition-transform duration-[180ms] ease-[cubic-bezier(0.25,0.46,0.45,0.94)] motion-reduce:transition-none ${
                      mobileOpen ? "translate-y-[2.25px] rotate-45" : ""
                    }`}
                  />
                  <span
                    className={`absolute left-0 top-[9.5px] h-[1.5px] w-4 rounded-full bg-current transition-transform duration-[180ms] ease-[cubic-bezier(0.25,0.46,0.45,0.94)] motion-reduce:transition-none ${
                      mobileOpen ? "-translate-y-[2.25px] -rotate-45" : ""
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>

          <div className="hidden h-[72px] shrink-0 items-center gap-4 border-b border-[var(--sb-border)] bg-[var(--sb-bg)] px-6 @min-[768px]:flex">
            <nav
              aria-label="Breadcrumb"
              className="flex min-w-0 items-center gap-2 text-sm leading-none"
            >
              {activePage ? (
                <>
                  <span className="truncate text-[var(--sb-text-3)]">
                    {activePage.sectionTitle}
                  </span>
                  {activePage.parentTitle ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="text-[var(--sb-text-4)]"
                      >
                        /
                      </span>
                      <span className="truncate text-[var(--sb-text-3)]">
                        {activePage.parentTitle}
                      </span>
                    </>
                  ) : null}
                  <span aria-hidden="true" className="text-[var(--sb-text-4)]">
                    /
                  </span>
                  <span className="truncate tracking-[-0.011em] [font-weight:510] text-[var(--sb-text-2)]">
                    {activePage.title}
                  </span>
                </>
              ) : null}
            </nav>
            {activePage?.href ? (
              <a
                href={activePage.href}
                target="_blank"
                rel="noreferrer"
                className={`ml-auto inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--sb-border)] px-3.5 text-sm leading-none tracking-[-0.011em] [font-weight:510] text-[var(--sb-text-2)] transition-colors duration-150 hover:border-[var(--sb-border-3)] hover:text-[var(--sb-text)] ${focusRing}`}
              >
                Open page
                <ArrowUpRight
                  className="size-3.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </a>
            ) : null}
          </div>

          <main
            ref={mainRef}
            tabIndex={-1}
            onScroll={handleMainScroll}
            className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain focus:outline-none"
          >
            {activePage ? (
              <div className="mx-auto flex w-full max-w-[696px] gap-12 px-5 pb-16 pt-10 @min-[768px]:px-6 @min-[768px]:pb-20 @min-[768px]:pt-14 @min-[1240px]:max-w-[968px]">
                <article className="min-w-0 max-w-[648px] flex-1">
                  <p className="text-[13px] leading-5 text-[var(--sb-text-3)] @min-[768px]:hidden">
                    {activePage.sectionTitle}
                    {activePage.parentTitle
                      ? ` / ${activePage.parentTitle}`
                      : ""}
                  </p>
                  <h1 className="mt-2 text-balance text-[clamp(30px,4.4cqw,40px)] leading-[1.1] tracking-[-0.032em] [font-weight:560] text-[var(--sb-text)] @min-[768px]:mt-0">
                    {activePage.title}
                  </h1>
                  <p className="mt-4 max-w-[620px] text-pretty text-[15px] leading-[1.65] tracking-[-0.006em] text-[var(--sb-text-2)]">
                    {activePage.description}
                  </p>

                  <section
                    data-section="overview"
                    className="mt-10 scroll-mt-6"
                  >
                    <h2 className="text-[22px] leading-7 tracking-[-0.02em] [font-weight:560] text-[var(--sb-text)]">
                      Overview
                    </h2>
                    <p className="mt-3 text-[15px] leading-[1.65] tracking-[-0.006em] text-[var(--sb-text-2)]">
                      {blurbs}
                    </p>
                    <p className="mt-4 text-[15px] leading-[1.65] tracking-[-0.006em] text-[var(--sb-text-2)]">
                      {OVERVIEW_SECOND_PARAGRAPH}
                    </p>
                  </section>

                  <section
                    data-section="good-to-know"
                    className="mt-10 scroll-mt-6"
                  >
                    <h2 className="text-[22px] leading-7 tracking-[-0.02em] [font-weight:560] text-[var(--sb-text)]">
                      Good to know
                    </h2>
                    <div className="mt-4 flex items-start gap-3 rounded-xl border border-[var(--sb-border)] bg-[var(--sb-bg-2)] p-4">
                      <Info
                        className="mt-0.5 size-4 shrink-0 text-[var(--sb-text-3)]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <p className="text-sm leading-[1.6] text-[var(--sb-text-2)]">
                        Every page here is placeholder content. Replace the
                        sections, routes and copy in{" "}
                        <code className="whitespace-nowrap rounded bg-[var(--sb-bg)] px-1.5 py-0.5 text-[13px] text-[var(--sb-text)]">
                          nav-data.ts
                        </code>{" "}
                        with your own documentation.
                      </p>
                    </div>
                    <ul className="mt-5 flex list-none flex-col gap-2.5 p-0">
                      {[
                        "Pages come from nav-data.ts. Each entry provides a title, description, icon and optional children.",
                        "Search, the related cards and the breadcrumb all read from the same list, so adding a page needs no extra wiring.",
                        "The sidebar and the reading pane scroll independently, while the top bar and the page list footer stay pinned.",
                      ].map((note) => (
                        <li
                          key={note}
                          className="flex items-start gap-2.5 text-[15px] leading-[1.65] tracking-[-0.006em] text-[var(--sb-text-2)]"
                        >
                          <span
                            aria-hidden="true"
                            className="mt-[9px] size-1.5 shrink-0 rounded-full bg-[var(--sb-border-3)]"
                          />
                          <span>{note}</span>
                        </li>
                      ))}
                    </ul>
                  </section>

                  {relatedPages.length > 0 ? (
                    <section
                      data-section="related-pages"
                      className="mt-10 scroll-mt-6"
                    >
                      <h2 className="text-[22px] leading-7 tracking-[-0.02em] [font-weight:560] text-[var(--sb-text)]">
                        Related pages
                      </h2>
                      <div className="mt-4 grid gap-2 @min-[560px]:grid-cols-2">
                        {relatedPages.map((page) => {
                          const Icon = page.icon;
                          return (
                            <button
                              key={page.key}
                              type="button"
                              onClick={() => selectPage(page)}
                              className={`group flex h-full w-full items-start gap-3 rounded-xl border border-[var(--sb-border)] bg-[var(--sb-bg-2)] p-3.5 text-left transition-colors duration-150 hover:border-[var(--sb-border-3)] hover:bg-[var(--sb-bg)] ${focusRing}`}
                            >
                              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--sb-border)] bg-[var(--sb-bg)] text-[var(--sb-text-2)]">
                                <Icon
                                  className="size-4"
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                              </span>
                              <span className="min-w-0">
                                <span className="block text-sm leading-5 tracking-[-0.011em] [font-weight:510] text-[var(--sb-text)]">
                                  {page.title}
                                </span>
                                <span className="mt-0.5 line-clamp-2 block text-[13px] leading-[1.5] text-[var(--sb-text-3)]">
                                  {page.description}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  ) : null}
                </article>

                <aside className="hidden w-[224px] shrink-0 pt-1 @min-[1240px]:block">
                  <nav aria-label="On this page">
                    <ul className="m-0 flex list-none flex-col border-l border-[var(--sb-border)] p-0">
                      {tocItems.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => scrollToSection(item.id)}
                            className={`-ml-px block w-full border-l py-1.5 pl-4 text-left text-[13px] leading-5 transition-colors duration-150 ${
                              activeSection === item.id
                                ? "border-[var(--sb-text)] text-[var(--sb-text)]"
                                : "border-transparent text-[var(--sb-text-3)] hover:text-[var(--sb-text-2)]"
                            } ${focusRing}`}
                          >
                            {item.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </nav>
                </aside>
              </div>
            ) : null}
          </main>
        </div>
      </div>

      {mobileOpen ? (
        <div
          id={drawerId}
          className="absolute inset-x-0 bottom-0 top-[72px] z-40 flex flex-col bg-[var(--sb-bg)] @min-[768px]:hidden"
        >
          <div className="shrink-0 px-5 pt-4">
            <button
              type="button"
              onClick={() => openSearch(menuButtonRef.current)}
              className={`flex h-9 w-full items-center gap-2.5 rounded-lg border border-[var(--sb-border)] bg-[var(--sb-bg-2)] px-3 text-left text-sm text-[var(--sb-text-3)] transition-colors duration-150 hover:text-[var(--sb-text-2)] ${focusRing}`}
            >
              <Search
                className="size-4 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="flex-1">Search docs…</span>
              <kbd className="rounded border border-[var(--sb-border)] bg-[var(--sb-bg)] px-1.5 py-0.5 text-[11px] leading-none text-[var(--sb-text-4)]">
                ⌘K
              </kbd>
            </button>
          </div>
          <SidebarNav {...navProps} />
          <SidebarFooter links={footerLinks} />
        </div>
      ) : null}

      {searchOpen ? (
        <div
          className="absolute inset-0 z-50 flex items-start justify-center bg-black/55 px-4 backdrop-blur-[2px] [padding-top:clamp(16px,9cqw,88px)]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeSearch();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search documentation"
            className="flex w-full max-w-[540px] flex-col overflow-hidden rounded-xl border border-[var(--sb-border)] bg-[var(--sb-bg-2)] shadow-[var(--sb-shadow)]"
          >
            <div className="flex h-14 shrink-0 items-center gap-3 border-b border-[var(--sb-border)] px-4">
              <Search
                className="size-4 shrink-0 text-[var(--sb-text-3)]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={onSearchKeyDown}
                placeholder="Search docs…"
                aria-label="Search documentation"
                aria-controls={listboxId}
                aria-activedescendant={
                  results[selectedIndex]
                    ? `${listboxId}-option-${selectedIndex}`
                    : undefined
                }
                autoComplete="off"
                spellCheck={false}
                className="min-w-0 flex-1 bg-transparent text-[15px] tracking-[-0.011em] text-[var(--sb-text)] outline-none placeholder:text-[var(--sb-text-4)]"
              />
              <button
                type="button"
                onClick={closeSearch}
                aria-label="Close search"
                className={`flex size-7 shrink-0 items-center justify-center rounded-md text-[var(--sb-text-3)] transition-colors duration-150 hover:bg-[var(--sb-bg)] hover:text-[var(--sb-text)] ${focusRing}`}
              >
                <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
            <div
              id={listboxId}
              role="listbox"
              aria-label="Pages"
              className="max-h-[min(42cqw,300px)] overflow-y-auto overscroll-contain p-1.5 [scrollbar-width:thin]"
            >
              {results.length === 0 ? (
                <p className="px-3 py-8 text-center text-sm text-[var(--sb-text-3)]">
                  No results for “{query.trim()}”
                </p>
              ) : (
                results.map((page, index) => {
                  const selected = index === selectedIndex;
                  const Icon = page.icon;
                  return (
                    <button
                      key={page.key}
                      id={`${listboxId}-option-${index}`}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      tabIndex={-1}
                      onMouseMove={() => setSelectedIndex(index)}
                      onClick={() => {
                        selectPage(page);
                        closeSearch();
                      }}
                      className={`flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left transition-colors duration-100 ${
                        selected
                          ? "bg-[var(--sb-bg)] text-[var(--sb-text)]"
                          : "text-[var(--sb-text-2)]"
                      }`}
                    >
                      <Icon
                        className="size-4 shrink-0 text-[var(--sb-text-3)]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1 truncate text-sm leading-5 tracking-[-0.006em]">
                        <Highlight text={page.title} query={query} />
                      </span>
                      <span className="hidden shrink-0 text-xs leading-4 text-[var(--sb-text-4)] @min-[480px]:block">
                        {page.parentTitle ?? page.sectionTitle}
                      </span>
                      {selected ? (
                        <CornerDownLeft
                          className="size-3.5 shrink-0 text-[var(--sb-text-3)]"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>
            <div className="flex h-10 shrink-0 items-center gap-4 border-t border-[var(--sb-border)] px-4 text-xs text-[var(--sb-text-4)]">
              <span className="flex items-center gap-1.5">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd>
                navigate
              </span>
              <span className="flex items-center gap-1.5">
                <Kbd>↵</Kbd>
                open
              </span>
              <span className="ml-auto hidden items-center gap-1.5 @min-[480px]:flex">
                <Kbd>esc</Kbd>
                close
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
