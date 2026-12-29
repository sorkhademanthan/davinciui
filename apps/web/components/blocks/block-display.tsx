import {
  createFileTreeForRegistryItemFiles,
  getAllBlocks,
} from "@/lib/blocks/registry";
import type { BlockNavigationData } from "./block-navigation";
import { BlockDemo } from "./block-demo";
import type { BlockIndexName } from "@/registry/generated/block-index";
import { BlockViewer } from "@/components/blocks/block-viewer";

export function BlockDisplay({
  name,
  navigation,
}: {
  name: string;
  navigation: BlockNavigationData;
}) {
  const item = getAllBlocks().find((block) => block.name === name);

  if (!item?.files?.length) return null;

  const tree = createFileTreeForRegistryItemFiles(item.files);
  return (
    <BlockViewer
      key={name}
      navigation={navigation}
      item={item}
      tree={tree}
    >
      <BlockDemo name={name as BlockIndexName} />
    </BlockViewer>
  );
}
