import { Router } from "express";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { recipes } from "@pinch/db";
import { db } from "../db.js";
import { requireAuth } from "../middleware.js";
import { extractRecipeFromPage } from "../lib/extract-recipe.js";
import {
  assignCookbooks,
  countUserRecipes,
  getRecipeById,
  listRecipes,
  saveExtractedRecipe,
} from "../lib/recipe-mapper.js";
import { SAMPLE_RECIPE } from "../lib/sample-recipe.js";
import { fetchRecipePage } from "../lib/scrape.js";

export const recipesRouter = Router();

const importLimit = Number(process.env.FREE_IMPORT_LIMIT ?? 5);

recipesRouter.use(requireAuth);

recipesRouter.get("/", async (req, res) => {
  const items = await listRecipes(req.user!.id);
  const used = items.length;
  res.json({
    recipes: items.map((recipe) => ({
      ...recipe,
      cookbooks: recipe.cookbookLinks.map((link) => link.cookbook),
    })),
    usage: { used, remaining: Math.max(importLimit - used, 0), limit: importLimit },
  });
});

recipesRouter.get("/:id", async (req, res) => {
  const recipe = await getRecipeById(req.user!.id, req.params.id);
  if (!recipe) {
    res.status(404).json({ error: "Recipe not found" });
    return;
  }
  res.json(recipe);
});

recipesRouter.post("/import", async (req, res) => {
  const parsed = z.object({ url: z.string().url() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "A valid recipe URL is required" });
    return;
  }

  const used = await countUserRecipes(req.user!.id);
  if (used >= importLimit) {
    res.status(403).json({
      error: `Free plan includes ${importLimit} recipes. Delete one to import another.`,
    });
    return;
  }

  try {
    const page = await fetchRecipePage(parsed.data.url);
    const extracted = await extractRecipeFromPage(page);
    const id = await saveExtractedRecipe(
      req.user!.id,
      parsed.data.url,
      extracted,
    );
    const recipe = await getRecipeById(req.user!.id, id);
    res.status(201).json(recipe);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not import that recipe";
    res.status(422).json({ error: message });
  }
});

recipesRouter.post("/sample", async (req, res) => {
  const used = await countUserRecipes(req.user!.id);
  if (used >= importLimit) {
    res.status(403).json({
      error: `Free plan includes ${importLimit} recipes. Delete one to add another.`,
    });
    return;
  }

  const id = await saveExtractedRecipe(
    req.user!.id,
    "https://pinch.local/sample/red-velvet-cake",
    SAMPLE_RECIPE,
  );
  const recipe = await getRecipeById(req.user!.id, id);
  res.status(201).json(recipe);
});

const updateSchema = z.object({
  title: z.string().min(1).optional(),
  notes: z.string().nullable().optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  cooked: z.boolean().optional(),
  servings: z.number().int().positive().optional(),
  cookbookNames: z.array(z.string()).optional(),
});

recipesRouter.patch("/:id", async (req, res) => {
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid recipe update" });
    return;
  }

  const existing = await getRecipeById(req.user!.id, req.params.id);
  if (!existing) {
    res.status(404).json({ error: "Recipe not found" });
    return;
  }

  const { cookbookNames, ...fields } = parsed.data;
  if (Object.keys(fields).length) {
    await db
      .update(recipes)
      .set({ ...fields, updatedAt: new Date() })
      .where(and(eq(recipes.id, req.params.id), eq(recipes.userId, req.user!.id)));
  }

  if (cookbookNames) {
    const { recipeCookbooks } = await import("@pinch/db");
    await db
      .delete(recipeCookbooks)
      .where(eq(recipeCookbooks.recipeId, req.params.id));
    await assignCookbooks(req.user!.id, req.params.id, cookbookNames);
  }

  const recipe = await getRecipeById(req.user!.id, req.params.id);
  res.json(recipe);
});

recipesRouter.delete("/:id", async (req, res) => {
  await db
    .delete(recipes)
    .where(and(eq(recipes.id, req.params.id), eq(recipes.userId, req.user!.id)));
  res.status(204).end();
});
