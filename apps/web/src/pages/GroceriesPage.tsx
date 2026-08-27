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
    <div className="pr-28">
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
      <section className="card max-w-xl p-5">
        {!items.length ? (
          <p className="text-sm text-muted">
            Add ingredients from a recipe with the Groceries button.
          </p>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-3 text-sm">
                <input
                  type="checkbox"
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
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
