import type { Metadata } from "next";
import type { ReactElement } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { absoluteUrl } from "@/lib/site";

import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-json-ld";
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
  const block = getAllBlocks().find(
    (item) => item.name === name && item.categories.includes(category),
  );
  const categoryItem = categories.find((item) => item.name === category);

  if (!block || !categoryItem) notFound();

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", path: "/" },
          { name: "Blocks", path: "/blocks" },
          { name: categoryItem.title, path: `/blocks/${category}` },
          { name: block.title, path: `/blocks/${category}/${name}` },
        ]}
      />
      <section className="screen-line-bottom px-4 py-3">
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          {block.title}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          {block.description}
        </p>
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Link prefetch={false}
            href={`/blocks/${category}`}
            className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            {categoryItem.title}
          </Link>
          <Link prefetch={false}
            href={getBlockCategoryHref(block)}
            className="text-sm text-muted-foreground transition hover:text-foreground"
          >
            #{block.name}
          </Link>
        </div>
      </section>
      <BlockDisplay name={block.name} />
    </>
  );
}
