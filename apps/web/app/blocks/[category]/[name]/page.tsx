import type { Metadata } from "next";
import type { ReactElement } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";

import { absoluteUrl } from "@/lib/site";

import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-json-ld";
import { BlockGuide } from "@/components/blocks/block-extras";
import { BlockDisplay } from "@/components/blocks/block-display";
import {
  getAllBlockStaticParams,
  getAllBlocks,
  getBlockCategoryHref,
} from "@/lib/blocks/registry";
import categories from "@/registry/generated/block-categories.json";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getAllBlockStaticParams();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; name: string }>;
}): Promise<Metadata> {
  const { category, name } = await params;
  const item = getAllBlocks().find((block) => block.name === name);

  if (!item) return {};

  return {
    title: `${item.title} Block`,
    description: item.description,
    alternates: {
      canonical: absoluteUrl(`/blocks/${category}/${name}`),
    },
  };
}

export default async function BlockDetailPage({
  params,
}: {
  params: Promise<{ category: string; name: string }>;
}): Promise<ReactElement> {
  const { category, name } = await params;
  const blocks = getAllBlocks();
  const block = blocks.find(
    (item) => item.name === name && item.categories.includes(category),
  );
  const categoryItem = categories.find((item) => item.name === category);

  if (!block || !categoryItem) notFound();
  const links = blocks.map((item) => ({
    title: item.title,
    href: getBlockCategoryHref(item),
  }));

  return (
    <div className="mx-auto max-w-[1360px] pb-16 sm:px-5">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", path: "/" },
          { name: "Blocks", path: "/blocks" },
          { name: categoryItem.title, path: `/blocks/${category}` },
          { name: block.title, path: `/blocks/${category}/${name}` },
        ]}
      />
      <header className="py-6 sm:py-8">
        <nav
          aria-label="Breadcrumb"
          className="mb-4 flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Link href="/blocks" className="hover:text-foreground">
            Blocks
          </Link>
          <ChevronRight className="size-3.5" />
          <Link href={`/blocks/${category}`} className="hover:text-foreground">
            {categoryItem.title}
          </Link>
        </nav>
        <h1 className="text-3xl font-semibold tracking-[-.045em] sm:text-4xl">
          {block.title}
        </h1>
        <p className="mt-2 text-pretty text-sm text-muted-foreground sm:text-base">
          {block.description}
        </p>
      </header>
      <BlockDisplay
        name={block.name}
        navigation={{ links, current: getBlockCategoryHref(block) }}
      />
      <BlockGuide block={block} />
      <nav
        aria-label="More blocks"
        className="mx-auto mt-10 flex max-w-4xl flex-wrap items-center gap-3 border-t border-line pt-6 text-sm"
      >
        <Link href="/blocks" className="mr-auto font-medium">
          All blocks
        </Link>
        {links
          .filter((item) => item.href !== getBlockCategoryHref(block))
          .slice(0, 3)
          .map((item) => (
            <Link
              key={item.href}
              prefetch={false}
              href={item.href}
              className="rounded-lg border border-line px-3 py-2 hover:bg-muted"
            >
              {item.title}
            </Link>
          ))}
      </nav>
    </div>
  );
}
