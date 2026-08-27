import type {
  Cookbook,
  GroceryItem,
  MealPlanItem,
  Recipe,
  RecipeSummary,
  Usage,
} from "./types";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers);
  if (options?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    credentials: "include",
    ...options,
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
  } & T;

  if (!response.ok) {
    throw new Error(data.error ?? "Something went wrong");
  }

  return data;
}

export const api = {
  listRecipes: () =>
    request<{ recipes: RecipeSummary[]; usage: Usage }>("/api/recipes"),
  getRecipe: (id: string) => request<Recipe>(`/api/recipes/${id}`),
  importRecipe: (url: string) =>
    request<Recipe>("/api/recipes/import", {
      method: "POST",
      body: JSON.stringify({ url }),
    }),
  addSample: () =>
    request<Recipe>("/api/recipes/sample", { method: "POST" }),
  updateRecipe: (id: string, body: Partial<Recipe> & { cookbookNames?: string[] }) =>
    request<Recipe>(`/api/recipes/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteRecipe: (id: string) =>
    request<void>(`/api/recipes/${id}`, { method: "DELETE" }),
  listCookbooks: () => request<Cookbook[]>("/api/cookbooks"),
  createCookbook: (name: string) =>
    request<Cookbook>("/api/cookbooks", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),
  listGroceries: () => request<GroceryItem[]>("/api/groceries"),
  addRecipeToGroceries: (recipeId: string) =>
    request<GroceryItem[]>("/api/groceries/from-recipe", {
      method: "POST",
      body: JSON.stringify({ recipeId }),
    }),
  toggleGrocery: (id: string, checked: boolean) =>
    request<{ ok: true }>(`/api/groceries/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ checked }),
    }),
  clearGroceries: () => request<void>("/api/groceries", { method: "DELETE" }),
  listMealPlan: () => request<MealPlanItem[]>("/api/meal-plan"),
  addToMealPlan: (recipeId: string, date: string) =>
    request<MealPlanItem>("/api/meal-plan", {
      method: "POST",
      body: JSON.stringify({ recipeId, date }),
    }),
  removeMealPlan: (id: string) =>
    request<void>(`/api/meal-plan/${id}`, { method: "DELETE" }),
};
