import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { GroceryItem } from "../lib/types";

export function GroceriesPage() {
  const [items, setItems] = useState<GroceryItem[]>([]);

  async function load() {
    setItems(await api.listGroceries());
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <h1 className="font-serif text-3xl">Groceries</h1>
        {items.length ? (
          <button
            type="button"
            className="text-sm text-muted hover:text-orange"
            onClick={async () => {
              await api.clearGroceries();
              await load();
            }}
          >
            Clear list
          </button>
        ) : null}
      </div>
      <section className="card max-w-xl p-4 sm:p-5">
        {!items.length ? (
          <p className="text-sm text-muted">
            Add ingredients from a recipe with the Groceries button.
          </p>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => (
              <li key={item.id}>
                <label className="flex cursor-pointer items-center gap-3 py-1 text-base sm:text-sm">
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 accent-orange sm:h-4 sm:w-4"
                  checked={item.checked}
                  onChange={async (event) => {
                    await api.toggleGrocery(item.id, event.target.checked);
                    await load();
                  }}
                />
                <span className={item.checked ? "text-muted line-through" : ""}>
                  {item.amount ? <strong>{item.amount} </strong> : null}
                  {item.name}
                </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
