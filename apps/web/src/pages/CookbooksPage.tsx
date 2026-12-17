import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import type { Cookbook } from "../lib/types";

type BookWithRecipes = Cookbook & {
  recipes?: { id: string; title: string; imageUrl: string | null }[];
};

export function CookbooksPage() {
  const [books, setBooks] = useState<BookWithRecipes[]>([]);
  const [name, setName] = useState("");

  async function load() {
    const data = await api.listCookbooks();
    setBooks(data as BookWithRecipes[]);
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, []);

  return (
    <div>
      <h1 className="font-serif text-3xl">Cookbooks</h1>
      <form
        className="mt-4 flex max-w-md gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!name.trim()) return;
          await api.createCookbook(name.trim());
          setName("");
          await load();
        }}
      >
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="New cookbook name"
          className="min-w-0 flex-1 rounded-xl bg-white px-3 py-2.5 text-base outline-none sm:py-2 sm:text-sm"
        />
        <button
          type="submit"
          className="rounded-full bg-orange px-4 text-sm font-semibold text-white"
        >
          Add
        </button>
      </form>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {books.map((book) => (
          <section key={book.id} className="card p-4">
            <div className="mb-3 flex items-center gap-2">
              <span
                className="h-3 w-3 rounded-full"
                style={{ background: book.color }}
              />
              <h2 className="font-semibold">{book.name}</h2>
            </div>
            <ul className="space-y-2">
              {(book.recipes ?? []).map((recipe) => (
                <li key={recipe.id}>
                  <Link
                    to={`/recipes/${recipe.id}`}
                    className="text-sm hover:underline"
                  >
                    {recipe.title}
                  </Link>
                </li>
              ))}
              {!book.recipes?.length ? (
                <li className="text-sm text-muted">No recipes yet</li>
              ) : null}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
