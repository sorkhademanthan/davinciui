"use client"

import { useEffect, useMemo, useRef, useState, type RefObject } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { getDocsNavForTab, type DocsNavGroup } from "@/config/docs"
import { cn } from "@/lib/utils"

import { getActiveDocsTab } from "./docs-tabs"

type NavItem = DocsNavGroup["items"][number]

function SidebarLink({
  item,
  active,
  onNavigate,
  activeRef,
}: {
  item: NavItem
  active: boolean
  onNavigate?: () => void
  activeRef?: RefObject<HTMLAnchorElement | null>
}) {
  return (
    <Link
      href={item.href}
      prefetch={false}
      ref={active ? activeRef : undefined}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      className={cn(
        "flex items-center gap-2 rounded-md px-2 py-1.5 text-[13.5px] leading-5 transition-colors",
        active
          ? "bg-zinc-900 font-medium text-white shadow-sm dark:bg-white dark:text-zinc-900"
          : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100",
      )}
    >
      <span className="truncate">{item.title}</span>
    </Link>
  )
}

export function DocsSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const tab = getActiveDocsTab(pathname)
  const groups = useMemo(() => getDocsNavForTab(tab), [tab])
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const activeRef = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    setExpanded((previous) => {
      const next = { ...previous }
      for (const group of groups) {
        for (const item of group.items) {
          if (
            item.items?.some(
              (child) =>
                pathname === child.href || pathname.startsWith(`${child.href}/`),
            )
          ) {
            next[item.href] = true
          }
        }
      }
      return next
    })
  }, [groups, pathname])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      activeRef.current?.scrollIntoView({ block: "nearest" })
    }, 30)
    return () => window.clearTimeout(timer)
  }, [pathname])

  return (
    <nav aria-label="Documentation navigation" className="flex flex-col gap-6 px-2.5 py-3 lg:pt-10">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
            {group.title}
          </p>
          <div className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              if (item.items?.length) {
                const isOpen = expanded[item.href] ?? false
                const childActive = item.items.some(
                  (child) =>
                    pathname === child.href ||
                    pathname.startsWith(`${child.href}/`),
                )
                return (
                  <div key={item.href}>
                    <button
                      type="button"
                      onClick={() =>
                        setExpanded((previous) => ({
                          ...previous,
                          [item.href]: !isOpen,
                        }))
                      }
                      aria-expanded={isOpen}
                      className={cn(
                        "flex w-full items-center gap-1 rounded px-2 py-1 text-left text-[11px] font-semibold uppercase tracking-wide transition-colors",
                        childActive
                          ? "text-zinc-900 dark:text-zinc-100"
                          : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200",
                      )}
                    >
                      <span className="flex-1 truncate text-left">{item.title}</span>
                      <svg
                        viewBox="0 0 16 16"
                        aria-hidden="true"
                        className={cn(
                          "size-3.5 shrink-0 transition-transform duration-150",
                          isOpen && "rotate-90",
                        )}
                      >
                        <path
                          d="M6 3.5 10.5 8 6 12.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                    {isOpen ? (
                      <div className="mt-1 flex flex-col gap-0.5">
                        {item.items.map((child) => {
                          const active =
                            pathname === child.href ||
                            pathname.startsWith(`${child.href}/`)
                          return (
                            <SidebarLink
                              key={child.href}
                              item={child}
                              active={active}
                              onNavigate={onNavigate}
                              activeRef={activeRef}
                            />
                          )
                        })}
                      </div>
                    ) : null}
                  </div>
                )
              }

              return (
                <SidebarLink
                  key={item.href}
                  item={item}
                  active={pathname === item.href}
                  onNavigate={onNavigate}
                  activeRef={activeRef}
                />
              )
            })}
          </div>
        </div>
      ))}
    </nav>
  )
}
