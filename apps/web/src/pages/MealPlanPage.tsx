import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { addDaysIso } from "../lib/format";
import type { MealPlanItem } from "../lib/types";

export function MealPlanPage() {
  const [items, setItems] = useState<MealPlanItem[]>([]);

  async function load() {
    setItems(await api.listMealPlan());
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  const days = Array.from({ length: 7 }, (_, index) => addDaysIso(index));

  return (
    <div className="pr-28">
      <h1 className="font-serif text-3xl">Meal Plan</h1>
      <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {days.map((date) => {
          const dayItems = items.filter((item) => item.date === date);
          return (
            <section key={date} className="card min-h-40 p-4">
              <h2 className="text-sm font-semibold">
                {new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
              </h2>
              <ul className="mt-3 space-y-2">
                {dayItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-2 text-sm"
                  >
                    <Link
                      to={`/recipes/${item.recipeId}`}
                      className="hover:underline"
                    >
                      {item.recipe?.title ?? "Recipe"}
                    </Link>
                    <button
                      type="button"
                      className="text-muted hover:text-orange"
                      onClick={async () => {
                        await api.removeMealPlan(item.id);
                        await load();
                      }}
                    >
                      Remove
                    </button>
                  </li>
                ))}
                {!dayItems.length ? (
                  <li className="text-sm text-muted">Nothing planned</li>
                ) : null}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
