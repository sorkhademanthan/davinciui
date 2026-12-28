import { getAllBlocks, getBlockCategoryHref } from "@/lib/blocks/registry";
import categories from "@/registry/generated/block-categories.json";
import { covers } from "./block-covers";
import type { BlockIndexName } from "@/registry/generated/block-index";
import { BlocksCatalog } from "./blocks-catalog";

export function BlocksDirectory({ selected }: { selected?: string }) {
  const blocks = getAllBlocks();
  const active = categories
    .map((category) => ({
      name: category.name,
      title: category.title,
      count: blocks.filter((block) => block.categories.includes(category.name))
        .length,
    }))
    .filter((category) => category.count > 0);
  const current = categories.find((category) => category.name === selected);
  const items = blocks
    .filter((block) => !selected || block.categories.includes(selected))
    .map((block) => {
      const Cover = covers[block.name as BlockIndexName];
      return {
        cover: <Cover />,
        name: block.name,
        title: block.title,
        description: block.description,
        href: getBlockCategoryHref(block),
        category:
          categories.find((c) => c.name === block.categories[0])?.title ??
          "Blocks",
      };
    });
  return (
    <section className="mx-auto max-w-[1220px] px-1 pb-14 pt-7 sm:px-7 lg:pt-9">
      <BlocksCatalog
        title={current?.title ?? "Blocks"}
        selected={selected}
        items={items}
        categories={[
          { name: "", title: "All blocks", count: blocks.length },
          ...active,
        ]}
      />
    </section>
  );
}
