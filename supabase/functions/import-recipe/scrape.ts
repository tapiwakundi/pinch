import * as cheerio from 'npm:cheerio@1'

const MAX_TEXT_CHARS = 14_000
// Some sites ship enormous JSON-LD graphs; the recipe is near the front.
const MAX_JSON_LD_CHARS = 20_000

export type PageContent = {
  url: string
  title: string | null
  imageUrl: string | null
  text: string
  jsonLd: unknown[]
}

export async function fetchRecipePage(url: string): Promise<PageContent> {
  let response: Response
  try {
    response = await fetch(url, {
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(20_000),
    })
  } catch {
    throw new Error('Could not reach that page')
  }

  if (!response.ok) {
    throw new Error(`Could not fetch that page (${response.status})`)
  }

  return parseRecipePage(url, await response.text())
}

export function parseRecipePage(url: string, html: string): PageContent {
  const $ = cheerio.load(html)

  // Read the structured data before the scripts are stripped out below.
  const jsonLd: unknown[] = []
  let jsonLdChars = 0
  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).text()
    if (jsonLdChars + raw.length > MAX_JSON_LD_CHARS) return
    try {
      jsonLd.push(JSON.parse(raw) as unknown)
      jsonLdChars += raw.length
    } catch {
      // ignore broken JSON-LD
    }
  })

  const ogImage =
    $('meta[property="og:image"]').attr('content') ?? $('meta[name="twitter:image"]').attr('content') ?? null

  const title = $('meta[property="og:title"]').attr('content') ?? $('title').first().text() ?? null

  $('script, style, noscript, nav, footer, iframe, svg').remove()

  const text = $('body').text().replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT_CHARS)

  return {
    url,
    title: title?.trim() || null,
    imageUrl: ogImage,
    text,
    jsonLd,
  }
}
