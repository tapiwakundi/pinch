// Every read and write the app makes. They go straight to Supabase; the
// database's row-level security keeps each person to their own recipes.
import {
  FunctionsFetchError,
  FunctionsHttpError,
} from "@supabase/supabase-js";
import type { PastedPage } from "./pasted-page";
import { SAMPLE_RECIPE } from "./sample-recipe";
import { supabase } from "./supabase";
import type {
  Cookbook,
  GroceryItem,
  Ingredient,
  MealPlanItem,
  NewRecipe,
  Recipe,
  RecipeSummary,
  RecipeUpdate,
} from "./types";

// Columns are snake_case in the database and camelCase in the app.
const RECIPE_FIELDS = `
  id, title, description,
  imageUrl:image_url, sourceUrl:source_url,
  prepTimeMinutes:prep_time_minutes, cookTimeMinutes:cook_time_minutes,
  servings, rating, cooked, notes, createdAt:created_at,
  cookbooks(id, name, color)`;

const FULL_RECIPE_FIELDS = `${RECIPE_FIELDS},
  ingredients(id, amount, unit, grams, name, note, section, position),
  instructions(id, step, text, section)`;

const GROCERY_FIELDS = "id, name, amount, checked, recipeId:recipe_id";

const MEAL_PLAN_FIELDS = `id, date, meal, recipeId:recipe_id, recipe:recipes(${FULL_RECIPE_FIELDS})`;

const NOT_FOUND = "Recipe not found";

type DbError = { message?: string; code?: string };

function toError(error: DbError): Error {
  if (error.message?.includes("Failed to fetch")) {
    return new Error("Can’t reach the server. Check your connection.");
  }
  return new Error(error.message || "Something went wrong");
}

/** Ingredients and steps come back in no particular order. */
function inOrder(recipe: Recipe): Recipe {
  return {
    ...recipe,
    ingredients: [...recipe.ingredients].sort((a, b) => a.position - b.position),
    instructions: [...recipe.instructions].sort((a, b) => a.step - b.step),
  };
}

async function getRecipe(id: string): Promise<Recipe> {
  const { data, error } = await supabase
    .from("recipes")
    .select(FULL_RECIPE_FIELDS)
    .eq("id", id)
    .maybeSingle();
  // 22P02: the id in the address isn't an id at all, so there's no such recipe.
  if (error && error.code !== "22P02") throw toError(error);
  if (!data) throw new Error(NOT_FOUND);
  return inOrder(data as unknown as Recipe);
}

async function saveRecipe(recipe: NewRecipe): Promise<Recipe> {
  const { data, error } = await supabase.rpc("save_recipe", { payload: recipe });
  if (error) throw toError(error);
  return getRecipe(data as string);
}

async function listGroceries(): Promise<GroceryItem[]> {
  const { data, error } = await supabase
    .from("grocery_items")
    .select(GROCERY_FIELDS)
    .order("position");
  if (error) throw toError(error);
  return data as unknown as GroceryItem[];
}

/** What went wrong inside an edge function, in its own words where it said. */
async function functionError(
  error: unknown,
  fallback: string,
): Promise<{ message: string; code?: string }> {
  if (error instanceof FunctionsHttpError) {
    const body = (await (error.context as Response).json().catch(() => null)) as {
      error?: string;
      code?: string;
    } | null;
    if (body?.error) return { message: body.error, code: body.code };
  }
  if (error instanceof FunctionsFetchError) {
    return { message: "Can’t reach the server. Check your connection." };
  }
  return { message: fallback };
}

/**
 * The recipe's site wouldn't let the importer open the link. Pasting the page
 * still works, so the import screen offers that.
 */
export class PageBlockedError extends Error {}

