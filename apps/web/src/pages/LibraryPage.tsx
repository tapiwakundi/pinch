import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { Plus } from "lucide-react";
import { api } from "../lib/api";
import type { RecipeSummary, Usage } from "../lib/types";

type Outlet = {
  openImport: () => void;
  usage?: Usage;
};

export function LibraryPage() {
  const { openImport } = useOutletContext<Outlet>();
  const [recipes, setRecipes] = useState<RecipeSummary[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listRecipes()
      .then((data) => setRecipes(data.recipes))
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) {
    return <p className="text-orange">{error}</p>;
  }

  if (!recipes.length) {
    return (
      <div className="mx-auto mt-20 max-w-xl text-center">
        <h1 className="font-serif text-4xl">Your cookbook is empty</h1>
        <p className="mt-3 text-muted">
          Paste a recipe link and Pinch will extract the ingredients and steps.
        </p>
        <button
          type="button"
          onClick={openImport}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-orange px-5 py-2.5 text-sm font-semibold text-white"
        >
          <Plus size={16} />
          Paste a link
        </button>
      </div>
    );
  }

  return (
    <div className="pr-28">
      <h1 className="mb-5 font-serif text-3xl">Recipes</h1>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {recipes.map((recipe) => (
          <Link
            key={recipe.id}
            to={`/recipes/${recipe.id}`}
            className="card overflow-hidden transition hover:-translate-y-0.5"
          >
            <div className="aspect-[4/3] bg-[#eeeae3]">
              {recipe.imageUrl ? (
                <img
                  src={recipe.imageUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : null}
            </div>
            <div className="p-4">
              <h2 className="font-serif text-xl leading-snug">{recipe.title}</h2>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(recipe.cookbooks ?? []).map((book) => (
                  <span
                    key={book.id}
                    className="rounded-full px-2 py-0.5 text-xs text-white"
                    style={{ background: book.color }}
                  >
                    {book.name}
                  </span>
                ))}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
