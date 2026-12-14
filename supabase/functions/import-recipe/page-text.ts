// Picks the recipe out of a page's text.
//
// Shared by the import-recipe function (for pages it fetches) and the website
// (for pages someone pastes; see apps/web/src/lib/pasted-page.ts). Keep this
// file plain TypeScript with no imports, so both can load it.

export const MAX_TEXT_CHARS = 14_000
// Some sites ship enormous JSON-LD graphs; the recipe is near the front.
export const MAX_JSON_LD_CHARS = 20_000
// A pasted page shorter than this isn't a whole recipe page.
export const MIN_PASTED_CHARS = 200

/** Tags whose contents never show as page text. */
export const SKIPPED_TAGS = new Set(['script', 'style', 'noscript', 'template', 'nav', 'footer', 'iframe', 'svg'])

/**
 * Tags that start a new line on the page. Without this,
 * "<h2>Ingredients</h2><li>1 cup" reads as "Ingredients1 cup".
 */
export const LINE_TAGS = new Set(
  'address article aside blockquote br dd div dl dt fieldset figcaption figure form h1 h2 h3 h4 h5 h6 header hr li main ol p pre section table td th tr ul'.split(
    ' ',
  ),
)

/** True for page source (HTML), false for text copied off a page. */
export function looksLikeHtml(pasted: string): boolean {
  return /<(!doctype|html|head|body|script|meta)\b/i.test(pasted)
}

/** Single spaces, no blank lines. */
export function tidyLines(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim()
}

// A recipe card's headings, each on a line of its own ("Ingredients", "Ingredients 1x 2x 3x").
const INGREDIENTS_HEADING = /^ingredients\b.{0,30}$/gim
const STEPS_HEADING = /^(instructions|directions|method|preparation|steps)\b.{0,30}$/im

/**
 * Food blogs put the recipe card far down a long article, with comments after
 * it. When the text is too long to send whole, keep the part with the card
 * instead of the top of the article.
 */
export function focusOnRecipe(text: string): string {
  if (text.length <= MAX_TEXT_CHARS) return text

  // The card is the last "Ingredients" heading that is soon followed by a steps heading.
  // Articles often have an earlier "Ingredients you need" section without the amounts.
  const headings = [...text.matchAll(INGREDIENTS_HEADING)].map((match) => match.index)
  let card = headings.at(-1)
  for (const heading of headings) {
    if (STEPS_HEADING.test(text.slice(heading, heading + 8000))) card = heading
  }
  if (card === undefined) return text.slice(0, MAX_TEXT_CHARS)

  // Start a little above the heading: the card's title, times and servings sit there.
  const from = Math.max(0, card - 2000)
  return text.slice(from, from + MAX_TEXT_CHARS)
}

/** Parses a page's JSON-LD blocks, front first, until the size budget is spent. */
export function readJsonLd(blocks: string[]): unknown[] {
  const jsonLd: unknown[] = []
  let chars = 0
  for (const raw of blocks) {
    if (chars + raw.length > MAX_JSON_LD_CHARS) continue
    try {
      jsonLd.push(JSON.parse(raw) as unknown)
      chars += raw.length
    } catch {
      // ignore broken JSON-LD
    }
  }
  return jsonLd
}
