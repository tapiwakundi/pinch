import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Check,
  Ellipsis,
  ExternalLink,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  Smartphone,
  Star,
  X,
} from "lucide-react";
import { InstructionText } from "../components/InstructionText";
import { api } from "../lib/api";
import { addDaysIso, formatIngredientAmount, formatMinutes } from "../lib/format";
import { ingredientEmoji } from "../lib/ingredient-icon";
import { groupBySection } from "../lib/sections";
import type { Ingredient, Recipe } from "../lib/types";

export function RecipePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [servings, setServings] = useState(1);
  const [metric, setMetric] = useState(false);
  const [note, setNote] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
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
        setTitleDraft(data.title);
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
  }

  if (error) return <p className="text-orange">{error}</p>;
  if (!recipe) return <p className="pt-20 text-muted">Loading recipe…</p>;

  return (
    <div className={`pr-28 ${mobile ? "mx-auto max-w-[430px] pr-0" : ""}`}>
      <section className="card p-5">
        <div className="flex items-start gap-5">
          <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-[#eeeae3]">
            {recipe.imageUrl ? (
              <img
                src={recipe.imageUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : null}
          </div>

          <div className="min-w-0 flex-1">
            {editing ? (
              <form
                className="flex gap-2"
                onSubmit={async (event) => {
                  event.preventDefault();
                  await patch({ title: titleDraft });
                  setEditing(false);
                }}
              >
                <input
                  value={titleDraft}
                  onChange={(event) => setTitleDraft(event.target.value)}
                  className="w-full rounded-lg bg-[#f3f1ec] px-3 py-2 font-serif text-2xl outline-none"
                />
                <button
                  type="submit"
                  className="rounded-full bg-ink px-3 text-sm text-white"
                >
                  Save
                </button>
              </form>
            ) : (
              <h1 className="font-serif text-[34px] leading-tight">
                {recipe.title}
              </h1>
            )}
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
            <div className="relative mt-3 flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  await api.addRecipeToGroceries(recipe.id);
                  showToast("Added to groceries");
                }}
                className="rounded-full border border-black/10 px-3 py-1.5 text-sm hover:bg-cream"
              >
                Groceries
              </button>
              <button
                type="button"
                onClick={() => setMealOpen((open) => !open)}
                className="rounded-full border border-black/10 px-3 py-1.5 text-sm hover:bg-cream"
              >
                Meal Plan
              </button>
              {mealOpen ? (
                <div className="absolute left-28 top-10 z-10 w-48 rounded-xl bg-white p-2 shadow-lg">
                  {Array.from({ length: 7 }, (_, index) => {
                    const date = addDaysIso(index);
                    return (
                      <button
                        key={date}
                        type="button"
                        className="block w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-cream"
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

          <div className="relative flex gap-1 text-muted">
            <IconButton
              label="Edit"
              onClick={() => setEditing((value) => !value)}
            >
              <Pencil size={16} />
            </IconButton>
            <IconButton label="Mobile view" onClick={() => setMobile((v) => !v)}>
              <Smartphone size={16} />
            </IconButton>
            <IconButton label="More" onClick={() => setMenuOpen((v) => !v)}>
              <Ellipsis size={16} />
            </IconButton>
            {menuOpen ? (
              <div className="absolute right-0 top-8 z-10 w-40 rounded-xl bg-white p-1 shadow-lg">
                <button
                  type="button"
                  className="w-full rounded-lg px-3 py-2 text-left text-sm text-orange hover:bg-cream"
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
                onClick={() =>
                  patch({ rating: recipe.rating === value ? null : value })
                }
              >
                <Star
                  size={18}
                  className={
                    recipe.rating && recipe.rating >= value
                      ? "fill-star text-star"
                      : "text-[#d9d4cc]"
                  }
                />
              </button>
            ))}
            {recipe.rating ? (
              <button
                type="button"
                className="ml-1 text-muted"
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
          className="mt-3 w-full rounded-lg bg-[#f3f1ec] px-3 py-2.5 text-sm outline-none"
        />
      </section>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="space-y-4">
          <section className="card p-5">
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

          <section className="card p-5">
            <h2 className="section-label">INGREDIENTS</h2>
            <div className="mt-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm">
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
              <button
                type="button"
                onClick={() => setMetric((value) => !value)}
                className="inline-flex items-center gap-1 rounded-full border border-black/10 px-3 py-1 text-sm"
              >
                <RefreshCw size={12} />
                Convert
              </button>
            </div>
            <div className="mt-4 space-y-6">
              {groupBySection(recipe.ingredients).map((group) => (
                <div key={group.name ?? "main"}>
                  {group.name ? (
                    <h3 className="mb-3 font-serif text-3xl">{group.name}</h3>
                  ) : null}
                  <ul className="space-y-4">
                    {group.items.map((item) => (
                      <IngredientRow
                        key={item.id}
                        item={item}
                        scale={scale}
                        metric={metric}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section className="card p-5">
          <h2 className="section-label">INSTRUCTIONS</h2>
          <div className="mt-4 space-y-6">
            {groupBySection(recipe.instructions).map((group) => (
              <div key={group.name ?? "main"}>
                {group.name ? (
                  <h3 className="mb-3 font-serif text-3xl">{group.name}</h3>
                ) : null}
                <ol className="space-y-7">
                  {group.items.map((step, index) => (
                    <li
                      key={step.id}
                      className="flex gap-3 text-[22px] leading-9"
                    >
                      <span className="w-7 shrink-0 font-semibold text-muted">
                        {index + 1}
                      </span>
                      <InstructionText
                        text={step.text}
                        ingredients={recipe.ingredients}
                        section={group.name}
                        scale={scale}
                        metric={metric}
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
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-sm text-white">
          {toast}
        </div>
      ) : null}
    </div>
  );
}

function IngredientRow({
  item,
  scale,
  metric,
}: {
  item: Ingredient;
  scale: number;
  metric: boolean;
}) {
  const amount = formatIngredientAmount(
    item.amount,
    item.unit,
    item.grams,
    scale,
    metric,
  );
  const extra =
    !metric && item.grams != null
      ? ` (${Math.round(item.grams * scale)} g)`
      : "";

  return (
    <li className="flex items-start gap-3 text-lg leading-7">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f3f1ec] text-lg">
        {ingredientEmoji(item.name)}
      </span>
      <span>
        {amount ? (
          <strong>
            {amount}
            {extra}{" "}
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
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={label}
      onClick={onClick}
      className="rounded-full p-2 hover:bg-cream"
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
      className="flex h-6 w-6 items-center justify-center rounded-full border border-black/10"
    >
      {children}
    </button>
  );
}
