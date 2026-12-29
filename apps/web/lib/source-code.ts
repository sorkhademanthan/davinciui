import { readFile } from "node:fs/promises";
import path from "node:path";

// Cache for source code - persists across renders
const sourceCache = new Map<string, Promise<string | null>>();

const SOURCE_DIR = path.join(process.cwd(), "public", "r");
const SOURCE_SLUG = /^[a-z0-9-]+$/i;

let registryNamesPromise: Promise<Set<string>> | undefined;

function registryNames() {
  if (!registryNamesPromise) {
    registryNamesPromise = readFile(path.join(SOURCE_DIR, "registry.json"), "utf8")
      .then((raw) => {
        const index = JSON.parse(raw) as { items: { name?: unknown }[] };
        return new Set(index.items.flatMap(({ name }) =>
          typeof name === "string" && SOURCE_SLUG.test(name) ? [name] : [],
        ));
      })
      .catch((error) => {
        registryNamesPromise = undefined;
        throw error;
      });
  }
  return registryNamesPromise;
}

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
  if (!SOURCE_SLUG.test(componentName)) return null;

  // Only published names can reach the filesystem or enter the source cache.
  if (!(await registryNames()).has(componentName)) return null;

  const cached = sourceCache.get(componentName);
  if (cached) return cached;

  const pending = readFile(path.join(SOURCE_DIR, `${componentName}.json`), "utf8")
    .then((raw) => firstFileContent(JSON.parse(raw) as RegistryJson))
    .catch(() => {
      sourceCache.delete(componentName);
      return null;
    });
  sourceCache.set(componentName, pending);
  return pending;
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
