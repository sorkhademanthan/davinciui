"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes"
import { SmoothScroll } from "@/components/smooth-scroll"

function ThemeBridge() {
  const { setTheme } = useTheme()

  React.useEffect(() => {
    const handleThemeChange = (event: Event) => {
      const theme = (event as CustomEvent<{ theme?: string }>).detail?.theme
      if (theme === "light" || theme === "dark") setTheme(theme)
    }
    window.addEventListener("davinciui:theme-change", handleThemeChange)
    return () =>
      window.removeEventListener("davinciui:theme-change", handleThemeChange)
  }, [setTheme])

  return null
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
      enableColorScheme
    >
      <ThemeBridge />
      <SmoothScroll>{children}</SmoothScroll>
    </NextThemesProvider>
  )
}
