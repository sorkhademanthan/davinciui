import Link from "next/link";
import { cn } from "@/lib/utils";

export function BlocksNav({
  categories,
  selected,
}: {
  categories: { name: string; title: string; count: number }[];
  selected: string;
}) {
  return (
    <nav aria-label="Block categories" className="flex flex-wrap gap-1">
      {categories.map(({ name, title, count }) => (
        <Link
          key={name}
          href={name ? `/blocks/${name}` : "/blocks"}
          prefetch={false}
          aria-current={name === selected ? "page" : undefined}
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-1.5 py-2 min-[400px]:px-2.5 text-xs sm:px-3.5 sm:text-sm font-medium transition-colors",
            selected === name
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {title}
          <span className="hidden font-mono text-xs opacity-75 sm:inline">
            {count}
          </span>
        </Link>
      ))}
    </nav>
  );
}