function formatAmount(item: Pick<Ingredient, "amount" | "unit">) {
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

export const api = {
  listRecipes: async (): Promise<{ recipes: RecipeSummary[] }> => {
    const { data, error } = await supabase
      .from("recipes")
      .select(RECIPE_FIELDS)
      .order("created_at", { ascending: false });
    if (error) throw toError(error);
    return { recipes: data as unknown as RecipeSummary[] };
  },

  getRecipe,

  /**
   * Turns a recipe link, or a page the person pasted, into a saved recipe (the
   * import-recipe edge function reads it, asks OpenAI to structure it, and
   * saves it). With both, the link is only kept as the recipe's source.
   * Throws PageBlockedError when the site won't let the function open the link.
   */
  importRecipe: async (source: {
    url?: string;
    page?: PastedPage;
  }): Promise<Recipe> => {
    const { data, error } = await supabase.functions.invoke<{ id: string }>(
      "import-recipe",
      { body: source },
    );
    if (error || !data) {
      const failure = await functionError(error, "Could not import that recipe");
      if (failure.code === "page_unavailable") {
        throw new PageBlockedError(failure.message);
      }
      throw new Error(failure.message);
    }
    return getRecipe(data.id);
  },

  addSample: () =>
    saveRecipe({
      ...SAMPLE_RECIPE,
      sourceUrl: "https://pinch.local/sample/red-velvet-cake",
    }),

  updateRecipe: async (id: string, body: RecipeUpdate): Promise<Recipe> => {
    const { error } = await supabase.rpc("update_recipe", {
      rid: id,
      patch: body,
    });
    if (error) throw toError(error);
    return getRecipe(id);
  },

  deleteRecipe: async (id: string): Promise<void> => {
    const { error } = await supabase.from("recipes").delete().eq("id", id);
    if (error) throw toError(error);
  },

  listCookbooks: async (): Promise<Cookbook[]> => {
    const { data, error } = await supabase
      .from("cookbooks")
      .select("id, name, color, recipes(id, title, imageUrl:image_url)")
      .order("created_at")
      .order("name");
    if (error) throw toError(error);
    return data as unknown as Cookbook[];
  },

  createCookbook: async (name: string): Promise<Cookbook> => {
    const { data, error } = await supabase
      .from("cookbooks")
      .insert({ name })
      .select("id, name, color")
      .single();
    if (error) throw toError(error);
    return data as Cookbook;
  },

  listGroceries,

  addRecipeToGroceries: async (recipeId: string): Promise<GroceryItem[]> => {
    const recipe = await getRecipe(recipeId);
    if (recipe.ingredients.length) {
      const { error } = await supabase.from("grocery_items").insert(
        recipe.ingredients.map((item) => ({
          recipe_id: recipe.id,
          name: item.name,
          amount: formatAmount(item),
        })),
      );
      if (error) throw toError(error);
    }
    return listGroceries();
  },

  toggleGrocery: async (id: string, checked: boolean): Promise<{ ok: true }> => {
    const { error } = await supabase
      .from("grocery_items")
      .update({ checked })
      .eq("id", id);
    if (error) throw toError(error);
    return { ok: true };
  },

  clearGroceries: async (): Promise<void> => {
    // The filter matches every row: Supabase refuses a delete with no filter at all.
    const { error } = await supabase
      .from("grocery_items")
      .delete()
      .not("id", "is", null);
    if (error) throw toError(error);
  },

  listMealPlan: async (): Promise<MealPlanItem[]> => {
    const { data, error } = await supabase
      .from("meal_plan_items")
      .select(MEAL_PLAN_FIELDS)
      .order("date");
    if (error) throw toError(error);
    return (data as unknown as MealPlanItem[]).map((item) => ({
      ...item,
      recipe: item.recipe ? inOrder(item.recipe) : null,
    }));
  },

  addToMealPlan: async (recipeId: string, date: string): Promise<MealPlanItem> => {
    const { data, error } = await supabase
      .from("meal_plan_items")
      .insert({ recipe_id: recipeId, date })
      .select(MEAL_PLAN_FIELDS)
      .single();
    // 42501: row-level security turned it down, i.e. that recipe isn't yours.
    if (error) throw error.code === "42501" ? new Error(NOT_FOUND) : toError(error);
    const item = data as unknown as MealPlanItem;
    return { ...item, recipe: item.recipe ? inOrder(item.recipe) : null };
  },

  removeMealPlan: async (id: string): Promise<void> => {
    const { error } = await supabase.from("meal_plan_items").delete().eq("id", id);
    if (error) throw toError(error);
  },
};
