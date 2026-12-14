import { z } from 'npm:zod@4'
import type { PageContent } from './scrape.ts'

const ingredientSchema = z.object({
  amount: z.number().nullable(),
  unit: z.string().nullable(),
  grams: z.number().nullable().optional(),
  name: z.string(),
  note: z.string().nullable().optional(),
})

const sectionSchema = z.object({
  name: z.string().nullable(),
  ingredients: z.array(ingredientSchema).optional().default([]),
  instructions: z.array(z.string().min(1)).optional().default([]),
})

const extractedRecipeSchema = z.object({
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
  prepTimeMinutes: z.number().int().nonnegative().nullable().optional(),
  cookTimeMinutes: z.number().int().nonnegative().nullable().optional(),
  servings: z.number().int().positive().default(4),
  cookbooks: z.array(z.string()).default([]),
  sections: z.array(sectionSchema).min(1),
})

export type ExtractedIngredient = z.infer<typeof ingredientSchema> & {
  section: string | null
}

export type ExtractedInstruction = {
  text: string
  section: string | null
}

/** The shape public.save_recipe() takes (plus sourceUrl). */
export type ExtractedRecipe = {
  title: string
  description?: string | null
  imageUrl?: string | null
  prepTimeMinutes?: number | null
  cookTimeMinutes?: number | null
  servings: number
  cookbooks: string[]
  ingredients: ExtractedIngredient[]
  instructions: ExtractedInstruction[]
}

const SYSTEM_PROMPT = `You extract structured recipes from web page content.
Return a single JSON object with this exact shape:
{
  "title": string,
  "description": string | null,
  "imageUrl": string | null,
  "prepTimeMinutes": number | null,
  "cookTimeMinutes": number | null,
  "servings": number,
  "cookbooks": string[],
  "sections": [
    {
      "name": string | null,
      "ingredients": [{ "amount": number | null, "unit": string | null, "grams": number | null, "name": string, "note": string | null }],
      "instructions": string[]
    }
  ]
}

Rules:
- Split the recipe into sections whenever the source has a separate component that is made on its own: frosting, icing, glaze, sauce, filling, topping, dressing, marinade, rub, brine, ganache, streusel, etc.
- The first section is the main recipe. Use name null for that section, or a short name like "Cake" / "Pasta" if the source labels it.
- Later sections MUST have a clear title copied from the source when possible, e.g. "Cream Cheese Frosting", "Tomato Sauce".
- Put each section's own ingredients and steps in that section. Do not mix frosting ingredients into the cake list.
- If there are no sub-recipes, return one section with name null.
- cookbooks should be 1-3 short category names like "Dessert", "Dinner", "Baking"
- Copy amount and unit exactly as the source wrote them. Do not change the original unit.
- amount should be a number (use decimals for fractions: 0.5 for 1/2, 0.25 for 1/4)
- unit is the original unit (cups, tbsp, tsp, oz, etc.) or null
- grams is an optional weight equivalent. Only fill it for cups or ounces (including fl oz). Use the ingredient's density, never treat every cup as 240 g of water.
  Method for volume (cups / fl oz): convert to ml first (1 US cup = 240 ml, 1 fl oz = 30 ml), then grams = ml × density g/ml.
  Examples: canola/vegetable oil ~0.92 g/ml so 1 cup ≈ 221 g; all-purpose flour ~0.53 g/ml so 1 cup ≈ 125 g; granulated sugar ~0.85 g/ml so 1 cup ≈ 200 g; butter ~0.96 g/ml so 1 cup ≈ 227 g; water/milk ~1.0 so 1 cup ≈ 240 g.
  For weight ounces (oz by mass): grams = oz × 28.35. That is not a density conversion.
  If you do not know a reasonable density, set grams to null. Never guess water density for oils, flours, or sugars.
- instructions are individual cooking steps, no numbering prefix
- In every instruction, wrap each ingredient mention in this markup:
  [[exact ingredient name|text as it appears in the step]]
  The left side MUST be the exact "name" from THAT SAME section's ingredients list.
  Never point a cake/main step at a frosting/sauce ingredient, even if both are named butter.
  The right side is the words shown in the sentence.
  Example: "Beat the [[full-fat brick cream cheese|cream cheese]] and [[unsalted butter|butter]] until smooth."
  If the step already uses the full ingredient name, you can write [[cake flour]].
  Mark every mention, including short words like butter, sugar, salt, eggs, and cream cheese.
  Do not mark cookware, verbs, or generic words like "frosting" unless it is an ingredient.
- prefer the page's own recipe image URL if present
- if the page is not a recipe, still extract the closest food recipe you can find`

export async function extractRecipe(page: PageContent): Promise<ExtractedRecipe> {
  const apiKey = Deno.env.get('OPENAI_API_KEY')
  if (!apiKey) {
    console.error('OPENAI_API_KEY is not set')
    throw new Error('Recipe import isn’t set up yet.')
  }

  const res = await fetch(`${Deno.env.get('OPENAI_BASE_URL') ?? 'https://api.openai.com/v1'}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gpt-6-luna',
      // No reasoning: extraction doesn't need it, it keeps imports fast and cheap,
      // and OpenAI only accepts `temperature` on this model when reasoning is off.
      reasoning_effort: 'none',
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: JSON.stringify({
            url: page.url,
            title: page.title,
            imageUrl: page.imageUrl,
            jsonLd: page.jsonLd,
            text: page.text,
          }),
        },
      ],
    }),
    signal: AbortSignal.timeout(90_000),
  })

  if (!res.ok) {
    console.error('OpenAI rejected the request', res.status, await res.text().catch(() => ''))
    throw new Error('Could not read that recipe. Please try again in a minute.')
  }

  const completion = (await res.json()) as { choices?: { message?: { content?: string | null } }[] }
  const raw = completion.choices?.[0]?.message?.content
  if (!raw) {
    throw new Error('OpenAI returned an empty recipe')
  }

  let parsed: z.infer<typeof extractedRecipeSchema>
  try {
    parsed = extractedRecipeSchema.parse(JSON.parse(raw))
  } catch (err) {
    console.error('OpenAI returned a recipe in the wrong shape', err)
    throw new Error('Could not make sense of that page. Is it a recipe?')
  }

  const normalized = flattenSections(parsed)
  if (!normalized.imageUrl && page.imageUrl) {
    normalized.imageUrl = page.imageUrl
  }
  return normalized
}

function flattenSections(parsed: z.infer<typeof extractedRecipeSchema>): ExtractedRecipe {
  const ingredients: ExtractedIngredient[] = []
  const instructions: ExtractedInstruction[] = []

  for (const section of parsed.sections) {
    const name = section.name?.trim() || null
    for (const item of section.ingredients) {
      ingredients.push({ ...item, section: name })
    }
    for (const text of section.instructions) {
      instructions.push({ text, section: name })
    }
  }

  if (!ingredients.length || !instructions.length) {
    throw new Error('Recipe was missing ingredients or instructions')
  }

  return {
    title: parsed.title,
    description: parsed.description,
    imageUrl: parsed.imageUrl,
    prepTimeMinutes: parsed.prepTimeMinutes,
    cookTimeMinutes: parsed.cookTimeMinutes,
    servings: parsed.servings,
    cookbooks: parsed.cookbooks,
    ingredients,
    instructions,
  }
}
