import { notFound } from "next/navigation"

import { PreviewShell } from "@/components/blocks/preview-shell"
import type { BlockRegistryItem } from "@/lib/blocks/types"
import { BlockDemo } from "@/components/blocks/block-demo"
import { getAllBlocks, getBlockCategoryHref } from "@/lib/blocks/registry"
import { blockIndex, type BlockIndexName } from "@/registry/generated/block-index"

export const dynamic = "force-static"
export const dynamicParams = false

export function generateStaticParams() {
  return Object.keys(blockIndex).map((name) => ({ name }))
}

export default async function BlockPreviewPage({
  params,
}: {
  params: Promise<{ name: string }>
}) {
  const { name } = await params
  const item = blockIndex[name as keyof typeof blockIndex] as
    | (BlockRegistryItem & { component: React.ComponentType })
    | undefined

  if (!item?.component) notFound()

  const detailHref = getBlockCategoryHref(item)
  const blocks = getAllBlocks().map((block) => ({
    name: block.name,
    title: block.title,
  }))

  return (
    <PreviewShell
      name={name}
      title={item.title}
      detailHref={detailHref}
      blocks={blocks}
      previewClassName={item.meta?.previewClassName}
    >
      <BlockDemo name={name as BlockIndexName} detailPath={detailHref} />
    </PreviewShell>
  )
}
