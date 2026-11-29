import type { Metadata } from "next"
import { DesignSystemLayoutShell } from "@/components/design-system/design-system-layout-shell"

export const metadata: Metadata = {
  title: {
    default: "Design System",
    template: "%s | DavinciUI",
  },
  description: "How we design — foundations, tokens, themes, and principles behind every component.",
  // The design-system app is an interactive builder and mirrors docs
  // foundations; keep it crawlable but out of the index so it never competes
  // with /docs/foundations/* or ships dozens of thin stub pages.
  robots: { index: false, follow: true },
}

export default function DesignSystemLayout({ children }: { children: React.ReactNode }) {
  return <DesignSystemLayoutShell>{children}</DesignSystemLayoutShell>
}
