"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search } from "lucide-react";
import type { BlockIndexItem } from "@/lib/blocks/types";
import { BlocksNav } from "./blocks-nav";

type CatalogItem = Pick<BlockIndexItem, "name" | "title" | "description"> & {
  category: string;
  href: string;
  cover: React.ReactNode;
};

export function BlocksCatalog({
  items,
  categories,
  selected = "",
  title,
}: {
  items: CatalogItem[];
  categories: { name: string; title: string; count: number }[];
  selected?: string;
  title: string;
}) {
  const [query, setQuery] = useState("");
  const results = items.filter((item) =>
    [item.title, item.category, item.description, item.name]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-[-.05em] sm:text-4xl">
          {title}
        </h1>
        <label className="flex h-10 w-[48%] max-w-64 shrink-0 items-center gap-2 rounded-xl border border-line bg-muted/20 px-3 text-muted-foreground focus-within:ring-2 focus-within:ring-ring">
          <Search className="size-4 shrink-0" aria-hidden />
          <input
            type="search"
            aria-label="Search blocks"
            placeholder="Search"
            className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </div>
      <div className="my-5">
        <BlocksNav selected={selected} categories={categories} />
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {results.map((item) => (
          <Link
            key={item.name}
            href={item.href}
            prefetch={false}
            className="group min-w-0 overflow-hidden rounded-2xl border border-line transition-colors hover:border-foreground/35 focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <div
              data-block-cover={item.name}
              aria-hidden="true"
              className="@container aspect-[2/1] overflow-hidden border-b border-line"
            >
              <div className="size-full transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.025]">
                {item.cover}
              </div>
            </div>
            <div className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
              <h2 className="text-base font-semibold tracking-tight sm:text-lg">
                {item.title}
              </h2>
              <span className="ml-auto text-xs text-muted-foreground">
                {item.category}
              </span>
              <ArrowUpRight
                className="size-4 text-muted-foreground transition-colors group-hover:text-foreground"
                aria-hidden
              />
            </div>
          </Link>
        ))}
      </div>
      {!results.length && (
        <div
          role="status"
          className="rounded-xl border border-dashed border-line p-12 text-center text-muted-foreground"
        >
          No matching blocks.{" "}
          <button
            type="button"
            className="text-foreground underline underline-offset-4"
            onClick={() => setQuery("")}
          >
            Clear search
          </button>
        </div>
      )}
    </>
  );
}
