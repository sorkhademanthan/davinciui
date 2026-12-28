import { highlightCode } from "@/lib/shiki";
import {
  createFileTreeForRegistryItemFiles,
  getRegistryItem,
} from "@/lib/blocks/registry";
import type { HighlightedBlockFile } from "@/lib/blocks/types";
import type { BlockNavigationData } from "./block-navigation";
import { BlockDemo } from "./block-demo";
import type { BlockIndexName } from "@/registry/generated/block-index";
import { BlockViewer } from "@/components/blocks/block-viewer";

export async function BlockDisplay({
  name,
  navigation,
}: {
  name: string;
  navigation: BlockNavigationData;
}) {
  const item = await getRegistryItem(name);

  if (!item?.files) {
    return null;
  }

  const tree = createFileTreeForRegistryItemFiles(item.files);
  const highlightedFiles: HighlightedBlockFile[] = await Promise.all(
    item.files.map(async (file) => ({
      ...file,
      highlightedContent: await highlightCode(file.content ?? "", "tsx"),
    })),
  );

  return (
    <BlockViewer
      navigation={navigation}
      item={item}
      tree={tree}
      highlightedFiles={highlightedFiles}
    >
      <BlockDemo name={name as BlockIndexName} />
    </BlockViewer>
  );
}
