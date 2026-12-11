// Turns a pasted link into a saved recipe.
//
// The website calls this with the signed-in person's token. We fetch the
// page, ask OpenAI to structure it, and save it as that person (so the
// database's row-level security still applies).
//
// Secrets (Supabase dashboard → Edge Functions → Secrets, or `supabase secrets set`):
//   OPENAI_API_KEY   from platform.openai.com → API keys
//
// SUPABASE_URL and SUPABASE_ANON_KEY are provided by Supabase.

import { createClient } from 'npm:@supabase/supabase-js@2'
import { z } from 'npm:zod@4'
import { extractRecipe } from './extract.ts'
import { fetchRecipePage } from './scrape.ts'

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

const bodySchema = z.object({ url: z.url({ protocol: /^https?$/ }) })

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
  if (!parsed.success) return json({ error: 'A valid recipe URL is required' }, 400)
  const { url } = parsed.data

  let recipe
  try {
    const page = await fetchRecipePage(url)
    recipe = await extractRecipe(page)
  } catch (err) {
    console.error('Import failed', url, err)
    return json({ error: err instanceof Error ? err.message : 'Could not import that recipe' }, 422)
  }

  const { data: id, error } = await supabase.rpc('save_recipe', { payload: { ...recipe, sourceUrl: url } })
  if (error) {
    console.error('Could not save the recipe', error)
    return json({ error: 'Could not save that recipe. Please try again.' }, 500)
  }

  return json({ id }, 201)
})
