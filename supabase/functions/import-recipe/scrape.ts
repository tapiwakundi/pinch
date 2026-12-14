import * as cheerio from 'npm:cheerio@1'
import { focusOnRecipe, LINE_TAGS, readJsonLd, SKIPPED_TAGS, tidyLines } from './page-text.ts'

export type PageContent = {
  // null when the page was pasted without a link
  url: string | null
  title: string | null
  imageUrl: string | null
  text: string
  jsonLd: unknown[]
}

/**
 * We couldn't get the page from its site. Pasting the page still works, so the
 * app offers that when it sees this error.
 */
export class PageUnavailableError extends Error {}

// Answers a site gives when it refuses automated requests (bot checks, sign-in walls, rate limits).
const REFUSAL_STATUSES = new Set([401, 403, 429, 451])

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
    throw new PageUnavailableError('Could not reach that page.')
  }

  if (!response.ok) {
    // Recipe sites behind Cloudflare turn away requests from cloud servers like ours.
    const challenged = response.headers.get('cf-mitigated')
    console.error('Page fetch refused', url, response.status, challenged ? `cf-mitigated: ${challenged}` : '')
    await response.body?.cancel()
    if (challenged || REFUSAL_STATUSES.has(response.status)) {
      throw new PageUnavailableError('That site blocks apps like Pinch from opening its pages.')
    }
    throw new PageUnavailableError(`Could not open that page (${response.status}).`)
  }

  return parseRecipePage(url, await response.text())
}

export function parseRecipePage(url: string | null, html: string): PageContent {
  const $ = cheerio.load(html)

  const jsonLd = readJsonLd(
    $('script[type="application/ld+json"]')
      .map((_, el) => $(el).text())
      .get(),
  )

  const ogImage =
    $('meta[property="og:image"]').attr('content') ?? $('meta[name="twitter:image"]').attr('content') ?? null

  const title = $('meta[property="og:title"]').attr('content') ?? $('title').first().text() ?? null

  const pieces: string[] = []
  collectText($('body').get(), pieces)

  return {
    url,
    title: title?.trim() || null,
    imageUrl: ogImage,
    text: focusOnRecipe(tidyLines(pieces.join(''))),
    jsonLd,
  }
}

// The parts of cheerio's nodes that collectText reads.
type PageNode = { type: string; data?: string; name?: string; children?: PageNode[] }

/** The page's visible text, one line per block, the way a browser lays it out. */
function collectText(nodes: PageNode[], out: string[]) {
  for (const node of nodes) {
    if (node.type === 'text') {
      // Line breaks inside the HTML source are just spaces on the page.
      out.push((node.data ?? '').replace(/\s+/g, ' '))
    } else if (node.name && node.children && !SKIPPED_TAGS.has(node.name)) {
      const startsLine = LINE_TAGS.has(node.name)
      if (startsLine) out.push('\n')
      collectText(node.children, out)
      if (startsLine) out.push('\n')
    }
  }
}
