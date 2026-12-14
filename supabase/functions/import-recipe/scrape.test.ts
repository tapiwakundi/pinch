// Run from a copy outside the repo (Deno rewrites the root package.json otherwise):
//   cp -R supabase/functions/import-recipe /tmp/import-recipe && cd /tmp/import-recipe && deno test --allow-net=localhost
import { assert, assertEquals, assertRejects } from 'jsr:@std/assert@1'
import { focusOnRecipe, looksLikeHtml, MAX_JSON_LD_CHARS, MAX_TEXT_CHARS, readJsonLd, tidyLines } from './page-text.ts'
import { fetchRecipePage, PageUnavailableError, parseRecipePage } from './scrape.ts'

const RECIPE_LD = {
  '@context': 'https://schema.org',
  '@type': 'Recipe',
  name: 'Test Cake',
  recipeIngredient: ['1 cup flour'],
}

const PAGE_SOURCE = `<!doctype html>
<html>
  <head>
    <title>Test Cake - A Blog</title>
    <meta property="og:image" content="https://example.com/cake.jpg">
    <script type="application/ld+json">${JSON.stringify(RECIPE_LD)}</script>
  </head>
  <body>
    <nav>Home About</nav>
    <h1>Test Cake</h1>
    <p>Mix it.</p>
    <script>track()</script>
  </body>
</html>`

// ---- reading a page's HTML ----

Deno.test('a page is read: recipe data, photo, title and visible text', () => {
  const page = parseRecipePage('https://example.com/cake', PAGE_SOURCE)

  assertEquals(page.jsonLd, [RECIPE_LD])
  assertEquals(page.imageUrl, 'https://example.com/cake.jpg')
  assertEquals(page.title, 'Test Cake - A Blog')
  assertEquals(page.text, 'Test Cake\nMix it.')
  assertEquals(page.url, 'https://example.com/cake')
})

Deno.test('HTML with no spaces between tags still reads as separate lines', () => {
  const page = parseRecipePage(
    null,
    '<body><h2>Ingredients</h2><ul><li>1 cup flour</li><li>2 eggs</li></ul><p>Mix\n   well.</p></body>',
  )

  assertEquals(page.text, 'Ingredients\n1 cup flour\n2 eggs\nMix well.')
})

// A long food-blog article: story first, recipe card far down, comments after it.
const STORY = 'My grandmother baked every Sunday and I loved it.\n'.repeat(1200) // ~60k characters
const CARD = 'Ingredients\n1 cup flour\n2 eggs\nInstructions\nWhisk the UNIQUE-STEP together.\n'
const COMMENTS = 'Great recipe, thank you so much!\n'.repeat(1500)

Deno.test('a long fetched page keeps the recipe card', () => {
  const html = `<html><body><p>${STORY}</p><h2>Ingredients</h2><ul><li>1 cup flour</li></ul>
    <h2>Instructions</h2><p>Whisk the UNIQUE-STEP together.</p><p>${COMMENTS}</p></body></html>`
  const page = parseRecipePage('https://example.com/long', html)

  assert(page.text.includes('UNIQUE-STEP'))
  assert(page.text.length <= MAX_TEXT_CHARS)
})

// ---- picking the recipe out of a page's text (shared with the website's paste box) ----

Deno.test('page source is told apart from copied text', () => {
  assert(looksLikeHtml(PAGE_SOURCE))
  assert(looksLikeHtml(PAGE_SOURCE.replace('<!doctype html>', '')))
  assert(!looksLikeHtml('Pancakes\nUse 2 < 3 eggs & <b>mix</b>.'))
})

Deno.test('copied text is kept line by line, without blank lines or runs of spaces', () => {
  const copied = 'Pancakes\r\n\r\n\r\nIngredients\r\n  1 cup   flour\r\n2 < 3 eggs\r\nInstructions\r\nMix & fry.\r\n'

  assertEquals(tidyLines(copied), 'Pancakes\nIngredients\n1 cup flour\n2 < 3 eggs\nInstructions\nMix & fry.')
})

