import { useMemo, useState } from "react";
import { formatGrams, formatIngredientAmount } from "../lib/format";
import { splitInstructionText } from "../lib/highlight-ingredients";
import type { Ingredient } from "../lib/types";

type Props = {
  text: string;
  ingredients: Ingredient[];
  section: string | null;
  scale: number;
};

export function InstructionText({
  text,
  ingredients,
  section,
  scale,
}: Props) {
  const parts = useMemo(
    () => splitInstructionText(text, ingredients, section),
    [text, ingredients, section],
  );
  // Ingredients whose amount is shown in the sentence. A phone can't hover,
  // so tapping an ingredient shows its amount next to it instead.
  const [shown, setShown] = useState<ReadonlySet<number>>(new Set());

  function toggle(index: number) {
    setShown((current) => {
      const next = new Set(current);
      if (!next.delete(index)) next.add(index);
      return next;
    });
  }

  return (
    <span>
      {parts.map((part, index) => {
        if (part.type === "text") {
          return <span key={index}>{part.value}</span>;
        }

        const amount = formatIngredientAmount(
          part.ingredient.amount,
          part.ingredient.unit,
          scale,
        );
        const grams = formatGrams(
          part.ingredient.grams,
          part.ingredient.unit,
          scale,
        );
        const label = amount
          ? grams
            ? `${amount} (${grams})`
            : amount
          : part.ingredient.note || part.ingredient.name;

        return (
          <span key={index} className="group relative inline">
            <span
              role="button"
              tabIndex={0}
              aria-expanded={shown.has(index)}
              onClick={() => toggle(index)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  toggle(index);
                }
              }}
              className="cursor-pointer font-medium text-orange underline decoration-orange/30 decoration-dotted underline-offset-4"
            >
              {part.value}
            </span>
            {shown.has(index) ? (
              <span className="ml-1 inline-block rounded-full bg-orange/10 px-2 align-[0.1em] text-[0.8em] font-semibold leading-relaxed text-orange">
                {label}
              </span>
            ) : null}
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
