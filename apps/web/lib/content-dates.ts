import {
  COMPONENT_UPDATED_AT,
  ROUTE_UPDATED_AT,
} from "@/lib/content-dates.generated";

function normalizePath(path: string): string {
  const withoutHash = path.split("#")[0] ?? path;
  const withoutQuery = withoutHash.split("?")[0] ?? withoutHash;
  if (!withoutQuery || withoutQuery === "/") return "/";
  return withoutQuery.replace(/\/$/, "") || "/";
}

/** Real last-modified date for a docs route, from git history. */
export function getRouteUpdatedAt(path: string): string | undefined {
  return ROUTE_UPDATED_AT[normalizePath(path)];
}

/** Real last-modified date for a documented component (page + source). */
export function getComponentUpdatedAt(slug: string): string | undefined {
  return COMPONENT_UPDATED_AT[slug];
}

/** Format an ISO date without timezone drift (dates are calendar dates). */
export function formatUpdatedDate(iso: string): string {
  if (typeof iso !== "string") return String(iso);
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}
