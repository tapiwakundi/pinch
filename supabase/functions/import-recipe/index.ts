// Turns a recipe link, or a recipe page someone pasted, into a saved recipe.
//
// The website calls this with the signed-in person's token. We fetch the
// page, ask OpenAI to structure it, and save it as that person (so the
// database's row-level security still applies).
//
// Many recipe sites refuse page requests from cloud servers like this one
// (HTTP 403). The website then asks the person to copy the page themselves,
// boils it down in their browser, and sends the result here as `page`.
//
// Secrets (Supabase dashboard → Edge Functions → Secrets, or `supabase secrets set`):
//   OPENAI_API_KEY   from platform.openai.com → API keys
//
// SUPABASE_URL and SUPABASE_ANON_KEY are provided by Supabase.

import { createClient } from 'npm:@supabase/supabase-js@2'
import { z } from 'npm:zod@4'
import { extractRecipe } from './extract.ts'
import { MAX_JSON_LD_CHARS, MAX_TEXT_CHARS, MIN_PASTED_CHARS } from './page-text.ts'
import { fetchRecipePage, type PageContent, PageUnavailableError } from './scrape.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

const httpUrl = z.url({ protocol: /^https?$/ })

// A page as apps/web/src/lib/pasted-page.ts sends it: already boiled down to the recipe part.
const pastedPageSchema = z.object({
  title: z.string().max(500).nullish(),
  imageUrl: httpUrl.max(2000).nullish().catch(null),
  text: z.string().max(MAX_TEXT_CHARS),
  jsonLd: z
    .array(z.unknown())
    .refine((blocks) => JSON.stringify(blocks).length <= MAX_JSON_LD_CHARS * 2)
    .default([]),
})

// A link, a pasted page, or both (the link is then only kept as the recipe's source).
const bodySchema = z
  .object({ url: httpUrl.optional(), page: pastedPageSchema.optional() })
  .refine((body) => body.url || body.page)

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405)

  // Act as the caller: their token goes with every database request below.
  const authorization = req.headers.get('Authorization') ?? ''
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY')!,
    {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  )
  const { data: auth } = await supabase.auth.getUser(authorization.replace(/^Bearer\s+/i, ''))
  if (!auth?.user) return json({ error: 'Sign in to continue' }, 401)

  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return json({ error: 'A recipe link or a pasted recipe page is required' }, 400)
  const { url, page: pasted } = parsed.data

  if (pasted && pasted.text.trim().length < MIN_PASTED_CHARS) {
    return json({ error: 'That doesn’t look like a whole recipe page. Copy the entire page and paste it again.' }, 422)
  }

  let recipe
  try {
    const page: PageContent = pasted
      ? {
          url: url ?? null,
          title: pasted.title ?? null,
          imageUrl: pasted.imageUrl ?? null,
          text: pasted.text,
          jsonLd: pasted.jsonLd,
        }
      : await fetchRecipePage(url!)
    recipe = await extractRecipe(page)
  } catch (err) {
    console.error('Import failed', url ?? '(pasted page)', err)
    return json(
      {
        error: err instanceof Error ? err.message : 'Could not import that recipe',
        // Tells the website to offer its paste box.
        code: err instanceof PageUnavailableError ? 'page_unavailable' : undefined,
      },
      422,
    )
  }

  const { data: id, error } = await supabase.rpc('save_recipe', { payload: { ...recipe, sourceUrl: url ?? null } })
  if (error) {
    console.error('Could not save the recipe', error)
    return json({ error: 'Could not save that recipe. Please try again.' }, 500)
  }

  return json({ id }, 201)
})
