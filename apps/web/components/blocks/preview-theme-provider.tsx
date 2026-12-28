"use client";

import * as React from "react";
import { useTheme } from "next-themes";

import { getBlockTheme } from "@/lib/blocks/theme";

export function PreviewThemeProvider({
  theme,
  children,
}: {
  theme?: string | null;
  children: React.ReactNode;
}) {
  const { resolvedTheme } = useTheme();
  const [override, setOverride] = React.useState<string | null>(null);
  React.useEffect(() => {
    setOverride(new URLSearchParams(window.location.search).get("theme"));
  }, []);
  const selectedTheme = getBlockTheme(override ?? theme);

  React.useEffect(() => {
    if (selectedTheme.name === "system") return;

    const root = document.documentElement;
    const isDark = selectedTheme.className === "dark";
    root.classList.toggle("dark", isDark);
    root.classList.toggle("light", !isDark);
    root.style.colorScheme = isDark ? "dark" : "light";
    return () => {
      root.classList.toggle("dark", resolvedTheme === "dark");
      root.classList.toggle("light", resolvedTheme === "light");
      root.style.colorScheme = resolvedTheme ?? "";
    };
  }, [selectedTheme.className, selectedTheme.name, resolvedTheme]);

  return (
    <div
      className={selectedTheme.className}
      style={selectedTheme.style as React.CSSProperties}
    >
      {children}
    </div>
  );
}
