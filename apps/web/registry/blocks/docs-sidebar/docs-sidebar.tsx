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
  Shapes,
  MousePointer2,
  Box,
  CodeXml,
  Menu,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  Terminal,
  ChevronRight,
  ListTree,
  PanelLeftClose,
  PanelLeftOpen,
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
  type SidebarArticle,
  type SidebarFooterLink,
  type SidebarSection,
} from "./nav-data";

export type {
  SidebarAction,
  SidebarArticle,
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
  brandName?: string;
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
  content?: SidebarArticle;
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
  "[--sb-bg:#ffffff] [--sb-bg-2:#f5f5f5] [--sb-rail:#fafafa] [--sb-hover:#eaeaea] [--sb-selected:#eaeaec] [--sb-border:#e3e3e3] [--sb-border-3:#d2d2d2] [--sb-text:#191919] [--sb-text-2:#414141] [--sb-text-3:#626262] [--sb-text-4:#737373] [--sb-accent:#242424] [--sb-shadow:0_18px_60px_rgba(0,0,0,0.16)] dark:[--sb-bg:#101011] dark:[--sb-bg-2:#19191b] dark:[--sb-rail:#141416] dark:[--sb-hover:#222222] dark:[--sb-selected:#2a2a2e] dark:[--sb-border:#2a2a2d] dark:[--sb-border-3:#454545] dark:[--sb-text:#f5f5f5] dark:[--sb-text-2:#d4d4d4] dark:[--sb-text-3:#a3a3a3] dark:[--sb-text-4:#999999] dark:[--sb-accent:#e5e5e5] dark:[--sb-shadow:0_16px_48px_rgba(0,0,0,0.45)]";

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

// A component stack on a drafting grid. Container units keep the artwork
// proportional in the article and in the small catalogue thumbnail.
export function ComponentStack() {
  const keys = [
    { Icon: CodeXml, left: "19%", top: "33%" },
    { Icon: MousePointer2, left: "29%", top: "75%" },
    { Icon: Box, left: "71%", top: "25%" },
    { Icon: Shapes, left: "81%", top: "67%" },
  ];
  return (
    <div
      aria-hidden="true"
      className="@container group/stack relative isolate aspect-[3.45] w-full select-none overflow-hidden rounded-[inherit] bg-[#f5f5f6] text-[#49494f] [--line:#c1c2c8] [--edge:#b9bac0] [--plate:#e7e8ea] [--shine:white] dark:bg-[#171719] dark:text-[#d4d4d8] dark:[--line:#49494e] dark:[--edge:#121214] dark:[--plate:#222225] dark:[--shine:#49494d]"
    >
      <div className="absolute inset-0 opacity-60 [background-image:radial-gradient(var(--line)_0.7px,transparent_0.9px)] [background-position:center] [background-size:2.5cqw_2.5cqw]" />
      <div
        className="absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_78%)]"
        style={{
          backgroundImage:
            "linear-gradient(30deg,transparent 49.3%,var(--line) 50%,transparent 50.7%),linear-gradient(-30deg,transparent 49.3%,var(--line) 50%,transparent 50.7%)",
          backgroundSize: "16cqw 9.24cqw",
          backgroundPosition: "center",
        }}
      />
      {keys.map(({ Icon, left, top }, i) => (
        <div
          key={left}
          style={{ left, top }}
          className="absolute w-[9%] -translate-x-1/2 -translate-y-1/2"
        >
          <div
            className="absolute top-1/2 w-[23cqw] border-t border-dashed border-current opacity-45"
            style={{
              left: i < 2 ? "50%" : undefined,
              right: i > 1 ? "50%" : undefined,
              transformOrigin: i < 2 ? "left" : "right",
              transform:
                i === 1 || i === 2 ? "rotate(-30deg)" : "rotate(30deg)",
            }}
          />
          <div className="relative grid aspect-square place-items-center rounded-[22%] bg-[linear-gradient(135deg,var(--shine),var(--plate))] [transform:scaleY(.58)_rotate(45deg)] shadow-[inset_0_0_0_.12cqw_var(--shine),.15cqw_.15cqw_var(--edge),.4cqw_.4cqw_var(--edge),.75cqw_.75cqw_var(--edge),1.5cqw_1.5cqw_1.5cqw_#0002]">
            <Icon className="size-[51%]" strokeWidth={1.65} />
          </div>
        </div>
      ))}
      <div className="absolute left-1/2 top-[52%] w-[20%] -translate-x-1/2 -translate-y-1/2">
        <div className="relative aspect-square">
          {[1, 0, -1].map((level) => (
            <div
              key={level}
              style={{ top: `${level * 21}%` }}
              className={`absolute size-full transition-transform duration-500 ease-out motion-reduce:transition-none ${level === -1 ? "motion-safe:group-hover/stack:-translate-y-[7%]" : level === 1 ? "motion-safe:group-hover/stack:translate-y-[4%]" : ""}`}
            >
              <div
                className={`grid size-full place-items-center rounded-[20%] [transform:scaleY(.58)_rotate(45deg)] ${
                  level === -1
                    ? "bg-[linear-gradient(135deg,#454549,#18181b_68%,#29292d)] text-white shadow-[inset_0_0_0_.18cqw_#ffffff42,inset_.15cqw_.15cqw_.28cqw_#ffffff44,.25cqw_.25cqw_#111114,.6cqw_.6cqw_#111114,1cqw_1cqw_#08080b,2.6cqw_2.6cqw_2.4cqw_#0005] dark:bg-[linear-gradient(135deg,#fff,#d4d4d9)] dark:text-[#101013] dark:shadow-[inset_0_0_0_.2cqw_white,.25cqw_.25cqw_#aaaab0,.6cqw_.6cqw_#99999e,1cqw_1cqw_#8b8b92,2.6cqw_2.6cqw_2.4cqw_#0009]"
                    : "bg-[linear-gradient(135deg,var(--shine),var(--plate)_80%)] shadow-[inset_0_0_0_.2cqw_var(--shine),.25cqw_.25cqw_var(--edge),.6cqw_.6cqw_var(--edge),1cqw_1cqw_var(--edge),2.6cqw_2.6cqw_2.5cqw_#0003] dark:shadow-[inset_0_0_0_.16cqw_#ffffff38,.25cqw_.25cqw_#343438,.6cqw_.6cqw_#28282d,1cqw_1cqw_#202024,2.6cqw_2.6cqw_2.5cqw_#0009]"
                }`}
              >
                {level === -1 && <LeafMark className="size-[95%] -rotate-90" />}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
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
        content: item.content,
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
          content: child.content,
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
    <div className="grid shrink-0 grid-cols-[.8fr_1.2fr] gap-0.5 border-t border-[var(--sb-border)] px-2 py-3">
      {links.map((link) => {
        const Icon = link.icon;
        return (
          <a
            key={link.label}
            href={link.href}
            aria-current={link.current ? "page" : undefined}
            className={`flex min-h-8 min-w-0 items-center gap-1.5 rounded-md px-1.5 text-xs font-medium text-[var(--sb-text-3)] transition-colors hover:bg-[var(--sb-hover)] hover:text-[var(--sb-text)] aria-[current=page]:text-[var(--sb-text)] ${focusRing}`}
          >
            <Icon
              className="size-3.5 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="truncate">{link.label}</span>
          </a>
        );
      })}
    </div>
  );
}

type SidebarNavProps = {
  drawerOpen: boolean;
  collapsed: boolean;
  sections: readonly SidebarSection[];
  pages: FlatPage[];
  activeKey: string;
  expandedKeys: Set<string>;
  onSelect: (page: FlatPage) => void;
  onToggle: (key: string) => void;
};

function SidebarNav({
  drawerOpen,
  collapsed,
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
    const up = el.scrollTop > 1 ? 12 : 0;
    const remaining = el.scrollHeight - el.clientHeight - el.scrollTop;
    const down = remaining > 1 ? 12 : 0;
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
      if (active) {
        const bounds = scroller.getBoundingClientRect();
        const row = active.getBoundingClientRect();
        if (row.bottom > bounds.bottom - 12)
          scroller.scrollTop += row.bottom - bounds.bottom + 12;
        else if (row.top < bounds.top + 12)
          scroller.scrollTop -= bounds.top + 12 - row.top;
      }
      updateFade();
    }, 230);
    return () => window.clearTimeout(timer);
  }, [activeKey, drawerOpen, collapsed, updateFade]);

  const mask =
    fade.up > 0 || fade.down > 0
      ? `linear-gradient(to bottom, transparent 0px, #000 ${fade.up}px, #000 calc(100% - ${fade.down}px), transparent 100%)`
      : undefined;

  return (
    <div
      ref={scrollerRef}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-5 [scrollbar-width:thin] [scrollbar-color:var(--sb-border-3)_transparent]"
      style={{ maskImage: mask, WebkitMaskImage: mask }}
    >
      <nav ref={contentRef} aria-label="Documentation" className="px-3">
        <div className="flex flex-col gap-5">
          {sections.map((section, sectionIndex) => (
            <div key={section.title}>
              <h2 className="mb-2 px-2.5 text-[13px] font-semibold leading-5 tracking-[-.01em] text-[var(--sb-text)]">
                {section.title}
              </h2>
              <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                {section.items.map((item, itemIndex) => {
                  const itemKey = pageKey(section.title, item.title);
                  const itemPage = pages.find((page) => page.key === itemKey);
                  const children = item.children ?? [];
                  const hasChildren = children.length > 0;
                  const expanded = hasChildren && expandedKeys.has(itemKey);
                  const isActive = activeKey === itemKey;
                  const isTrailActive = activeKey.startsWith(`${itemKey}/`);
                  const panelId = `${navId}-panel-${sectionIndex}-${itemIndex}`;
                  const Icon = item.icon;
                  return (
                    <li key={item.title}>
                      <div
                        className={`group flex min-h-8 items-center gap-0.5 rounded-lg border transition-colors motion-reduce:transition-none ${
                          isActive
                            ? "border-transparent bg-[var(--sb-selected)]"
                            : "border-transparent hover:bg-[var(--sb-hover)]"
                        }`}
                      >
                        <button
                          type="button"
                          aria-current={isActive ? "page" : undefined}
                          onClick={() => {
                            if (itemPage) onSelect(itemPage);
                          }}
                          className={`flex min-h-11 @min-[620px]:min-h-8 min-w-0 flex-1 items-center gap-2 rounded-md pl-2.5 pr-1 text-left text-[13px] leading-5 @min-[800px]:text-sm ${
                            isActive || isTrailActive
                              ? "font-semibold text-[var(--sb-text)]"
                              : "text-[var(--sb-text-2)]"
                          } ${navFocusRing}`}
                        >
                          <Icon
                            className={`size-4 shrink-0 ${isActive ? "" : "text-[var(--sb-text-3)]"}`}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span className="py-1 [overflow-wrap:anywhere]">
                            {item.title}
                          </span>
                        </button>
                        {hasChildren ? (
                          <button
                            type="button"
                            aria-label={`${expanded ? "Collapse" : "Expand"} ${item.title}`}
                            aria-expanded={expanded}
                            aria-controls={panelId}
                            onClick={() => onToggle(itemKey)}
                            className={`mr-1 grid size-8 @min-[620px]:size-7 shrink-0 place-items-center rounded-md text-[var(--sb-text-3)] hover:bg-[var(--sb-hover)] hover:text-[var(--sb-text)] ${navFocusRing}`}
                          >
                            <ChevronRight
                              className={`size-3.5 transition-transform duration-200 motion-reduce:transition-none ${expanded ? "rotate-90" : ""}`}
                              aria-hidden="true"
                            />
                          </button>
                        ) : null}
                      </div>
                      {hasChildren ? (
                        <div
                          id={panelId}
                          inert={!expanded}
                          aria-hidden={!expanded}
                          className={`grid transition-[grid-template-rows,opacity] duration-200 motion-reduce:transition-none ${expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
                        >
                          <div className="min-h-0 overflow-hidden">
                            <ul className="my-1 ml-[18px] flex list-none flex-col gap-0.5 border-l border-[var(--sb-border-3)] pl-2.5">
                              {children.map((child) => {
                                const childKey = pageKey(
                                  section.title,
                                  item.title,
                                  child.title,
                                );
                                const childPage = pages.find(
                                  (page) => page.key === childKey,
                                );
                                const childActive = activeKey === childKey;
                                return (
                                  <li key={child.title}>
                                    <button
                                      type="button"
                                      aria-current={
                                        childActive ? "page" : undefined
                                      }
                                      onClick={() => {
                                        if (childPage) onSelect(childPage);
                                      }}
                                      className={`relative flex min-h-10 @min-[620px]:min-h-7 w-full items-center rounded-md px-2 text-left text-[13px] leading-5 @min-[800px]:text-sm ${
                                        childActive
                                          ? "bg-[var(--sb-selected)] font-semibold text-[var(--sb-text)] before:absolute before:-left-[11px] before:inset-y-1 before:w-0.5 before:rounded-full before:bg-[var(--sb-accent)]"
                                          : "text-[var(--sb-text-3)] hover:bg-[var(--sb-hover)] hover:text-[var(--sb-text)]"
                                      } ${navFocusRing}`}
                                    >
                                      <span className="py-1 [overflow-wrap:anywhere]">
                                        {child.title}
                                      </span>
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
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

function CommandSnippet({
  command,
}: {
  command: NonNullable<SidebarArticle["command"]>;
}) {
  const runners = {
    pnpm: "pnpm dlx",
    npm: "npx",
    yarn: "yarn dlx",
    bun: "bunx",
  };
  const [manager, setManager] = useState<keyof typeof runners>("pnpm");
  const supportsRunners = command.text.startsWith("pnpm dlx shadcn@");
  const commandText = supportsRunners
    ? command.text.replace(/^pnpm dlx/, runners[manager])
    : command.text;
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(commandText);
      setStatus("copied");
    } catch {
      setStatus("error");
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("idle"), 2200);
  };
  return (
    <div className="overflow-hidden rounded-xl border border-[var(--sb-border)] bg-[var(--sb-bg-2)]">
      <div className="flex h-10 items-center justify-between gap-3 border-b border-[var(--sb-border)] px-3.5">
        {supportsRunners ? (
          <div
            role="group"
            aria-label="Package manager"
            className="flex h-full items-stretch gap-3.5"
          >
            {(Object.keys(runners) as (keyof typeof runners)[]).map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={manager === name}
                onClick={() => {
                  setManager(name);
                  setStatus("idle");
                }}
                className={`-mb-px border-b-2 border-transparent text-xs font-medium text-[var(--sb-text-3)] hover:text-[var(--sb-text)] aria-pressed:border-[var(--sb-text)] aria-pressed:text-[var(--sb-text)] ${navFocusRing}`}
              >
                {name}
              </button>
            ))}
          </div>
        ) : (
          <span className="flex items-center gap-2 text-xs font-medium">
            <Terminal className="size-3.5" aria-hidden="true" />
            Terminal
          </span>
        )}
        <button
          type="button"
          onClick={copy}
          aria-label={status === "copied" ? "Command copied" : "Copy command"}
          className={`flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-[var(--sb-text-3)] hover:bg-[var(--sb-hover)] hover:text-[var(--sb-text)] ${focusRing}`}
        >
          {status === "copied" ? (
            <Check className="size-3.5" aria-hidden="true" />
          ) : (
            <Copy className="size-3.5" aria-hidden="true" />
          )}
          <span className="hidden @min-[490px]:inline">
            {status === "copied" ? "Copied" : "Copy"}
          </span>
        </button>
      </div>
      <pre className="m-0 overflow-x-auto whitespace-pre-wrap [overflow-wrap:anywhere] px-4 py-4 font-mono text-[13px] leading-6 text-[var(--sb-text)]">
        <code>{commandText}</code>
      </pre>
      <span role="status" className="sr-only">
        {status === "copied"
          ? "Command copied to clipboard"
          : status === "error"
            ? "Could not copy. Select the command manually."
            : ""}
      </span>
      {status === "error" ? (
        <p className="px-4 pb-3 text-xs text-[var(--sb-text-3)]">
          Could not copy automatically. Select the command to copy it.
        </p>
      ) : null}
    </div>
  );
}

export function DocsSidebar({
  title = DEFAULT_TITLE,
  brandName = "DaVinciUI",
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
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeSection, setActiveSection] = useState("overview");

  const rootRef = useRef<HTMLDivElement>(null);
  const sectionJump = useRef<{ top: number; distance: number } | null>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchDialogRef = useRef<HTMLDivElement>(null);
  const desktopToggleRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const baseId = useId();
  const drawerId = `${baseId}-drawer`;
  const listboxId = `${baseId}-search`;

  const activePage = pages.find((page) => page.key === activeKey) ?? pages[0];
  const resolvedActiveKey = activePage?.key ?? "";

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return pages;
    const words = term.split(/\s+/);
    return pages
      .map((page) => {
        const title = page.title.toLowerCase();
        const haystack = [
          title,
          page.description,
          page.sectionTitle,
          page.parentTitle ?? "",
        ]
          .join(" ")
          .toLowerCase();
        const rank =
          title === term
            ? 0
            : title.startsWith(term)
              ? 1
              : title.includes(term)
                ? 2
                : 3;
        return {
          page,
          rank,
          match: words.every((word) => haystack.includes(word)),
        };
      })
      .filter(({ match }) => match)
      .sort((a, b) => a.rank - b.rank)
      .map(({ page }) => page);
  }, [pages, query]);

  useEffect(() => {
    if (!searchOpen) return;
    const list = document.getElementById(listboxId);
    const option = document.getElementById(
      `${listboxId}-option-${selectedIndex}`,
    );
    if (!list || !option) return;
    const bounds = list.getBoundingClientRect();
    const row = option.getBoundingClientRect();
    if (row.bottom > bounds.bottom)
      list.scrollTop += row.bottom - bounds.bottom;
    else if (row.top < bounds.top) list.scrollTop -= bounds.top - row.top;
  }, [searchOpen, selectedIndex, listboxId, query]);

  const pageIndex = pages.findIndex((page) => page.key === resolvedActiveKey);
  const previousPage = pageIndex > 0 ? pages[pageIndex - 1] : undefined;
  const nextPage = pageIndex >= 0 ? pages[pageIndex + 1] : undefined;
  const article = activePage?.content;
  const relatedPages = useMemo(() => {
    if (!activePage) return [];
    const explicit = activePage.content?.related?.flatMap((key) => {
      const page = pages.find(
        (entry) => entry.key === key && entry.key !== activePage.key,
      );
      return page ? [page] : [];
    });
    if (explicit?.length) return explicit.slice(0, 3);
    const peers = pages.filter((page) => page.key !== activePage.key);
    return [
      ...peers.filter((page) => page.itemKey === activePage.itemKey),
      ...peers.filter(
        (page) =>
          page.itemKey !== activePage.itemKey &&
          page.sectionTitle === activePage.sectionTitle,
      ),
      ...peers.filter((page) => page.sectionTitle !== activePage.sectionTitle),
    ].slice(0, 3);
  }, [activePage, pages]);

  const tocItems = useMemo(
    () => [
      { id: "overview", label: "Overview" },
      ...(article?.command
        ? [{ id: "quick-start", label: article.command.label }]
        : []),
      ...(article?.notes?.length
        ? [{ id: "good-to-know", label: "Good to know" }]
        : []),
      ...(relatedPages.length
        ? [{ id: "related-pages", label: "Related pages" }]
        : []),
    ],
    [article, relatedPages.length],
  );

  const selectPage = useCallback(
    (page: FlatPage) => {
      sectionJump.current = null;
      setActiveKey(page.key);
      if (parentKeys.has(page.itemKey)) {
        setExpandedKeys((current) =>
          current.has(page.itemKey)
            ? current
            : new Set(current).add(page.itemKey),
        );
      }
      setMobileOpen(false);
      if (
        menuButtonRef.current?.getClientRects().length &&
        !searchInputRef.current
      )
        requestAnimationFrame(() => mainRef.current?.focus());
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
      if (
        previous &&
        document.contains(previous) &&
        previous.getClientRects().length
      )
        previous.focus();
      else
        (desktopToggleRef.current?.getClientRects().length
          ? desktopToggleRef.current
          : menuButtonRef.current
        )?.focus();
    });
  };

  const handleMainScroll = () => {
    const main = mainRef.current;
    if (!main) return;
    // Keep the clicked heading selected throughout a smooth jump, even when
    // several headings share the last scroll position. Resume tracking on
    // manual scrolling away from the destination.
    const jump = sectionJump.current;
    if (jump) {
      const distance = Math.abs(jump.top - main.scrollTop);
      if (distance <= jump.distance || distance < 1) {
        jump.distance = distance;
        return;
      }
      sectionJump.current = null;
    }
    const threshold = main.getBoundingClientRect().top + 64;
    let current = "overview";
    for (const item of tocItems) {
      const target = main.querySelector<HTMLElement>(
        `[data-section="${item.id}"]`,
      );
      if (target && target.getBoundingClientRect().top <= threshold) {
        current = item.id;
      }
    }
    if (
      main.scrollHeight - main.clientHeight - main.scrollTop < 2 &&
      main.scrollTop > 0
    ) {
      current = tocItems.at(-1)?.id ?? current;
    }
    setActiveSection((previous) => (previous === current ? previous : current));
  };

  const scrollToSection = (id: string) => {
    const target = mainRef.current?.querySelector<HTMLElement>(
      `[data-section="${id}"]`,
    );
    if (!target) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const main = mainRef.current;
    if (!main) return;
    const top =
      id === "overview"
        ? 0
        : main.scrollTop +
          target.getBoundingClientRect().top -
          main.getBoundingClientRect().top -
          24;
    const destination = Math.min(top, main.scrollHeight - main.clientHeight);
    sectionJump.current = {
      top: destination,
      distance: Math.abs(destination - main.scrollTop),
    };
    main.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
    setActiveSection(id);
  };

  const onRootKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      event.stopPropagation();
      if (searchOpen) closeSearch();
      else
        openSearch(
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null,
        );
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
      menuButtonRef.current?.focus();
    }
  };

  const onSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeSearch();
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

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width >= 620) setMobileOpen(false);
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  const navProps = {
    drawerOpen: mobileOpen,
    collapsed: desktopCollapsed,
    sections,
    pages,
    activeKey: resolvedActiveKey,
    expandedKeys,
    onSelect: selectPage,
    onToggle: toggleExpanded,
  };

  const parent = activePage?.parentTitle
    ? pages.find((page) => page.key === activePage.itemKey)
    : undefined;
  const currentSection = pages.find(
    (page) => page.sectionTitle === activePage?.sectionTitle,
  );
  const ActiveIcon = activePage?.icon;
  return (
    <div
      ref={rootRef}
      onKeyDown={onRootKeyDown}
      className={`@container relative flex h-full min-h-[min(540px,100svh)] w-full flex-1 overflow-hidden bg-[var(--sb-bg)] text-[var(--sb-text)] antialiased ${rootVars} ${className}`}
      style={{
        fontFamily: "var(--font-sans, ui-sans-serif), system-ui, sans-serif",
      }}
    >
      <div
        inert={searchOpen}
        className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
      >
        <header className="flex h-[60px] shrink-0 items-center gap-2 border-b border-[var(--sb-border)] px-4 @min-[620px]:gap-4 @min-[620px]:px-5">
          <div className="flex min-w-0 items-center gap-2.5 @min-[620px]:w-[183px] @min-[800px]:w-[213px]">
            <a
              href={homeHref}
              className={`flex min-w-0 items-center gap-2 rounded-md ${focusRing}`}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[var(--sb-text)] text-[var(--sb-bg)]">
                <LeafMark className="size-6" />
              </span>
              <span className="truncate text-[16px] font-semibold tracking-[-.045em]">
                {brandName}
              </span>
            </a>
            <span className="hidden h-4 w-px rotate-[20deg] bg-[var(--sb-border-3)] @min-[360px]:block" />
            <span className="hidden truncate text-sm text-[var(--sb-text-3)] @min-[360px]:block">
              {title}
            </span>
          </div>
          <button
            type="button"
            onClick={(event) => openSearch(event.currentTarget)}
            aria-label="Search documentation"
            aria-keyshortcuts="Meta+K Control+K"
            className={`ml-auto flex size-10 shrink-0 items-center justify-center gap-2 rounded-lg text-[13px] text-[var(--sb-text-3)] transition-colors hover:bg-[var(--sb-hover)] hover:text-[var(--sb-text)] @min-[620px]:mx-auto @min-[620px]:h-8 @min-[620px]:w-[31%] @min-[620px]:max-w-[340px] @min-[620px]:border @min-[620px]:border-[var(--sb-border)] @min-[620px]:bg-[var(--sb-bg-2)] @min-[620px]:pl-3 @min-[620px]:pr-1.5 ${focusRing}`}
          >
            <Search
              className="size-4 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="hidden flex-1 text-left @min-[620px]:block">
              Search docs
            </span>
            <span className="hidden @min-[620px]:flex">
              <Kbd>⌘ K</Kbd>
            </span>
          </button>
          <div className="flex shrink-0 items-center justify-end gap-1.5 @min-[620px]:w-[183px] @min-[800px]:w-[213px]">
            {action && (
              <a
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--sb-text)] px-3 text-xs font-medium text-[var(--sb-bg)] transition-opacity hover:opacity-80 ${focusRing}`}
                href={action.href}
              >
                {action.label}
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              ref={menuButtonRef}
              aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={mobileOpen}
              aria-controls={drawerId}
              onClick={() => setMobileOpen((open) => !open)}
              className={`-mr-2 grid size-10 place-items-center rounded-md hover:bg-[var(--sb-hover)] @min-[620px]:hidden ${focusRing}`}
            >
              {mobileOpen ? (
                <X className="size-5" />
              ) : (
                <Menu className="size-5" />
              )}
            </button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          <aside
            id={drawerId}
            aria-label="Sidebar"
            className={`absolute inset-x-0 bottom-0 top-[60px] z-20 flex-col bg-[var(--sb-rail)] @min-[620px]:static @min-[620px]:w-[228px] @min-[620px]:shrink-0 @min-[620px]:border-r @min-[620px]:border-[var(--sb-border)] @min-[800px]:w-[246px] ${mobileOpen ? "flex" : "hidden"} ${desktopCollapsed ? "@min-[620px]:hidden" : "@min-[620px]:flex"}`}
          >
            <SidebarNav {...navProps} />
            <SidebarFooter links={footerLinks} />
          </aside>

          <div
            ref={mainRef}
            role="region"
            aria-label="Documentation article"
            inert={mobileOpen}
            tabIndex={-1}
            onScroll={handleMainScroll}
            className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin] focus:outline-none"
          >
            {activePage ? (
              <div className="mx-auto grid w-full max-w-[1050px] grid-cols-1 gap-8 px-5 pb-12 pt-5 @min-[800px]:px-9 @min-[800px]:pt-6 @min-[1024px]:grid-cols-[minmax(0,1fr)_164px] @min-[1024px]:gap-[4cqw] @min-[1200px]:px-12">
                <article className="mx-auto w-full min-w-0 max-w-[688px] [overflow-wrap:anywhere]">
                  <div className="flex min-h-8 items-center gap-2">
                    <button
                      ref={desktopToggleRef}
                      type="button"
                      aria-label={
                        desktopCollapsed ? "Show sidebar" : "Hide sidebar"
                      }
                      aria-expanded={!desktopCollapsed}
                      aria-controls={drawerId}
                      onClick={() => setDesktopCollapsed((value) => !value)}
                      className={`-ml-1.5 hidden size-7 shrink-0 place-items-center rounded-md text-[var(--sb-text-3)] hover:bg-[var(--sb-hover)] @min-[620px]:grid ${focusRing}`}
                    >
                      {desktopCollapsed ? (
                        <PanelLeftOpen className="size-4" />
                      ) : (
                        <PanelLeftClose className="size-4" />
                      )}
                    </button>
                    <nav
                      aria-label="Breadcrumb"
                      className="flex min-w-0 flex-1 items-center gap-1.5 text-[12px] text-[var(--sb-text-3)]"
                    >
                      {currentSection &&
                      currentSection.key !== activePage.key ? (
                        <button
                          type="button"
                          className={`truncate hover:text-[var(--sb-text)] ${focusRing}`}
                          onClick={() => selectPage(currentSection)}
                        >
                          {activePage.sectionTitle}
                        </button>
                      ) : (
                        <span className="truncate">
                          {activePage.sectionTitle}
                        </span>
                      )}
                      {parent && (
                        <>
                          <ChevronRight
                            aria-hidden="true"
                            className="hidden size-3 shrink-0 @min-[850px]:block"
                          />
                          <button
                            type="button"
                            className={`hidden truncate hover:text-[var(--sb-text)] @min-[850px]:block ${focusRing}`}
                            onClick={() => selectPage(parent)}
                          >
                            {parent.title}
                          </button>
                        </>
                      )}
                      <ChevronRight
                        aria-hidden="true"
                        className="size-3 shrink-0"
                      />
                      <span
                        aria-current="page"
                        className="truncate font-medium text-[var(--sb-text)]"
                      >
                        {activePage.title}
                      </span>
                    </nav>
                    {activePage.href && (
                      <a
                        href={activePage.href}
                        target="_blank"
                        rel="noreferrer"
                        aria-label="Open page"
                        title="Open page in a new tab"
                        className={`flex h-8 shrink-0 items-center gap-1 rounded-md px-1.5 text-[12px] font-medium text-[var(--sb-text-3)] hover:bg-[var(--sb-hover)] hover:text-[var(--sb-text)] ${focusRing}`}
                      >
                        <span className="hidden @min-[800px]:block">
                          Open page
                        </span>
                        <ArrowUpRight className="size-4" aria-hidden="true" />
                      </a>
                    )}
                    {tocItems.length > 1 && (
                      <details
                        key={activePage.key}
                        className="group relative shrink-0 @min-[1024px]:hidden"
                        onBlur={(event) => {
                          if (
                            !event.currentTarget.contains(event.relatedTarget)
                          )
                            event.currentTarget.open = false;
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            event.currentTarget.open = false;
                            event.currentTarget
                              .querySelector("summary")
                              ?.focus();
                          }
                        }}
                      >
                        <summary
                          aria-label="On this page"
                          title="On this page"
                          className={`flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-md px-2 text-xs text-[var(--sb-text-2)] hover:bg-[var(--sb-hover)] group-open:bg-[var(--sb-hover)] [&::-webkit-details-marker]:hidden ${focusRing}`}
                        >
                          <ListTree className="size-4" aria-hidden="true" />
                          <span className="hidden @min-[490px]:block">
                            On this page
                          </span>
                        </summary>
                        <nav
                          aria-label="Page section menu"
                          className="absolute right-0 top-10 z-10 w-52 rounded-xl border border-[var(--sb-border)] bg-[var(--sb-bg)] p-1.5 shadow-[var(--sb-shadow)]"
                        >
                          {tocItems.map((item) => (
                            <button
                              type="button"
                              key={item.id}
                              aria-current={
                                activeSection === item.id
                                  ? "location"
                                  : undefined
                              }
                              onClick={(event) => {
                                const details =
                                  event.currentTarget.closest("details");
                                if (details) {
                                  details.open = false;
                                  details
                                    .querySelector("summary")
                                    ?.focus({ preventScroll: true });
                                }
                                scrollToSection(item.id);
                              }}
                              className={`block min-h-10 w-full rounded-md px-3 text-left text-sm text-[var(--sb-text-2)] hover:bg-[var(--sb-hover)] aria-[current=location]:font-semibold ${focusRing}`}
                            >
                              {item.label}
                            </button>
                          ))}
                        </nav>
                      </details>
                    )}
                  </div>
                  <header
                    data-section="overview"
                    className="mt-5 @min-[800px]:mt-6"
                  >
                    <div className="flex items-center gap-3">
                      {!article?.illustration && ActiveIcon && (
                        <ActiveIcon
                          className="size-7 shrink-0 text-[var(--sb-text-3)]"
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                      )}
                      <h1 className="text-balance text-[clamp(32px,3.7cqw,42px)] font-semibold leading-[1.13] tracking-[-.048em]">
                        {activePage.title}
                      </h1>
                    </div>
                    <p className="mt-2 max-w-[63ch] text-pretty text-[16px] leading-[1.55] tracking-[-.012em] text-[var(--sb-text-3)]">
                      {activePage.description}
                    </p>
                    {article?.illustration && (
                      <div className="mt-6 overflow-hidden rounded-2xl border border-[var(--sb-border)]">
                        <ComponentStack />
                      </div>
                    )}
                    {article?.overview && (
                      <p className="mt-5 max-w-[72ch] text-[15px] leading-[1.72] tracking-[-0.008em] text-[var(--sb-text-2)]">
                        {article.overview}
                      </p>
                    )}
                  </header>
                  <div className="space-y-9 pt-8">
                    {article?.command ? (
                      <section
                        data-section="quick-start"
                        className="scroll-mt-6"
                      >
                        <h2 className="text-[21px] font-semibold leading-7 tracking-[-0.025em]">
                          {article.command.label}
                        </h2>
                        {article.command.description ? (
                          <p className="mt-2 text-[14px] leading-6 text-[var(--sb-text-3)]">
                            {article.command.description}
                          </p>
                        ) : null}
                        <div className="mt-3">
                          <CommandSnippet
                            key={activePage.key}
                            command={article.command}
                          />
                        </div>
                      </section>
                    ) : null}

                    {article?.notes?.length ? (
                      <section
                        data-section="good-to-know"
                        className="scroll-mt-6"
                      >
                        <h2 className="text-[21px] font-semibold leading-7 tracking-[-0.025em]">
                          Good to know
                        </h2>
                        <ul className="mt-3 flex list-none flex-col gap-3 rounded-xl border border-[var(--sb-border)] bg-[var(--sb-bg-2)] p-4">
                          {article.notes.map((note) => (
                            <li
                              key={note}
                              className="flex items-start gap-3 text-[14px] leading-6 text-[var(--sb-text-2)]"
                            >
                              <Info
                                className="mt-1 size-3.5 shrink-0 text-[var(--sb-text-3)]"
                                aria-hidden="true"
                              />
                              {note}
                            </li>
                          ))}
                        </ul>
                      </section>
                    ) : null}

                    {relatedPages.length ? (
                      <section
                        data-section="related-pages"
                        className="scroll-mt-6"
                      >
                        <h2 className="text-[21px] font-semibold leading-7 tracking-[-0.025em]">
                          Related pages
                        </h2>
                        <div className="mt-3 divide-y divide-[var(--sb-border)] border-y border-[var(--sb-border)]">
                          {relatedPages.map((page) => {
                            const Icon = page.icon;
                            return (
                              <button
                                key={page.key}
                                type="button"
                                onClick={() => selectPage(page)}
                                className={`group flex w-full min-w-0 items-center gap-4 py-4 text-left transition-colors hover:bg-[var(--sb-bg-2)] ${focusRing}`}
                              >
                                <Icon
                                  className="ml-1 size-[18px] shrink-0 text-[var(--sb-text-3)] group-hover:text-[var(--sb-text)]"
                                  strokeWidth={1.65}
                                  aria-hidden="true"
                                />
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[14px] font-medium leading-5">
                                    {page.title}
                                  </span>
                                  <span className="mt-0.5 block text-[13px] leading-5 text-[var(--sb-text-3)]">
                                    {page.description}
                                  </span>
                                </span>
                                <ArrowRight
                                  className="mr-2 size-4 shrink-0 text-[var(--sb-text-3)] transition-transform motion-safe:group-hover:translate-x-1"
                                  aria-hidden="true"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    ) : null}
                  </div>

                  {previousPage || nextPage ? (
                    <nav
                      aria-label="Page navigation"
                      className="mt-7 grid grid-cols-2 gap-3"
                    >
                      {previousPage ? (
                        <button
                          type="button"
                          onClick={() => selectPage(previousPage)}
                          className={`group flex min-w-0 items-start gap-2.5 rounded-lg border border-[var(--sb-border)] p-3.5 text-left hover:bg-[var(--sb-bg-2)] ${focusRing}`}
                        >
                          <ArrowLeft
                            className="mt-0.5 size-4 shrink-0 text-[var(--sb-text-3)]"
                            aria-hidden="true"
                          />
                          <span className="min-w-0">
                            <span className="block text-xs text-[var(--sb-text-3)]">
                              Previous
                            </span>
                            <span className="mt-1 block break-words text-sm font-medium">
                              {previousPage.title}
                            </span>
                          </span>
                        </button>
                      ) : (
                        <span />
                      )}
                      {nextPage ? (
                        <button
                          type="button"
                          onClick={() => selectPage(nextPage)}
                          className={`group flex min-w-0 items-start justify-end gap-2.5 rounded-lg border border-[var(--sb-border)] p-3.5 text-right hover:bg-[var(--sb-bg-2)] ${focusRing}`}
                        >
                          <span className="min-w-0">
                            <span className="block text-xs text-[var(--sb-text-3)]">
                              Next
                            </span>
                            <span className="mt-1 block break-words text-sm font-medium">
                              {nextPage.title}
                            </span>
                          </span>
                          <ArrowRight
                            className="mt-0.5 size-4 shrink-0 text-[var(--sb-text-3)]"
                            aria-hidden="true"
                          />
                        </button>
                      ) : null}
                    </nav>
                  ) : null}
                </article>

                <aside className="hidden min-w-0 @min-[1024px]:block">
                  <div className="sticky top-8 mt-[60px]">
                    <nav aria-label="On this page">
                      <div className="mb-3 flex items-center gap-2 text-[12px] font-semibold text-[var(--sb-text)]">
                        <ListTree
                          className="size-3.5 text-[var(--sb-text-3)]"
                          aria-hidden="true"
                        />{" "}
                        On this page
                      </div>
                      <ul className="m-0 flex list-none flex-col border-l border-[var(--sb-border)] p-0">
                        {tocItems.map((item) => (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => scrollToSection(item.id)}
                              aria-current={
                                activeSection === item.id
                                  ? "location"
                                  : undefined
                              }
                              className={`relative block w-full pl-4 py-2 text-left text-[13px] leading-[1.5] transition-colors ${activeSection === item.id ? "font-medium text-[var(--sb-text)] before:absolute before:-left-px before:inset-y-0 before:w-0.5 before:rounded-full before:bg-[var(--sb-accent)]" : "text-[var(--sb-text-3)] hover:text-[var(--sb-text)]"} ${focusRing}`}
                            >
                              {item.label}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </nav>
                    <button
                      type="button"
                      onClick={() => scrollToSection("overview")}
                      className={`mt-5 flex w-full items-center gap-2 border-t border-[var(--sb-border)] pt-4 text-xs font-medium text-[var(--sb-text-3)] hover:text-[var(--sb-text)] ${focusRing}`}
                    >
                      <ArrowUp className="size-3.5" aria-hidden="true" /> Back
                      to top
                    </button>
                  </div>
                </aside>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {searchOpen ? (
        <div
          className="absolute inset-0 z-50 flex items-start justify-center bg-black/55 px-4 backdrop-blur-[2px] [padding-top:clamp(16px,9cqw,88px)]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeSearch();
          }}
        >
          <div
            ref={searchDialogRef}
            role="dialog"
            onKeyDown={(event) => {
              if (event.key !== "Tab") return;
              const controls = Array.from(
                searchDialogRef.current?.querySelectorAll<HTMLElement>(
                  'input, button:not([tabindex="-1"])',
                ) ?? [],
              );
              const first = controls[0];
              const last = controls[controls.length - 1];
              if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last?.focus();
              } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first?.focus();
              }
            }}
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
                role="combobox"
                aria-expanded="true"
                aria-autocomplete="list"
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
              className="max-h-[min(42vh,320px)] overflow-y-auto overscroll-contain p-1.5 [scrollbar-width:thin]"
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
                          ? "bg-[var(--sb-hover)] text-[var(--sb-text)]"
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

export default DocsSidebar;
