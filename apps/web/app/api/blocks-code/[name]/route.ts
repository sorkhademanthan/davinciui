import { readFile } from "node:fs/promises";
import path from "node:path";
import { getAllBlocks } from "@/lib/blocks/registry";
import type { BlockRegistryItem, HighlightedBlockFile } from "@/lib/blocks/types";
import { highlightCode } from "@/lib/shiki";

// Build one response per published block. Preview-only visits never need it,
// and opening Code does not run syntax highlighting on a Vercel function.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getAllBlocks().map(({ name }) => ({ name }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  if (!getAllBlocks().some((block) => block.name === name)) {
    return Response.json({ error: "Block not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  // Use exactly the published installation source, rather than duplicating
  // the registry generator's import rewriting logic.
  const item: BlockRegistryItem = JSON.parse(
    await readFile(path.join(process.cwd(), "public", "r", `${name}.json`), "utf8"),
  );
  const files: HighlightedBlockFile[] = await Promise.all(
    item.files.map(async (file) => ({
      ...file,
      highlightedContent: await highlightCode(file.content ?? "", "tsx"),
    })),
  );
  return Response.json({ files });
}
