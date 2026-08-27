import * as cheerio from "cheerio";

const MAX_TEXT_CHARS = 14_000;

export type PageContent = {
  url: string;
  title: string | null;
  imageUrl: string | null;
  text: string;
  jsonLd: unknown[];
};

export async function fetchRecipePage(url: string): Promise<PageContent> {
  const response = await fetch(url, {
    redirect: "follow",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml",
    },
  });

  if (!response.ok) {
    throw new Error(`Could not fetch that page (${response.status})`);
  }

  const html = await response.text();
  const $ = cheerio.load(html);

  $("script, style, noscript, nav, footer, iframe, svg").remove();

  const jsonLd: unknown[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).text();
    try {
      const parsed = JSON.parse(raw) as unknown;
      jsonLd.push(parsed);
    } catch {
      // ignore broken JSON-LD
    }
  });

  const ogImage =
    $('meta[property="og:image"]').attr("content") ??
    $('meta[name="twitter:image"]').attr("content") ??
    null;

  const title =
    $('meta[property="og:title"]').attr("content") ?? $("title").text() ?? null;

  const text = $("body")
    .text()
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_TEXT_CHARS);

  return {
    url,
    title: title?.trim() || null,
    imageUrl: ogImage,
    text,
    jsonLd,
  };
}
