import { and, asc, eq } from "drizzle-orm";
import {
  cookbooks,
  ingredients,
  instructions,
  recipeCookbooks,
  recipes,
} from "@pinch/db";
import { db } from "../db.js";
import type { ExtractedRecipe } from "./extract-recipe.js";

const COOKBOOK_COLORS = [
  "#7CB87C",
  "#E8A87C",
  "#6BA3C7",
  "#C77B9B",
  "#C4A35A",
  "#8B7EC8",
];

export async function saveExtractedRecipe(
  userId: string,
  sourceUrl: string,
  extracted: ExtractedRecipe,
) {
  const recipeId = crypto.randomUUID();

  await db.insert(recipes).values({
    id: recipeId,
    userId,
    title: extracted.title,
    description: extracted.description ?? null,
    imageUrl: extracted.imageUrl ?? null,
    sourceUrl,
    prepTimeMinutes: extracted.prepTimeMinutes ?? null,
    cookTimeMinutes: extracted.cookTimeMinutes ?? null,
    servings: extracted.servings,
  });

  if (extracted.ingredients.length) {
    await db.insert(ingredients).values(
      extracted.ingredients.map((item, index) => ({
        id: crypto.randomUUID(),
        recipeId,
        amount: item.amount,
        unit: item.unit,
        grams: item.grams ?? null,
        name: item.name,
        note: item.note ?? null,
        section: item.section ?? null,
        position: index,
      })),
    );
  }

  if (extracted.instructions.length) {
    await db.insert(instructions).values(
      extracted.instructions.map((item, index) => ({
        id: crypto.randomUUID(),
        recipeId,
        step: index + 1,
        text: item.text,
        section: item.section ?? null,
      })),
    );
  }

  await assignCookbooks(userId, recipeId, extracted.cookbooks);

  return recipeId;
}

export async function assignCookbooks(
  userId: string,
  recipeId: string,
  names: string[],
) {
  const cleaned = names.map((name) => name.trim()).filter(Boolean);
  if (!cleaned.length) return;

  const existing = await db
    .select()
    .from(cookbooks)
    .where(eq(cookbooks.userId, userId));

  for (const name of cleaned) {
    const match = existing.find(
      (book) => book.name.toLowerCase() === name.toLowerCase(),
    );
    const cookbookId = match?.id ?? crypto.randomUUID();

    if (!match) {
      await db.insert(cookbooks).values({
        id: cookbookId,
        userId,
        name,
        color: COOKBOOK_COLORS[existing.length % COOKBOOK_COLORS.length],
      });
      existing.push({
        id: cookbookId,
        userId,
        name,
        color: COOKBOOK_COLORS[existing.length % COOKBOOK_COLORS.length],
        createdAt: new Date(),
      });
    }

    await db
      .insert(recipeCookbooks)
      .values({ recipeId, cookbookId })
      .onConflictDoNothing();
  }
}

export async function getRecipeById(userId: string, recipeId: string) {
  const recipe = await db.query.recipes.findFirst({
    where: and(eq(recipes.id, recipeId), eq(recipes.userId, userId)),
    with: {
      ingredients: { orderBy: [asc(ingredients.position)] },
      instructions: { orderBy: [asc(instructions.step)] },
      cookbookLinks: { with: { cookbook: true } },
    },
  });

  if (!recipe) return null;

  return {
    ...recipe,
    cookbooks: recipe.cookbookLinks.map((link) => link.cookbook),
  };
}

export async function listRecipes(userId: string) {
  return db.query.recipes.findMany({
    where: eq(recipes.userId, userId),
    orderBy: (table, { desc }) => [desc(table.createdAt)],
    with: {
      cookbookLinks: { with: { cookbook: true } },
    },
  });
}

export type RecipeIngredientInput = {
  id?: string;
  amount: number | null;
  unit: string | null;
  grams?: number | null;
  name: string;
  note: string | null;
  section: string | null;
};

export type RecipeInstructionInput = {
  id?: string;
  text: string;
  section: string | null;
};

export async function replaceRecipeItems(
  recipeId: string,
  nextIngredients?: RecipeIngredientInput[],
  nextInstructions?: RecipeInstructionInput[],
) {
  if (nextIngredients) {
    await db.delete(ingredients).where(eq(ingredients.recipeId, recipeId));
    if (nextIngredients.length) {
      await db.insert(ingredients).values(
        nextIngredients.map((item, index) => ({
          id: item.id ?? crypto.randomUUID(),
          recipeId,
          amount: item.amount,
          unit: item.unit,
          grams: item.grams ?? null,
          name: item.name,
          note: item.note,
          section: item.section,
          position: index,
        })),
      );
    }
  }

  if (nextInstructions) {
    await db.delete(instructions).where(eq(instructions.recipeId, recipeId));
    if (nextInstructions.length) {
      await db.insert(instructions).values(
        nextInstructions.map((item, index) => ({
          id: item.id ?? crypto.randomUUID(),
          recipeId,
          step: index + 1,
          text: item.text,
          section: item.section,
        })),
      );
    }
  }
}

