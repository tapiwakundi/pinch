import { useState, type Dispatch, type SetStateAction } from "react";
import { Plus, Trash2 } from "lucide-react";
import { ingredientEmoji } from "../lib/ingredient-icon";
import { groupBySection } from "../lib/sections";
import { parseOptionalInt, parseOptionalNumber } from "../lib/format";
import type { Ingredient, Instruction, Recipe } from "../lib/types";

const field = "w-full rounded-lg bg-[#f3f1ec] px-3 py-2 outline-none";
// Fields under a small label. 16px on phones, or iPhones zoom the page in when one is tapped.
const smallField = `${field} mt-1 text-base sm:text-sm`;
const inline =
  "min-w-0 bg-transparent px-0 py-0.5 outline-none placeholder:text-muted/45 focus:border-b focus:border-black/15";

type DraftIngredient = {
  key: string;
  amount: string;
  unit: string;
  grams: string;
  name: string;
  note: string;
  section: string;
};

type DraftInstruction = {
  key: string;
  text: string;
  section: string;
};

export type RecipeDraftPayload = {
  title: string;
  description: string | null;
  imageUrl: string | null;
  sourceUrl: string | null;
  prepTimeMinutes: number | null;
  cookTimeMinutes: number | null;
  servings: number;
  ingredients: Array<
    Pick<Ingredient, "amount" | "unit" | "grams" | "name" | "note" | "section">
  >;
  instructions: Array<Pick<Instruction, "text" | "section">>;
};

type Props = {
  recipe: Recipe;
  saving: boolean;
  onSave: (payload: RecipeDraftPayload) => Promise<void>;
  onCancel: () => void;
};

function blankIngredient(section = ""): DraftIngredient {
  return {
    key: crypto.randomUUID(),
    amount: "",
    unit: "",
    grams: "",
    name: "",
    note: "",
    section,
  };
}

function blankInstruction(section = ""): DraftInstruction {
  return {
    key: crypto.randomUUID(),
    text: "",
    section,
  };
}

function fromIngredient(item: Ingredient): DraftIngredient {
  return {
    key: item.id,
    amount: item.amount == null ? "" : String(item.amount),
    unit: item.unit ?? "",
    grams: item.grams == null ? "" : String(item.grams),
    name: item.name,
    note: item.note ?? "",
    section: item.section ?? "",
  };
}

function fromInstruction(item: Instruction): DraftInstruction {
  return {
    key: item.id,
    text: item.text,
    section: item.section ?? "",
  };
}

function insertAfterSection<T extends { section: string }>(
  items: T[],
  section: string,
  next: T,
) {
  const last = [...items]
    .reverse()
    .findIndex((item) => (item.section.trim() || "") === section);
  if (last === -1) return [...items, next];
  const index = items.length - last;
  return [...items.slice(0, index), next, ...items.slice(index)];
}

function renameSection<T extends { section: string }>(
  items: T[],
  from: string,
  to: string,
) {
  return items.map((item) =>
    (item.section.trim() || "") === from ? { ...item, section: to } : item,
  );
}