Deno.test('a short page is passed through whole', () => {
  const text = 'Toast\nIngredients\nBread\nInstructions\nToast it.'

  assertEquals(focusOnRecipe(text), text)
})

Deno.test('a long page keeps the recipe card, not just the top of the article', () => {
  const text = focusOnRecipe(tidyLines(STORY + CARD + COMMENTS))

  assert(text.includes('1 cup flour'))
  assert(text.includes('UNIQUE-STEP'))
  assert(text.length <= MAX_TEXT_CHARS)
})

Deno.test('ingredients mentioned in the story or the comments do not pull focus from the card', () => {
  const intro = 'The key ingredients are simple, and the instructions are easy.\n'
  const comment = 'I swapped some ingredients and ignored the instructions, still good.\n'
  const text = focusOnRecipe(tidyLines(intro + STORY + CARD + COMMENTS + comment + COMMENTS))

  assert(text.includes('UNIQUE-STEP'))
})

Deno.test('an article section about ingredients, above the card, is not mistaken for the card', () => {
  const section = 'Ingredients You Need\nFlour, eggs and a little patience.\nStep-by-step photos below.\n'
  const text = focusOnRecipe(tidyLines(section + STORY + CARD + COMMENTS))

  assert(text.includes('UNIQUE-STEP'))
})

Deno.test('a card heading with extra buttons on its line still counts ("Ingredients 1x 2x 3x")', () => {
  const card = 'Ingredients 1x 2x 3x\n1 cup flour\nInstructions\nWhisk the UNIQUE-STEP together.\n'
  const text = focusOnRecipe(tidyLines(STORY + card + COMMENTS))

  assert(text.includes('UNIQUE-STEP'))
})

Deno.test('a long page with no recipe headings keeps its top', () => {
  const text = focusOnRecipe(tidyLines(STORY + COMMENTS))

  assertEquals(text, tidyLines(STORY + COMMENTS).slice(0, MAX_TEXT_CHARS))
})

Deno.test('recipe data is kept from the front until the size budget is spent; broken blocks are skipped', () => {
  const small = JSON.stringify(RECIPE_LD)
  const huge = JSON.stringify({ '@graph': 'x'.repeat(MAX_JSON_LD_CHARS) })

  assertEquals(readJsonLd([small, '{not json', huge, small]), [RECIPE_LD, RECIPE_LD])
})

// ---- fetching a page from its site (against a stand-in site) ----

async function withSite(handler: (req: Request) => Response, run: (url: string) => Promise<void>) {
  const server = Deno.serve({ port: 0, onListen() {} }, handler)
  try {
    await run(`http://localhost:${server.addr.port}/recipe`)
  } finally {
    await server.shutdown()
  }
}

Deno.test('a site that refuses the request is reported as unavailable, so the app can offer pasting', async () => {
  await withSite(
    () => new Response('Just a moment...', { status: 403, headers: { 'cf-mitigated': 'challenge' } }),
    async (url) => {
      const err = await assertRejects(() => fetchRecipePage(url), PageUnavailableError)
      assert(/blocks/i.test(err.message), err.message)
    },
  )
})

Deno.test('a missing page is reported as unavailable with its status', async () => {
  await withSite(
    () => new Response('nope', { status: 404 }),
    async (url) => {
      const err = await assertRejects(() => fetchRecipePage(url), PageUnavailableError)
      assert(err.message.includes('404'), err.message)
    },
  )
})

Deno.test('a site that cannot be reached is reported as unavailable', async () => {
  // Nothing listens on port 1.
  await assertRejects(() => fetchRecipePage('http://localhost:1/recipe'), PageUnavailableError)
})

Deno.test('a page that loads is parsed', async () => {
  await withSite(
    () => new Response(PAGE_SOURCE, { headers: { 'content-type': 'text/html' } }),
    async (url) => {
      const page = await fetchRecipePage(url)
      assertEquals(page.jsonLd, [RECIPE_LD])
      assertEquals(page.url, url)
    },
  )
})
