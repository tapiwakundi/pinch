import { Router } from "express";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { mealPlanItems } from "@pinch/db";
import { db } from "../db.js";
import { requireAuth } from "../middleware.js";
import { getRecipeById } from "../lib/recipe-mapper.js";

export const mealPlanRouter = Router();

mealPlanRouter.use(requireAuth);

mealPlanRouter.get("/", async (req, res) => {
  const items = await db.query.mealPlanItems.findMany({
    where: eq(mealPlanItems.userId, req.user!.id),
  });

  const hydrated = await Promise.all(
    items.map(async (item) => ({
      ...item,
      recipe: await getRecipeById(req.user!.id, item.recipeId),
    })),
  );

  res.json(hydrated);
});

mealPlanRouter.post("/", async (req, res) => {
  const parsed = z
    .object({
      recipeId: z.string(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      meal: z.string().default("dinner"),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: "recipeId and date (YYYY-MM-DD) are required" });
    return;
  }

  const recipe = await getRecipeById(req.user!.id, parsed.data.recipeId);
  if (!recipe) {
    res.status(404).json({ error: "Recipe not found" });
    return;
  }

  const id = crypto.randomUUID();
  await db.insert(mealPlanItems).values({
    id,
    userId: req.user!.id,
    recipeId: parsed.data.recipeId,
    date: parsed.data.date,
    meal: parsed.data.meal,
  });

  res.status(201).json({ id, ...parsed.data, recipe });
});

mealPlanRouter.delete("/:id", async (req, res) => {
  await db
    .delete(mealPlanItems)
    .where(
      and(
        eq(mealPlanItems.userId, req.user!.id),
        eq(mealPlanItems.id, req.params.id),
      ),
    );
  res.status(204).end();
});
