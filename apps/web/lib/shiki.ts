import { createHash } from "node:crypto";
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
const pendingHighlights = new Map<string, Promise<string>>();
const MAX_CACHE_BYTES = 16 * 1024 * 1024;
const MAX_CACHE_ENTRIES = 256;
let cacheBytes = 0;

function cacheHtml(key: string, html: string) {
  const size = (key.length + html.length) * 2;
  if (size > MAX_CACHE_BYTES) return;
  while (htmlCache.size >= MAX_CACHE_ENTRIES || cacheBytes + size > MAX_CACHE_BYTES) {
    const oldest = htmlCache.keys().next().value;
    if (oldest === undefined) break;
    cacheBytes -= (oldest.length + htmlCache.get(oldest)!.length) * 2;
    htmlCache.delete(oldest);
  }
  htmlCache.set(key, html);
  cacheBytes += size;
}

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
  const normalized = code.trim();
  const cacheKey = createHash("sha256")
    .update(JSON.stringify([lang, lightTheme, darkTheme, normalized]))
    .digest("hex");
  const cached = htmlCache.get(cacheKey);
  if (cached !== undefined) {
    htmlCache.delete(cacheKey);
    htmlCache.set(cacheKey, cached);
    return cached;
  }
  const inFlight = pendingHighlights.get(cacheKey);
  if (inFlight) return inFlight;

  const pending = (async () => {
    const highlighter = await getHighlighter();
    const html = highlighter.codeToHtml(normalized, {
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

    cacheHtml(cacheKey, html);
    return html;
  })();
  pendingHighlights.set(cacheKey, pending);
  try {
    return await pending;
  } finally {
    pendingHighlights.delete(cacheKey);
  }
}
