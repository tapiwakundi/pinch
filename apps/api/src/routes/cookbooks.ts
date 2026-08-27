import { Router } from "express";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { cookbooks, recipeCookbooks, recipes } from "@pinch/db";
import { db } from "../db.js";
import { requireAuth } from "../middleware.js";

export const cookbooksRouter = Router();

cookbooksRouter.use(requireAuth);

cookbooksRouter.get("/", async (req, res) => {
  const books = await db.query.cookbooks.findMany({
    where: eq(cookbooks.userId, req.user!.id),
    with: {
      recipeLinks: {
        with: {
          recipe: true,
        },
      },
    },
  });

  res.json(
    books.map((book) => ({
      ...book,
      recipes: book.recipeLinks.map((link) => link.recipe),
    })),
  );
});

cookbooksRouter.post("/", async (req, res) => {
  const parsed = z
    .object({
      name: z.string().min(1),
      color: z.string().optional(),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: "Cookbook name is required" });
    return;
  }

  const id = crypto.randomUUID();
  await db.insert(cookbooks).values({
    id,
    userId: req.user!.id,
    name: parsed.data.name,
    color: parsed.data.color ?? "#7CB87C",
  });

  const [book] = await db.select().from(cookbooks).where(eq(cookbooks.id, id));
  res.status(201).json(book);
});

cookbooksRouter.delete("/:id", async (req, res) => {
  await db
    .delete(cookbooks)
    .where(
      and(eq(cookbooks.id, req.params.id), eq(cookbooks.userId, req.user!.id)),
    );
  res.status(204).end();
});

cookbooksRouter.get("/:id/recipes", async (req, res) => {
  const book = await db.query.cookbooks.findFirst({
    where: and(
      eq(cookbooks.id, req.params.id),
      eq(cookbooks.userId, req.user!.id),
    ),
  });

  if (!book) {
    res.status(404).json({ error: "Cookbook not found" });
    return;
  }

  const links = await db
    .select()
    .from(recipeCookbooks)
    .innerJoin(recipes, eq(recipeCookbooks.recipeId, recipes.id))
    .where(eq(recipeCookbooks.cookbookId, book.id));

  res.json({
    ...book,
    recipes: links.map((row) => row.recipes),
  });
});
