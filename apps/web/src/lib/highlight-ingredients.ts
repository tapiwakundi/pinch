import type { Ingredient } from "./types";

export type InstructionPart =
  | { type: "text"; value: string }
  | { type: "ingredient"; value: string; ingredient: Ingredient };

const MARKER = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;

export function sameSection(left: string | null | undefined, right: string | null | undefined) {
  return (left?.trim() || null) === (right?.trim() || null);
}

export function splitInstructionText(
  text: string,
  ingredients: Ingredient[],
  section: string | null,
): InstructionPart[] {
  if (!text) return [{ type: "text", value: text }];

  const scoped = ingredients.filter((item) => sameSection(item.section, section));
  const parts: InstructionPart[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(MARKER)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      parts.push({ type: "text", value: text.slice(lastIndex, index) });
    }

    const ref = match[1]?.trim() ?? "";
    const display = match[2]?.trim() || ref;
    const ingredient = resolveIngredient(ref, scoped);
    parts.push(
      ingredient
        ? { type: "ingredient", value: display, ingredient }
        : { type: "text", value: display },
    );
    lastIndex = index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push({ type: "text", value: text.slice(lastIndex) });
  }

  return parts.length ? parts : [{ type: "text", value: text }];
}

function resolveIngredient(ref: string, ingredients: Ingredient[]) {
  const key = ref.trim().toLowerCase();
  if (!key) return undefined;

  return (
    ingredients.find((item) => item.name.toLowerCase() === key) ??
    ingredients.find((item) => item.name.toLowerCase().includes(key))
  );
}
