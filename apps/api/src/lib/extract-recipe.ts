import OpenAI from "openai";
import { z } from "zod";
import type { PageContent } from "./scrape.js";

const extractedRecipeSchema = z.object({
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
  prepTimeMinutes: z.number().int().nonnegative().nullable().optional(),
  cookTimeMinutes: z.number().int().nonnegative().nullable().optional(),
  servings: z.number().int().positive().default(4),
  cookbooks: z.array(z.string()).default([]),
  ingredients: z
    .array(
      z.object({
        amount: z.number().nullable(),
        unit: z.string().nullable(),
        grams: z.number().nullable().optional(),
        name: z.string(),
        note: z.string().nullable().optional(),
      }),
    )
    .min(1),
  instructions: z.array(z.string().min(1)).min(1),
});

export type ExtractedRecipe = z.infer<typeof extractedRecipeSchema>;

export async function extractRecipeFromPage(
  page: PageContent,
): Promise<ExtractedRecipe> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set");
  }

  const client = new OpenAI({ apiKey });

  const completion = await client.chat.completions.create({
    model: "gpt-4o-mini",
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You extract structured recipes from web page content.
Return a single JSON object with this exact shape:
{
  "title": string,
  "description": string | null,
  "imageUrl": string | null,
  "prepTimeMinutes": number | null,
  "cookTimeMinutes": number | null,
  "servings": number,
  "cookbooks": string[],
  "ingredients": [{ "amount": number | null, "unit": string | null, "grams": number | null, "name": string, "note": string | null }],
  "instructions": string[]
}

Rules:
- cookbooks should be 1-3 short category names like "Dessert", "Dinner", "Baking"
- amount should be a number (use decimals for fractions: 0.5 for 1/2, 0.25 for 1/4)
- unit is the original unit (cups, tbsp, tsp, oz, etc.) or null
- grams is a best-effort metric conversion when useful, otherwise null
- instructions are individual cooking steps, no numbering prefix
- prefer the page's own recipe image URL if present
- if the page is not a recipe, still extract the closest food recipe you can find`,
      },
      {
        role: "user",
        content: JSON.stringify({
          url: page.url,
          title: page.title,
          imageUrl: page.imageUrl,
          jsonLd: page.jsonLd,
          text: page.text,
        }),
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) {
    throw new Error("OpenAI returned an empty recipe");
  }

  const parsed = extractedRecipeSchema.parse(JSON.parse(raw));
  if (!parsed.imageUrl && page.imageUrl) {
    parsed.imageUrl = page.imageUrl;
  }
  return parsed;
}
