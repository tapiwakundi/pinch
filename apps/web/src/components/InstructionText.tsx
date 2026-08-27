import { useMemo } from "react";
import { formatIngredientAmount } from "../lib/format";
import { splitInstructionText } from "../lib/highlight-ingredients";
import type { Ingredient } from "../lib/types";

type Props = {
  text: string;
  ingredients: Ingredient[];
  section: string | null;
  scale: number;
  metric: boolean;
};

export function InstructionText({
  text,
  ingredients,
  section,
  scale,
  metric,
}: Props) {
  const parts = useMemo(
    () => splitInstructionText(text, ingredients, section),
    [text, ingredients, section],
  );

  return (
    <span>
      {parts.map((part, index) => {
        if (part.type === "text") {
          return <span key={index}>{part.value}</span>;
        }

        const amount = formatIngredientAmount(
          part.ingredient.amount,
          part.ingredient.unit,
          part.ingredient.grams,
          scale,
          metric,
        );
        const extra =
          !metric && part.ingredient.grams != null
            ? ` (${Math.round(part.ingredient.grams * scale)} g)`
            : "";
        const label = amount
          ? `${amount}${extra}`
          : part.ingredient.note || part.ingredient.name;

        return (
          <span key={index} className="group relative inline">
            <span className="cursor-pointer font-medium text-orange underline decoration-orange/30 decoration-dotted underline-offset-4">
              {part.value}
            </span>
            <span className="pointer-events-none absolute bottom-[calc(100%+8px)] left-1/2 z-20 hidden -translate-x-1/2 group-hover:block">
              <span className="card block whitespace-nowrap px-4 py-3 text-left text-lg text-ink shadow-lg">
                <span className="block font-semibold">
                  {label}
                </span>
                <span className="block text-base text-muted">{part.ingredient.name}</span>
              </span>
            </span>
          </span>
        );
      })}
    </span>
  );
}
