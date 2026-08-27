const ICONS: [RegExp, string][] = [
  [/flour|starch/, "🌾"],
  [/sugar|honey|syrup/, "🍯"],
  [/butter|oil|shortening/, "🧈"],
  [/egg/, "🥚"],
  [/milk|cream|buttermilk|cheese/, "🥛"],
  [/cocoa|chocolate/, "🍫"],
  [/vanilla|extract|spice|cinnamon/, "✨"],
  [/salt|soda|powder|baking/, "🧂"],
  [/vinegar/, "🧴"],
  [/food coloring|color/, "🎨"],
  [/chicken|beef|pork|turkey/, "🍖"],
  [/fish|salmon|shrimp/, "🐟"],
  [/garlic|onion/, "🧅"],
  [/tomato|pepper|chili/, "🍅"],
  [/lemon|lime|orange|fruit/, "🍋"],
  [/herb|basil|parsley|cilantro/, "🌿"],
];

export function ingredientEmoji(name: string) {
  const match = ICONS.find(([pattern]) => pattern.test(name.toLowerCase()));
  return match?.[1] ?? "🥄";
}
