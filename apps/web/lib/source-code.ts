import { readFile } from "node:fs/promises";
import path from "node:path";

// Cache for source code - persists across renders
const sourceCache = new Map<string, string | null>();

const SOURCE_DIR = path.join(process.cwd(), "public", "r");
const SOURCE_SLUG = /^[a-z0-9-]+$/i;

type RegistryFile = { content?: unknown };
type RegistryJson = {
  files?: RegistryFile[];
  default?: { files?: RegistryFile[] };
};

function firstFileContent(registry: RegistryJson): string | null {
  const file = registry.files?.[0] ?? registry.default?.files?.[0];
  return file && typeof file.content === "string" ? file.content : null;
}

/**
 * Read component source code with caching.
 *
 * PERFORMANCE: reads `public/r/<slug>.json` from disk instead of using a
 * dynamic `import()`. A template-literal import made webpack emit a context
 * module for every registry JSON, and Next traced all ~160 chunks (≈3 MB) into
 * every docs function. A plain file read keeps those assets out of the page
 * bundles and lets the API route trace them explicitly.
 */
export async function readComponentSource(
  componentName: string,
): Promise<string | null> {
  // Check cache first
  const cached = sourceCache.get(componentName);
  if (cached !== undefined) {
    return cached;
  }

  if (!SOURCE_SLUG.test(componentName)) {
    sourceCache.set(componentName, null);
    return null;
  }

  try {
    const raw = await readFile(
      path.join(SOURCE_DIR, `${componentName}.json`),
      "utf8",
    );
    const content = firstFileContent(JSON.parse(raw) as RegistryJson);

    // Cache the result
    sourceCache.set(componentName, content);
    return content;
  } catch (error) {
    console.error(`Error loading registry for ${componentName}:`, error);
    sourceCache.set(componentName, null);
    return null;
  }
}

/**
 * Pre-warm the source cache for a list of component names.
 * Call this at build time or on initial page load for commonly used components.
 */
export async function preloadComponentSources(
  componentNames: string[],
): Promise<void> {
  await Promise.all(componentNames.map((name) => readComponentSource(name)));
}
