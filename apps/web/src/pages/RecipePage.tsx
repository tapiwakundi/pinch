import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Check,
  Ellipsis,
  ExternalLink,
  Minus,
  Pencil,
  Plus,
  Smartphone,
  Star,
  X,
} from "lucide-react";
import { InstructionText } from "../components/InstructionText";
import { RecipeEditor, type RecipeDraftPayload } from "../components/RecipeEditor";
import { api } from "../lib/api";
import { addDaysIso, formatGrams, formatIngredientAmount, formatMinutes } from "../lib/format";
import { ingredientEmoji } from "../lib/ingredient-icon";
import { groupBySection } from "../lib/sections";
import type { Ingredient, Recipe } from "../lib/types";

export function RecipePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [servings, setServings] = useState(1);
  const [note, setNote] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [mealOpen, setMealOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    api
      .getRecipe(id)
      .then((data) => {
        setRecipe(data);
        setServings(data.servings);
        setNote(data.notes ?? "");
      })
      .catch((err: Error) => setError(err.message));
  }, [id]);

  const scale = useMemo(() => {
    if (!recipe?.servings) return 1;
    return servings / recipe.servings;
  }, [recipe, servings]);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 2200);
  }

  async function patch(body: Parameters<typeof api.updateRecipe>[1]) {
    if (!recipe) return;
    const updated = await api.updateRecipe(recipe.id, body);
    setRecipe(updated);
    return updated;
  }

  async function saveDraft(payload: RecipeDraftPayload) {
    setSaving(true);
    setError(null);
    try {
      const updated = await patch(payload);
      if (updated) setServings(updated.servings);
      setEditing(false);
      showToast("Recipe updated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save recipe");
    } finally {
      setSaving(false);
    }
  }

  if (error && !recipe) return <p className="text-orange">{error}</p>;
  if (!recipe) return <p className="pt-20 text-muted">Loading recipe…</p>;

  if (editing) {
    return (
      <div className={mobile ? "mx-auto max-w-[430px]" : undefined}>
        {error ? <p className="mb-3 text-orange">{error}</p> : null}
        <RecipeEditor
          recipe={recipe}
          saving={saving}
          onSave={saveDraft}
          onCancel={() => {
            setError(null);
            setEditing(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className={mobile ? "mx-auto max-w-[430px]" : undefined}>
      <section className="card p-4 sm:p-5">
        {/* On a phone the photo and buttons share the top row, and the title gets the full width below. */}
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-5">
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#eeeae3] sm:h-28 sm:w-28">
            {recipe.imageUrl ? (
              <img
                src={recipe.imageUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : null}
          </div>

          <div className="relative flex gap-1 justify-self-end text-muted sm:order-last">
            <IconButton
              label="Edit"
              onClick={() => setEditing((value) => !value)}
            >
              <Pencil size={16} />
            </IconButton>
            <IconButton
              label="Mobile view"
              className="hidden sm:block"
              onClick={() => setMobile((v) => !v)}
            >
              <Smartphone size={16} />
            </IconButton>
            <IconButton label="More" onClick={() => setMenuOpen((v) => !v)}>
              <Ellipsis size={16} />
            </IconButton>
            {menuOpen ? (
              <div className="absolute right-0 top-10 z-10 w-40 rounded-xl bg-white p-1 shadow-lg">
                <button
                  type="button"
                  className="w-full rounded-lg px-3 py-2.5 text-left text-sm text-orange hover:bg-cream"
                  onClick={async () => {
                    await api.deleteRecipe(recipe.id);
                    navigate("/");
                  }}
                >
                  Delete recipe
                </button>
              </div>
            ) : null}
          </div>

          <div className="col-span-2 min-w-0 sm:col-span-1">
            <h1 className="font-serif text-[28px] leading-tight sm:text-[34px]">
              {recipe.title}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              {recipe.prepTimeMinutes != null ? (
                <span>
                  <strong>Prep:</strong> {formatMinutes(recipe.prepTimeMinutes)}
                </span>
              ) : null}
              {recipe.cookTimeMinutes != null ? (
                <span>
                  <strong>Cook:</strong> {formatMinutes(recipe.cookTimeMinutes)}
                </span>
              ) : null}
              {recipe.sourceUrl ? (
                <a
                  href={recipe.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-muted hover:text-ink"
                >
                  Open website
                  <ExternalLink size={13} />
                </a>
              ) : null}
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  await api.addRecipeToGroceries(recipe.id);
                  showToast("Added to groceries");
                }}
                className="rounded-full border border-black/10 px-4 py-2 text-sm hover:bg-cream sm:px-3 sm:py-1.5"
              >
                Groceries
              </button>
              <div className="relative">
              <button
                type="button"
                onClick={() => setMealOpen((open) => !open)}
                className="rounded-full border border-black/10 px-4 py-2 text-sm hover:bg-cream sm:px-3 sm:py-1.5"
              >
                Meal Plan
              </button>
              {mealOpen ? (
                <div className="absolute left-0 top-11 z-10 w-48 rounded-xl bg-white p-2 shadow-lg sm:top-10">
                  {Array.from({ length: 7 }, (_, index) => {
                    const date = addDaysIso(index);
                    return (
                      <button
                        key={date}
                        type="button"
                        className="block w-full rounded-lg px-2 py-2 text-left text-sm hover:bg-cream sm:py-1.5"
                        onClick={async () => {
                          await api.addToMealPlan(recipe.id, date);
                          setMealOpen(false);
                          showToast("Added to meal plan");
                        }}
                      >
                        {new Date(`${date}T12:00:00`).toLocaleDateString(
                          undefined,
                          { weekday: "short", month: "short", day: "numeric" },
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : null}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <span
              className={`flex h-5 w-5 items-center justify-center rounded border ${
                recipe.cooked
                  ? "border-orange bg-orange text-white"
                  : "border-black/20"
              }`}
            >
              {recipe.cooked ? <Check size={12} /> : null}
            </span>
            <input
              type="checkbox"
              className="sr-only"
              checked={recipe.cooked}
              onChange={(event) => patch({ cooked: event.target.checked })}
            />
            Mark as Cooked
          </label>
          <div className="flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                aria-label={`${value} star${value === 1 ? "" : "s"}`}
                className="p-1 sm:p-0"
                onClick={() =>
                  patch({ rating: recipe.rating === value ? null : value })
                }
              >
                <Star
                  size={18}
                  className={`h-5 w-5 sm:h-[18px] sm:w-[18px] ${
                    recipe.rating && recipe.rating >= value
                      ? "fill-star text-star"
                      : "text-[#d9d4cc]"
                  }`}
                />
              </button>
            ))}
            {recipe.rating ? (
              <button
                type="button"
                aria-label="Clear rating"
                className="ml-1 p-1 text-muted sm:p-0"
                onClick={() => patch({ rating: null })}
              >
                <X size={14} />
              </button>
            ) : null}
          </div>
        </div>

        <input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          onBlur={() => {
            if (note !== (recipe.notes ?? "")) patch({ notes: note });
          }}
          placeholder="Add note"
          className="mt-3 w-full rounded-lg bg-[#f3f1ec] px-3 py-2.5 text-base outline-none sm:text-sm"
        />
      </section>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="space-y-4">
          <section className="card p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="section-label">COOKBOOKS</h2>
              <Link to="/cookbooks" className="text-sm text-label hover:underline">
                Update
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {recipe.cookbooks.length ? (
                recipe.cookbooks.map((book) => (
                  <span
                    key={book.id}
                    className="rounded-full px-3 py-1 text-sm text-white"
                    style={{ background: book.color }}
                  >
                    {book.name}
                  </span>
                ))
              ) : (
                <p className="text-sm text-muted">No cookbooks yet</p>
              )}
            </div>
          </section>

          <section className="card p-4 sm:p-5">
            <h2 className="section-label">INGREDIENTS</h2>
            <div className="mt-3 flex items-center gap-2 text-sm">
              <RoundButton
                onClick={() => setServings((value) => Math.max(1, value - 1))}
              >
                <Minus size={12} />
              </RoundButton>
              <span>
                <strong>{servings}</strong> servings
              </span>
              <RoundButton onClick={() => setServings((value) => value + 1)}>
                <Plus size={12} />
              </RoundButton>
            </div>
            <div className="mt-4 space-y-6">
              {groupBySection(recipe.ingredients).map((group) => (
                <div key={group.name ?? "main"}>
                  {group.name ? (
                    <h3 className="mb-3 font-serif text-2xl sm:text-3xl">{group.name}</h3>
                  ) : null}
                  <ul className="space-y-4">
                    {group.items.map((item) => (
                      <IngredientRow
                        key={item.id}
                        item={item}
                        scale={scale}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section className="card p-4 sm:p-5">
          <h2 className="section-label">INSTRUCTIONS</h2>
          <div className="mt-4 space-y-6">
            {groupBySection(recipe.instructions).map((group) => (
              <div key={group.name ?? "main"}>
                {group.name ? (
                  <h3 className="mb-3 font-serif text-2xl sm:text-3xl">{group.name}</h3>
                ) : null}
                <ol className="space-y-5 sm:space-y-7">
                  {group.items.map((step, index) => (
                    <li
                      key={step.id}
                      className="flex gap-3 text-[19px] leading-8 sm:text-[22px] sm:leading-9"
                    >
                      <span className="w-6 shrink-0 font-semibold text-muted sm:w-7">
                        {index + 1}
                      </span>
                      <InstructionText
                        text={step.text}
                        ingredients={recipe.ingredients}
                        section={group.name}
                        scale={scale}
                      />
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>
      </div>

      {toast ? (
        <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-4 py-2 text-sm text-white md:bottom-6">
          {toast}
        </div>
      ) : null}
    </div>
  );
}

function IngredientRow({
  item,
  scale,
}: {
  item: Ingredient;
  scale: number;
}) {
  const amount = formatIngredientAmount(item.amount, item.unit, scale);
  const grams = formatGrams(item.grams, item.unit, scale);

  return (
    <li className="flex items-start gap-3 text-lg leading-7">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f3f1ec] text-lg">
        {ingredientEmoji(item.name)}
      </span>
      <span>
        {amount ? (
          <strong>
            {amount}
            {grams ? ` (${grams})` : ""}{" "}
          </strong>
        ) : null}
        {item.name}
        {item.note ? <span className="text-muted">, {item.note}</span> : null}
      </span>
    </li>
  );
}

function IconButton({
  children,
  label,
  className = "",
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  className?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`rounded-full p-2.5 hover:bg-cream sm:p-2 ${className}`}
    >
      {children}
    </button>
  );
}

function RoundButton({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-8 w-8 items-center justify-center rounded-full border border-black/10 sm:h-6 sm:w-6"
    >
      {children}
    </button>
  );
}