export function RecipeEditor({ recipe, saving, onSave, onCancel }: Props) {
  const [title, setTitle] = useState(recipe.title);
  const [description, setDescription] = useState(recipe.description ?? "");
  const [imageUrl, setImageUrl] = useState(recipe.imageUrl ?? "");
  const [sourceUrl, setSourceUrl] = useState(recipe.sourceUrl ?? "");
  const [prepTime, setPrepTime] = useState(
    recipe.prepTimeMinutes == null ? "" : String(recipe.prepTimeMinutes),
  );
  const [cookTime, setCookTime] = useState(
    recipe.cookTimeMinutes == null ? "" : String(recipe.cookTimeMinutes),
  );
  const [servings, setServings] = useState(String(recipe.servings));
  const [ingredientDrafts, setIngredientDrafts] = useState(
    recipe.ingredients.length
      ? recipe.ingredients.map(fromIngredient)
      : [blankIngredient()],
  );
  const [instructionDrafts, setInstructionDrafts] = useState(
    recipe.instructions.length
      ? recipe.instructions.map(fromInstruction)
      : [blankInstruction()],
  );
  const [error, setError] = useState<string | null>(null);

  const ingredientGroups = groupBySection(
    ingredientDrafts.map((item) => ({
      ...item,
      section: item.section.trim() || null,
    })),
  );
  const instructionGroups = groupBySection(
    instructionDrafts.map((item) => ({
      ...item,
      section: item.section.trim() || null,
    })),
  );

  async function handleSave() {
    const nextTitle = title.trim();
    if (!nextTitle) {
      setError("A title is required");
      return;
    }

    const nextServings = parseOptionalInt(servings);
    if (nextServings == null || nextServings < 1) {
      setError("Servings must be at least 1");
      return;
    }

    const ingredients = ingredientDrafts
      .map((item) => ({
        amount: parseOptionalNumber(item.amount),
        unit: item.unit.trim() || null,
        grams: parseOptionalNumber(item.grams),
        name: item.name.trim(),
        note: item.note.trim() || null,
        section: item.section.trim() || null,
      }))
      .filter((item) => item.name);

    const instructions = instructionDrafts
      .map((item) => ({
        text: item.text.trim(),
        section: item.section.trim() || null,
      }))
      .filter((item) => item.text);

    setError(null);
    await onSave({
      title: nextTitle,
      description: description.trim() || null,
      imageUrl: imageUrl.trim() || null,
      sourceUrl: sourceUrl.trim() || null,
      prepTimeMinutes: parseOptionalInt(prepTime),
      cookTimeMinutes: parseOptionalInt(cookTime),
      servings: nextServings,
      ingredients,
      instructions,
    });
  }

  return (
    <div>
      <section className="card p-4 sm:p-5">
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-start sm:justify-between">
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className={`${field} font-serif text-2xl`}
            placeholder="Recipe title"
          />
          <div className="flex shrink-0 gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-full border border-black/10 px-3 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="rounded-full bg-ink px-3 py-2 text-sm text-white disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 items-end gap-2">
          <label className="text-sm text-muted">
            Prep minutes
            <input
              value={prepTime}
              onChange={(event) => setPrepTime(event.target.value)}
              className={smallField}
              inputMode="numeric"
            />
          </label>
          <label className="text-sm text-muted">
            Cook minutes
            <input
              value={cookTime}
              onChange={(event) => setCookTime(event.target.value)}
              className={smallField}
              inputMode="numeric"
            />
          </label>
          <label className="text-sm text-muted">
            Servings
            <input
              value={servings}
              onChange={(event) => setServings(event.target.value)}
              className={smallField}
              inputMode="numeric"
            />
          </label>
        </div>

        <label className="mt-3 block text-sm text-muted">
          Description
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={2}
            className={`${smallField} resize-y`}
          />
        </label>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label className="text-sm text-muted">
            Image URL
            <input
              value={imageUrl}
              onChange={(event) => setImageUrl(event.target.value)}
              className={smallField}
            />
          </label>
          <label className="text-sm text-muted">
            Source URL
            <input
              value={sourceUrl}
              onChange={(event) => setSourceUrl(event.target.value)}
              className={smallField}
            />
          </label>
        </div>

        {error ? <p className="mt-3 text-sm text-orange">{error}</p> : null}
      </section>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <section className="card p-4 sm:p-5">
          <h2 className="section-label">INGREDIENTS</h2>
          <div className="mt-4 space-y-6">
            {ingredientGroups.map((group) => {
              const section = group.name ?? "";
              return (
                <div key={group.name ?? "main"}>
                  <input
                    value={section}
                    onChange={(event) =>
                      setIngredientDrafts((items) =>
                        renameSection(items, section, event.target.value),
                      )
                    }
                    placeholder="Section title"
                    className="mb-1 w-full bg-transparent px-0 py-1 font-serif text-2xl outline-none placeholder:text-muted/40 sm:text-3xl"
                  />
                  <ul>
                    {group.items.map((item) => (
                      <IngredientEditRow
                        key={item.key}
                        item={item}
                        onChange={(patch) =>
                          updateIngredient(setIngredientDrafts, item.key, patch)
                        }
                        onRemove={() =>
                          setIngredientDrafts((items) =>
                            items.length === 1
                              ? [blankIngredient(section)]
                              : items.filter((row) => row.key !== item.key),
                          )
                        }
                      />
                    ))}
                  </ul>
                  <button
                    type="button"
                    className="mt-3 inline-flex items-center gap-1 text-sm text-label"
                    onClick={() =>
                      setIngredientDrafts((items) =>
                        insertAfterSection(items, section, blankIngredient(section)),
                      )
                    }
                  >
                    <Plus size={14} />
                    Add ingredient
                  </button>
                </div>
              );
            })}
          </div>
          <button
            type="button"
            className="mt-4 inline-flex items-center gap-1 text-sm text-label"
            onClick={() =>
              setIngredientDrafts((items) => [
                ...items,
                blankIngredient("New section"),
              ])
            }
          >
            <Plus size={14} />
            Add section
          </button>
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="section-label">INSTRUCTIONS</h2>
          <p className="mt-2 text-sm text-muted">
            Highlight an ingredient with{" "}
            <code className="rounded bg-[#f3f1ec] px-1">
              [[exact name|display text]]
            </code>
            .
          </p>
          <div className="mt-4 space-y-6">
            {instructionGroups.map((group) => {
              const section = group.name ?? "";
              return (
                <div key={group.name ?? "main"}>
                  <input
                    value={section}
                    onChange={(event) =>
                      setInstructionDrafts((items) =>
                        renameSection(items, section, event.target.value),
                      )
                    }
                    placeholder="Section title"
                    className="mb-3 w-full rounded-lg bg-[#f3f1ec] px-3 py-2 font-serif text-2xl outline-none"
                  />
                  <ol className="space-y-3">
                    {group.items.map((item, index) => (
                      <li key={item.key} className="flex gap-2">
                        <span className="w-6 shrink-0 pt-2 font-semibold text-muted sm:w-7">
                          {index + 1}
                        </span>
                        <textarea
                          value={item.text}
                          onChange={(event) =>
                            updateInstruction(setInstructionDrafts, item.key, {
                              text: event.target.value,
                            })
                          }
                          rows={3}
                          className={`${field} resize-y text-[17px] leading-7`}
                        />
                        <button
                          type="button"
                          className="-mr-1 mt-1 p-1 text-muted hover:text-orange"
                          onClick={() =>
                            setInstructionDrafts((items) =>
                              items.length === 1
                                ? [blankInstruction(section)]
                                : items.filter((row) => row.key !== item.key),
                            )
                          }
                          aria-label="Remove step"
                        >
                          <Trash2 size={16} />
                        </button>
                      </li>
                    ))}
                  </ol>
                  <button
                    type="button"
                    className="mt-3 inline-flex items-center gap-1 text-sm text-label"
                    onClick={() =>
                      setInstructionDrafts((items) =>
                        insertAfterSection(
                          items,
                          section,
                          blankInstruction(section),
                        ),
                      )
                    }
                  >
                    <Plus size={14} />
                    Add step
                  </button>
                </div>
              );
            })}
          </div>
          <button
            type="button"
            className="mt-4 inline-flex items-center gap-1 text-sm text-label"
            onClick={() =>
              setInstructionDrafts((items) => [
                ...items,
                blankInstruction("New section"),
              ])
            }
          >
            <Plus size={14} />
            Add section
          </button>
        </section>
      </div>
    </div>
  );
}

