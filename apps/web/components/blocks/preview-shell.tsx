"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  ArrowLeft,
  ChevronDown,
  LayoutGrid,
  Monitor,
  Moon,
  Smartphone,
  Sun,
  Tablet,
} from "lucide-react";

import { getBlockTheme } from "@/lib/blocks/theme";
import { cn } from "@/lib/utils";

type PreviewDevice = "mobile" | "tablet" | "desktop";

const previewDevices: {
  value: PreviewDevice;
  label: string;
  icon: typeof Smartphone;
}[] = [
  { value: "mobile", label: "Mobile", icon: Smartphone },
  { value: "tablet", label: "Tablet", icon: Tablet },
  { value: "desktop", label: "Desktop", icon: Monitor },
];

const deviceSizeClass: Record<PreviewDevice, string> = {
  mobile: "max-w-[390px]",
  tablet: "max-w-[768px]",
  desktop: "",
};

function isPreviewDevice(value: string | null): value is PreviewDevice {
  return value === "mobile" || value === "tablet" || value === "desktop";
}

export function PreviewShell({
  name,
  title,
  detailHref,
  blocks,
  previewClassName,
  children,
}: {
  name: string;
  title: string;
  detailHref: string;
  blocks: { name: string; title: string }[];
  previewClassName?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [device, setDevice] = React.useState<PreviewDevice>("desktop");
  const [override, setOverride] = React.useState<string | null>(null);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const themeParam = params.get("theme");
    const deviceParam = params.get("device");
    if (themeParam) setOverride(themeParam);
    if (isPreviewDevice(deviceParam)) setDevice(deviceParam);
    setMounted(true);
  }, []);

  const overrideTheme = override ? getBlockTheme(override) : null;
  const selectedTheme = getBlockTheme(
    override ?? (mounted ? resolvedTheme ?? "dark" : "dark"),
  );
  const isDark = overrideTheme
    ? overrideTheme.className === "dark"
    : mounted && resolvedTheme
      ? resolvedTheme === "dark"
      : true;

  const clearOverride = React.useCallback(() => {
    setOverride(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has("theme")) {
      url.searchParams.delete("theme");
      window.history.replaceState({}, "", url);
    }
  }, []);

  React.useEffect(() => {
    if (!override) return;

    const forced = getBlockTheme(override);
    if (forced.name === "system") return;

    const root = document.documentElement;
    const forcedDark = forced.className === "dark";
    root.classList.toggle("dark", forcedDark);
    root.classList.toggle("light", !forcedDark);
    root.style.colorScheme = forcedDark ? "dark" : "light";
    return () => {
      root.classList.toggle("dark", resolvedTheme === "dark");
      root.classList.toggle("light", resolvedTheme === "light");
      root.style.colorScheme = resolvedTheme ?? "";
    };
  }, [override, resolvedTheme]);

  React.useEffect(() => {
    const handleThemeChange = () => clearOverride();
    window.addEventListener("davinciui:theme-change", handleThemeChange);
    return () =>
      window.removeEventListener("davinciui:theme-change", handleThemeChange);
  }, [clearOverride]);

  function toggleTheme() {
    const next = isDark ? "light" : "dark";
    if (override) clearOverride();
    setTheme(next);
  }

  function chooseDevice(next: PreviewDevice) {
    setDevice(next);
    const url = new URL(window.location.href);
    if (next === "desktop") url.searchParams.delete("device");
    else url.searchParams.set("device", next);
    window.history.replaceState({}, "", url);
  }

  const framed = device !== "desktop";

  return (
    <div
      className={cn(
        "flex min-h-svh flex-col bg-background text-foreground",
        selectedTheme.className,
      )}
      style={selectedTheme.style as React.CSSProperties}
    >
      <header className="sticky top-0 z-40 shrink-0 border-b border-line bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
        <nav
          aria-label="Preview controls"
          className="flex h-14 w-full items-center gap-1.5 px-2 sm:gap-2 sm:px-4"
        >
          <Link
            href={detailHref}
            prefetch={false}
            aria-label={`Back to ${title} block`}
            title="Back to block documentation"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <span className="hidden max-w-[22%] min-w-0 truncate text-sm font-semibold tracking-tight sm:block">
            {title}
          </span>
          <span className="mx-1 hidden h-4 w-px shrink-0 bg-line sm:block" />
          <label className="relative flex min-w-0 flex-1 items-center rounded-lg border border-line bg-background text-sm sm:max-w-64">
            <LayoutGrid className="pointer-events-none absolute left-2.5 size-4 text-muted-foreground" />
            <select
              aria-label="Switch block"
              value={name}
              onChange={(event) =>
                router.push(`/preview/${event.currentTarget.value}`)
              }
              className="h-9 w-full cursor-pointer appearance-none truncate rounded-lg bg-transparent pr-7 pl-8 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {blocks.map((block) => (
                <option key={block.name} value={block.name}>
                  {block.title}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 size-4 text-muted-foreground" />
          </label>
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
            <div
              role="group"
              aria-label="Preview width"
              className="flex h-9 items-center rounded-lg border border-line bg-background p-0.5"
            >
              {previewDevices.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  aria-label={`${label} preview`}
                  title={`${label} preview`}
                  aria-pressed={device === value}
                  onClick={() => chooseDevice(value)}
                  className={cn(
                    "inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    device === value && "bg-muted text-foreground",
                  )}
                >
                  <Icon className="size-4" />
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={toggleTheme}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-background text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
          </div>
        </nav>
      </header>
      <div
        className={cn(
          "flex flex-1 flex-col",
          framed &&
            "items-center bg-muted/30 px-3 py-4 [background-image:radial-gradient(var(--color-line)_1px,transparent_1px)] [background-size:16px_16px] sm:px-6 sm:py-8",
        )}
      >
        <div
          className={cn(
            "flex w-full flex-col bg-background",
            framed
              ? cn(
                  "min-h-[560px] overflow-hidden rounded-[20px] border border-line shadow-[0_24px_70px_-40px_rgba(0,0,0,0.45)]",
                  deviceSizeClass[device],
                )
              : "flex-1",
          )}
        >
          <main
            id="main-content"
            className={cn(
              "w-full grow bg-background text-foreground",
              previewClassName,
            )}
          >
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
