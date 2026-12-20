import Link from "next/link";

import {
  formatUpdatedDate,
  getComponentUpdatedAt,
  getRouteUpdatedAt,
} from "@/lib/content-dates";
import { cn } from "@/lib/utils";

/**
 * Visible E-E-A-T byline. Dates come from real git history (or an explicit
 * frontmatter date); when no date is known only the author is shown.
 */
export function DocByline({
  path,
  slug,
  date,
  className,
}: {
  path?: string;
  slug?: string;
  date?: string;
  className?: string;
}) {
  const updatedAt =
    date ??
    (slug ? getComponentUpdatedAt(slug) : undefined) ??
    (path ? getRouteUpdatedAt(path) : undefined);

  return (
    <p
      className={cn(
        "flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted-foreground",
        className,
      )}
    >
      <span>
        By{" "}
        <Link prefetch={false}
          href="/about"
          className="font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
        >
          Manthan Sorkhade
        </Link>
      </span>
      {updatedAt ? (
        <>
          <span aria-hidden="true">·</span>
          <span>
            Updated{" "}
            <time dateTime={updatedAt}>{formatUpdatedDate(updatedAt)}</time>
          </span>
        </>
      ) : null}
    </p>
  );
}
