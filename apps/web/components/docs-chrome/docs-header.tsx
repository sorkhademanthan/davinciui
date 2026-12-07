"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, Search } from "lucide-react"

import { CommandMenu } from "@/components/command-menu"
import { GitHubButton } from "@/components/github-button"
import { DavinciUILogo } from "@/components/logos/davinci-ui-logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { SITE_NAV_ITEMS, isSiteNavItemActive } from "@/lib/site-nav"
import { cn } from "@/lib/utils"
import { DocsMobileNav } from "./docs-mobile-nav"
export function DocsHeader() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const pathname = usePathname()

  return (
    <>
      <header
        data-docs-header
        className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur-md"
      >
      {/* Row 1 — navbar */}
      <div className="h-18 w-full">
        <div className="mx-auto grid h-full w-full grid-cols-[auto_1fr_auto] items-center gap-3 px-4 md:grid-cols-[1fr_auto_1fr] md:gap-4 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open documentation navigation"
              className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:hidden"
            >
              <Menu className="size-4" />
            </button>
            <Link
              href="/"
              prefetch={false}
              className="relative -left-[5px] inline-flex min-w-0 items-center gap-2 rounded-md text-foreground"
            >
              <DavinciUILogo className="size-8 shrink-0" />
              <span className="hidden min-w-0 translate-y-[2px] truncate text-xl font-semibold tracking-tight min-[360px]:inline">
                DAVINCIUI
              </span>
            </Link>
            <nav
              aria-label="Primary"
              className="ml-2 hidden items-center gap-0.5 text-[15px] font-normal min-[1120px]:flex"
            >
              {SITE_NAV_ITEMS.map((item) => {
                const active = isSiteNavItemActive(pathname, item.href)
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={false}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-md px-2 transition-colors duration-200 ease-out",
                      active
                        ? "text-foreground"
                        : "text-foreground/55 hover:text-foreground/80",
                    )}
                  >
                    {item.label}
                  </Link>
                )
              })}
            </nav>
          </div>

          <div className="flex items-center justify-center gap-2">
            <CommandMenu
              trigger={
                <button
                  type="button"
                  aria-label="Search documentation ⌘ K"
                  className="flex h-9 w-9 items-center justify-center gap-2 rounded-xl border border-border bg-background text-sm text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground md:w-[255px] md:justify-start md:px-3"
                >
                  <Search className="size-4 shrink-0" aria-hidden="true" />
                  <span className="hidden flex-1 text-left md:inline">Search documentation</span>
                  <kbd className="hidden h-5 items-center rounded border border-border bg-muted px-1.5 font-sans text-[10px] font-medium text-muted-foreground md:inline-flex">
                    ⌘K
                  </kbd>
                </button>
              }
            />
          </div>

          <div className="flex shrink-0 items-center justify-end gap-3">
            <GitHubButton className="hidden sm:inline-flex" />
            <Link
              href="/docs/installation"
              prefetch={false}
              className="hidden h-[34px] shrink-0 items-center whitespace-nowrap rounded-xl bg-primary px-4 text-[15px] font-medium text-primary-foreground transition-opacity hover:opacity-90 sm:inline-flex"
            >
              Get started
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </div>
      </header>
      <DocsMobileNav open={mobileOpen} onOpenChange={setMobileOpen} />
    </>
  )
}
