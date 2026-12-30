import { notFound } from "next/navigation"

import { PreviewThemeProvider } from "@/components/blocks/preview-theme-provider"
import type { BlockRegistryItem } from "@/lib/blocks/types"
import { cn } from "@/lib/utils"
import { BlockDemo } from "@/components/blocks/block-demo"
import { IntegrationsPreview } from "@/components/blocks/integrations-preview"
import { getBlockCategoryHref } from "@/lib/blocks/registry"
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

  return (
    <PreviewThemeProvider>
      <main
        id="main-content"
        className={cn(
          "min-h-screen bg-background text-foreground",
          item.meta?.previewClassName
        )}
      >
        {name === "integrations-01" ? (
          <IntegrationsPreview readQuery />
        ) : (
          <BlockDemo name={name as BlockIndexName} detailPath={getBlockCategoryHref(item)} />
        )}
      </main>
    </PreviewThemeProvider>
  )
}
