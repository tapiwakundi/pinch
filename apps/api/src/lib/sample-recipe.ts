import type { ExtractedRecipe } from "./extract-recipe.js";

export const SAMPLE_RECIPE: ExtractedRecipe = {
  title: "Red Velvet Cake with Cream Cheese Frosting",
  description:
    "A classic red velvet layer cake with tangy cream cheese frosting.",
  imageUrl:
    "https://images.unsplash.com/photo-1586788144593-04b1763d4f1f?auto=format&fit=crop&w=800&q=80",
  prepTimeMinutes: 30,
  cookTimeMinutes: 30,
  servings: 12,
  cookbooks: ["Dessert"],
  ingredients: [
    {
      amount: 3,
      unit: "cups",
      name: "cake flour",
      note: "sifted",
      section: null,
    },
    {
      amount: 1,
      unit: "tsp",
      name: "baking soda",
      note: null,
      section: null,
    },
    {
      amount: 2,
      unit: "tbsp",
      name: "cocoa powder",
      note: null,
      section: null,
    },
    {
      amount: 0.5,
      unit: "tsp",
      name: "salt",
      note: null,
      section: null,
    },
    {
      amount: 0.5,
      unit: "cup",
      name: "unsalted butter",
      note: "softened",
      section: null,
    },
    {
      amount: 1.5,
      unit: "cups",
      name: "granulated sugar",
      note: null,
      section: null,
    },
    {
      amount: 2,
      unit: null,
      name: "large eggs",
      note: null,
      section: null,
    },
    {
      amount: 1,
      unit: "cup",
      name: "buttermilk",
      note: "room temperature",
      section: null,
    },
    {
      amount: 2,
      unit: "tbsp",
      name: "red food coloring",
      note: null,
      section: null,
    },
    {
      amount: 1,
      unit: "tsp",
      name: "vanilla extract",
      note: null,
      section: null,
    },
    {
      amount: 1,
      unit: "tsp",
      name: "white vinegar",
      note: null,
      section: null,
    },
    {
      amount: 16,
      unit: "oz",
      name: "full-fat brick cream cheese",
      note: "softened to room temperature",
      section: "Cream Cheese Frosting",
    },
    {
      amount: 0.75,
      unit: "cup",
      name: "unsalted butter",
      note: "softened to room temperature",
      section: "Cream Cheese Frosting",
    },
    {
      amount: 5,
      unit: "cups",
      name: "powdered sugar",
      note: null,
      section: "Cream Cheese Frosting",
    },
    {
      amount: 1.5,
      unit: "tsp",
      name: "pure vanilla extract",
      note: null,
      section: "Cream Cheese Frosting",
    },
    {
      amount: null,
      unit: "pinch",
      name: "salt",
      note: "to taste",
      section: "Cream Cheese Frosting",
    },
  ],
  instructions: [
    {
      text: "Preheat the oven to 350°F (175°C). Grease and flour two 9-inch cake pans.",
      section: null,
    },
    {
      text: "Whisk the [[cake flour]], [[baking soda]], [[cocoa powder]], and [[salt]] together in a bowl.",
      section: null,
    },
    {
      text: "Cream the [[unsalted butter|butter]] and [[granulated sugar|sugar]] until light and fluffy, then beat in the [[large eggs|eggs]] one at a time.",
      section: null,
    },
    {
      text: "Stir the [[buttermilk]], [[red food coloring|food coloring]], [[vanilla extract|vanilla]], and [[white vinegar|vinegar]] together. Add the dry ingredients in three additions, alternating with the buttermilk mixture.",
      section: null,
    },
    {
      text: "Divide the batter between the pans and bake for 28–32 minutes, until a toothpick comes out clean. Cool completely.",
      section: null,
    },
    {
      text: "Beat the [[full-fat brick cream cheese|cream cheese]] and [[unsalted butter|butter]] until smooth.",
      section: "Cream Cheese Frosting",
    },
    {
      text: "Mix in the [[powdered sugar]], [[pure vanilla extract|vanilla]], and a [[salt|pinch of salt]].",
      section: "Cream Cheese Frosting",
    },
    {
      text: "Frost the cooled layers, chill for 20 minutes, then slice and serve.",
      section: "Cream Cheese Frosting",
    },
  ],
};
