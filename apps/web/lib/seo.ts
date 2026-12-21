import type { Metadata } from "next";
import { absoluteUrl } from "@/lib/site";

/** Stable entity anchors shared by every JSON-LD block on the site. */
export const schemaIds = {
  organization: absoluteUrl("/#organization"),
  webSite: absoluteUrl("/#website"),
  person: absoluteUrl("/#person"),
  sourceCode: absoluteUrl("/#software"),
} as const;

/** Cache-busting version for social share images cached indefinitely by CDNs. */
export const OG_IMAGE_VERSION = "2";

export function versionedOgUrl(url: string): string {
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}v=${OG_IMAGE_VERSION}`;
}

/**
 * Self-referencing canonical for an internal path.
 *
 * Every indexable route must declare one explicitly — the root layout
 * intentionally omits a site-wide canonical so pages never collapse onto `/`.
 */
export function canonical(path: string): Metadata["alternates"] {
  return { canonical: absoluteUrl(path) };
}

/**
 * Crawlable but excluded from the index. Use for thin, duplicate, or
 * utility routes (coming-soon stubs, internal capture tools, duplicate
 * mirrors of a canonical page).
 */
export const NOINDEX: Metadata["robots"] = { index: false, follow: true };

const DESCRIPTION_MIN = 70;
const DESCRIPTION_MAX = 155;
const DESCRIPTION_SUFFIX =
  "Part of DavinciUI, a free and open-source React design system.";

function clampAtBoundary(text: string, max: number): string {
  const slice = text.slice(0, max);
  const sentenceEnd = Math.max(
    slice.lastIndexOf(". "),
    slice.lastIndexOf("! "),
    slice.lastIndexOf("? "),
  );

  if (sentenceEnd >= Math.floor(max * 0.55)) {
    return slice.slice(0, sentenceEnd + 1).trim();
  }

  const space = slice.lastIndexOf(" ");
  const cut = space > 0 ? slice.slice(0, space) : slice;
  return `${cut.replace(/[\s,;:–—-]+$/, "")}…`;
}

/**
 * Keep meta descriptions in the 70–155 character window Google usually
 * renders: trim long copy at a sentence/word boundary and pad short copy
 * with the product suffix instead of leaving a near-empty snippet.
 */
export function metaDescription(
  input: string,
  max = DESCRIPTION_MAX,
  min = DESCRIPTION_MIN,
): string {
  let text = input.replace(/\s+/g, " ").trim();

  if (text.length > max) {
    text = clampAtBoundary(text, max);
  }

  if (text.length < min) {
    text = `${text.replace(/[\s.]+$/, "")}. ${DESCRIPTION_SUFFIX}`;
    if (text.length > max) {
      text = clampAtBoundary(text, max);
    }
  }

  return text;
}