function IngredientEditRow({
  item,
  onChange,
  onRemove,
}: {
  // The row doesn't show the section (its group heading does), and grouped
  // rows carry it as `string | null`, so it's left out here.
  item: Omit<DraftIngredient, "section">;
  onChange: (patch: Partial<DraftIngredient>) => void;
  onRemove: () => void;
}) {
  return (
    <li className="group border-b border-black/[0.06] py-3 last:border-0">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f3f1ec] text-lg">
          {ingredientEmoji(item.name)}
        </span>
        <div className="min-w-0 flex-1 text-lg leading-7">
          <div className="flex items-baseline gap-2">
            <input
              value={item.amount}
              onChange={(event) => onChange({ amount: event.target.value })}
              placeholder="—"
              className={`${inline} w-14 font-semibold`}
            />
            <input
              value={item.unit}
              onChange={(event) => onChange({ unit: event.target.value })}
              placeholder="unit"
              className={`${inline} w-24 font-semibold`}
            />
            <button
              type="button"
              className="ml-auto p-1 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100 hover:text-orange"
              onClick={onRemove}
              aria-label="Remove ingredient"
            >
              <Trash2 size={15} className="text-muted" />
            </button>
          </div>
          <input
            value={item.name}
            onChange={(event) => onChange({ name: event.target.value })}
            placeholder="Ingredient"
            className={`${inline} w-full`}
          />
          <div className="mt-0.5 flex items-baseline gap-3">
            <input
              value={item.note}
              onChange={(event) => onChange({ note: event.target.value })}
              placeholder="Note"
              className={`${inline} flex-1 text-base text-muted sm:text-[15px]`}
            />
            <label className="flex shrink-0 items-center gap-1 text-sm text-muted">
              <input
                value={item.grams}
                onChange={(event) => onChange({ grams: event.target.value })}
                placeholder="—"
                className={`${inline} w-12 text-right text-base sm:text-sm`}
              />
              <span>g</span>
            </label>
          </div>
        </div>
      </div>
    </li>
  );
}

function updateIngredient(
  setItems: Dispatch<SetStateAction<DraftIngredient[]>>,
  key: string,
  patch: Partial<DraftIngredient>,
) {
  setItems((items) =>
    items.map((item) => (item.key === key ? { ...item, ...patch } : item)),
  );
}

function updateInstruction(
  setItems: Dispatch<SetStateAction<DraftInstruction[]>>,
  key: string,
  patch: Partial<DraftInstruction>,
) {
  setItems((items) =>
    items.map((item) => (item.key === key ? { ...item, ...patch } : item)),
  );
}
