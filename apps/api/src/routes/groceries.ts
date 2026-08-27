import { Router } from "express";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { groceryItems, ingredients } from "@pinch/db";
import { db } from "../db.js";
import { requireAuth } from "../middleware.js";
import { getRecipeById } from "../lib/recipe-mapper.js";

export const groceriesRouter = Router();

groceriesRouter.use(requireAuth);

groceriesRouter.get("/", async (req, res) => {
  const items = await db
    .select()
    .from(groceryItems)
    .where(eq(groceryItems.userId, req.user!.id));
  res.json(items);
});

groceriesRouter.post("/from-recipe", async (req, res) => {
  const parsed = z.object({ recipeId: z.string() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "recipeId is required" });
    return;
  }

  const recipe = await getRecipeById(req.user!.id, parsed.data.recipeId);
  if (!recipe) {
    res.status(404).json({ error: "Recipe not found" });
    return;
  }

  if (recipe.ingredients.length) {
    await db.insert(groceryItems).values(
      recipe.ingredients.map((item) => ({
        id: crypto.randomUUID(),
        userId: req.user!.id,
        recipeId: recipe.id,
        name: item.name,
        amount: formatAmount(item),
      })),
    );
  }

  const items = await db
    .select()
    .from(groceryItems)
    .where(eq(groceryItems.userId, req.user!.id));
  res.status(201).json(items);
});

groceriesRouter.patch("/:id", async (req, res) => {
  const parsed = z.object({ checked: z.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "checked is required" });
    return;
  }

  await db
    .update(groceryItems)
    .set({ checked: parsed.data.checked })
    .where(
      and(
        eq(groceryItems.id, req.params.id),
        eq(groceryItems.userId, req.user!.id),
      ),
    );

  res.json({ ok: true });
});

groceriesRouter.delete("/", async (req, res) => {
  await db.delete(groceryItems).where(eq(groceryItems.userId, req.user!.id));
  res.status(204).end();
});

function formatAmount(item: typeof ingredients.$inferSelect) {
  const parts = [
    item.amount != null ? prettyNumber(item.amount) : null,
    item.unit,
  ].filter(Boolean);
  return parts.join(" ") || null;
}

function prettyNumber(value: number) {
  if (Number.isInteger(value)) return String(value);
  return String(Math.round(value * 100) / 100);
}
