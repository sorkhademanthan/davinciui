import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { absoluteUrl } from "@/lib/site";

import { BlocksDirectory } from "@/components/blocks/blocks-directory";
import { getAllBlocks } from "@/lib/blocks/registry";
import categories from "@/registry/generated/block-categories.json";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return [...new Set(getAllBlocks().flatMap((block) => block.categories))].map(
    (category) => ({ category }),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const item = categories.find((candidate) => candidate.name === category);

  if (!item) return {};

  return {
    title: item.title,
    description: item.description,
    alternates: {
      canonical: absoluteUrl(`/blocks/${category}`),
    },
  };
}

export default async function BlocksCategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const item = categories.find((candidate) => candidate.name === category);

  if (!item || !getAllBlocks([category]).length) notFound();
  return <BlocksDirectory selected={category} />;
}
