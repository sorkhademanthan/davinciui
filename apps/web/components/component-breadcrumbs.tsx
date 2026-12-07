"use client"

import { usePathname } from "next/navigation"
import { Breadcrumbs, type Crumb } from "@/components/breadcrumbs"
import { getCategoryHubPath } from "@/lib/component-categories"
import { cn } from "@/lib/utils"

/**
 * Section-aware breadcrumb for component detail pages. `/docs/components/[slug]`
 * uses the Docs trail; `/experience/components/[slug]` uses the Components
 * trail so the crumb reflects the actual route instead of always saying "Docs".
 */
export function ComponentBreadcrumbs({
  title,
  category,
  className,
}: {
  title: string
  category?: string
  className?: string
}) {
  const pathname = usePathname()
  const isExperience = pathname.startsWith("/experience/")

  const base: Crumb[] = isExperience
    ? [
        { label: "Home", href: "/" },
        { label: "Components", href: "/experience/components" },
      ]
    : [
        { label: "Home", href: "/" },
        { label: "Docs", href: "/docs" },
        { label: "Components", href: "/experience/components" },
      ]

  const items: Crumb[] = [
    ...base,
    ...(category
      ? [
          {
            label: category,
            href: isExperience ? undefined : getCategoryHubPath(category),
          },
        ]
      : []),
    { label: title },
  ]

  return <Breadcrumbs className={cn("hidden lg:flex", className)} items={items} />
}
