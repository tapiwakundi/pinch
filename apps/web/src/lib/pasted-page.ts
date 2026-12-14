// Reads a recipe page someone copied and pasted, for sites that won't let the
// importer open their links.
//
// This runs in the browser on purpose: a page's source is around 700 KB, and
// the import function stalls on uploads that size. The recipe part is about
// 30 KB. The function reads pages it fetches itself the same way, see
// supabase/functions/import-recipe/scrape.ts.
import {
  LINE_TAGS,
  SKIPPED_TAGS,
  focusOnRecipe,
  looksLikeHtml,
  readJsonLd,
  tidyLines,
} from "../../../../supabase/functions/import-recipe/page-text";

export { MIN_PASTED_CHARS } from "../../../../supabase/functions/import-recipe/page-text";

/** The recipe part of a page, as the import-recipe function takes it. */
export type PastedPage = {
  title: string | null;
  imageUrl: string | null;
  text: string;
  jsonLd: unknown[];
};

/**
 * Takes either the page's source (HTML, which keeps the photo and the site's
 * own recipe data) or the text copied off the page.
 */
export function readPastedPage(pasted: string): PastedPage {
  if (!looksLikeHtml(pasted)) {
    return {
      title: null,
      imageUrl: null,
      text: focusOnRecipe(tidyLines(pasted)),
      jsonLd: [],
    };
  }

  // DOMParser builds the page without running its scripts or loading its images.
  const doc = new DOMParser().parseFromString(pasted, "text/html");
  const meta = (selector: string) =>
    doc.querySelector(selector)?.getAttribute("content")?.trim() || null;
  const recipeData = [
    ...doc.querySelectorAll('script[type="application/ld+json"]'),
  ].map((script) => script.textContent ?? "");

  const pieces: string[] = [];
  collectText(doc.body, pieces);

  return {
    title: meta('meta[property="og:title"]') ?? (doc.title.trim() || null),
    imageUrl:
      meta('meta[property="og:image"]') ?? meta('meta[name="twitter:image"]'),
    text: focusOnRecipe(tidyLines(pieces.join(""))),
    jsonLd: readJsonLd(recipeData),
  };
}

/** The page's visible text, one line per block, the way a browser lays it out. */
function collectText(parent: Node, out: string[]) {
  for (const node of parent.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      // Line breaks inside the HTML source are just spaces on the page.
      out.push((node.textContent ?? "").replace(/\s+/g, " "));
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const tag = (node as Element).localName;
      if (SKIPPED_TAGS.has(tag)) continue;
      const startsLine = LINE_TAGS.has(tag);
      if (startsLine) out.push("\n");
      collectText(node, out);
      if (startsLine) out.push("\n");
    }
  }
}
