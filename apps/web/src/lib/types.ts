export type Cookbook = {
  id: string;
  name: string;
  color: string;
};

export type Ingredient = {
  id: string;
  amount: number | null;
  unit: string | null;
  grams: number | null;
  name: string;
  note: string | null;
  section: string | null;
  position: number;
};

export type Instruction = {
  id: string;
  step: number;
  text: string;
  section: string | null;
};

export type Recipe = {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  sourceUrl: string | null;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  servings: number;
  rating: number | null;
  cooked: boolean;
  notes: string | null;
  createdAt: string;
  ingredients: Ingredient[];
  instructions: Instruction[];
  cookbooks: Cookbook[];
};

export type RecipeUpdate = Partial<
  Omit<Recipe, "id" | "createdAt" | "ingredients" | "instructions" | "cookbooks">
> & {
  cookbookNames?: string[];
  ingredients?: Array<
    Pick<Ingredient, "amount" | "unit" | "grams" | "name" | "note" | "section"> & {
      id?: string;
    }
  >;
  instructions?: Array<
    Pick<Instruction, "text" | "section"> & {
      id?: string;
    }
  >;
};

/** A whole recipe to save in one go: what public.save_recipe() takes. */
export type NewRecipe = {
  title: string;
  description?: string | null;
  imageUrl?: string | null;
  sourceUrl?: string | null;
  prepTimeMinutes?: number | null;
  cookTimeMinutes?: number | null;
  servings: number;
  /** Cookbook names; missing ones are created. */
  cookbooks: string[];
  ingredients: Array<
    Pick<Ingredient, "amount" | "unit" | "name" | "note" | "section"> & {
      grams?: number | null;
    }
  >;
  instructions: Array<Pick<Instruction, "text" | "section">>;
};

export type RecipeSummary = Omit<Recipe, "ingredients" | "instructions"> & {
  cookbooks?: Cookbook[];
};

export type GroceryItem = {
  id: string;
  name: string;
  amount: string | null;
  checked: boolean;
  recipeId: string | null;
};

export type MealPlanItem = {
  id: string;
  date: string;
  meal: string;
  recipeId: string;
  recipe: Recipe | null;
};
