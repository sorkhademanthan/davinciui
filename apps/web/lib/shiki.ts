import { createHighlighterCore, type HighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import type { BundledLanguage, BundledTheme } from "shiki";
import { dvDark, dvLight } from "@/lib/code-themes";

import langTsx from "@shikijs/langs/tsx";
import langTypescript from "@shikijs/langs/typescript";
import langBash from "@shikijs/langs/bash";
import langJson from "@shikijs/langs/json";

// Singleton pattern - cache the highlighter instance
let highlighterPromise: Promise<HighlighterCore> | null = null;

// Fine-grained bundle: import only the grammars we use. The default `shiki`
// entry pulls the whole `@shikijs/langs` registry into every server function
// that imports this module (~245 grammar files), which bloated function
// bundles for no benefit.
const LANG_DEFINITIONS = [
  langTsx,
  langTypescript,
  langBash,
  langJson,
];
const THEMES = [dvLight, dvDark];

/**
 * Get or create a cached Shiki highlighter instance.
 * This is a CRITICAL performance optimization - creating a highlighter
 * is expensive (~200-500ms), so we only do it once.
 */
export async function getHighlighter(): Promise<HighlighterCore> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighterCore({
      themes: THEMES,
      langs: LANG_DEFINITIONS,
      // The JavaScript regex engine avoids the ~600KB oniguruma wasm payload
      // while supporting all grammars used on the site.
      engine: createJavaScriptRegexEngine(),
    });
  }
  return highlighterPromise;
}

/**
 * Shared HTML cache for code blocks.
 * In development, this provides instant re-renders.
 * In production, this works alongside Next.js page caching.
 */
const htmlCache = new Map<string, string>();

/**
 * Highlight code with caching.
 * Uses a content-addressable cache key to avoid redundant highlighting.
 */
export async function highlightCode(
  code: string,
  lang: BundledLanguage = "tsx",
  options: {
    lightTheme?: BundledTheme | typeof dvLight;
    darkTheme?: BundledTheme | typeof dvDark;
  } = {},
): Promise<string> {
  const lightTheme = options.lightTheme ?? dvLight;
  const darkTheme = options.darkTheme ?? dvDark;
  const cacheKey = `${lang}:${lightTheme}:${darkTheme}:${code}`;

  const cached = htmlCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const highlighter = await getHighlighter();

  const html = highlighter.codeToHtml(code.trim(), {
    lang,
    themes: {
      light: lightTheme as never,
      dark: darkTheme as never,
    },
    defaultColor: false,
    transformers: [
      {
        name: "line-classes",
        line(node, line) {
          this.addClassToHast(node, "line")
          node.properties["data-line"] = line
        },
      },
    ],
  });

  // Cache the result (limit cache size to prevent memory issues)
  if (htmlCache.size > 500) {
    // Clear oldest entries (simple LRU approximation)
    const firstKey = htmlCache.keys().next().value;
    if (firstKey) htmlCache.delete(firstKey);
  }
  htmlCache.set(cacheKey, html);

  return html;
}
