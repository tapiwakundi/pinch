import { useState } from "react";
import { Link2, LoaderCircle, X } from "lucide-react";
import { api } from "../lib/api";
import type { Recipe } from "../lib/types";

type Props = {
  open: boolean;
  remaining: number;
  onClose: () => void;
  onImported: (recipe: Recipe) => void;
};

export function ImportModal({ open, remaining, onClose, onImported }: Props) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  async function handleImport(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const recipe = await api.importRecipe(url.trim());
      setUrl("");
      onImported(recipe);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import recipe");
    } finally {
      setLoading(false);
    }
  }

  async function handleSample() {
    setError(null);
    setLoading(true);
    try {
      const recipe = await api.addSample();
      onImported(recipe);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add sample");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div className="card w-full max-w-lg p-6">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="font-serif text-2xl">Add a recipe</h2>
            <p className="mt-1 text-sm text-muted">
              Paste a recipe link. OpenAI will pull out the ingredients and steps.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-muted hover:bg-cream"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleImport} className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl bg-[#f3f1ec] px-3 py-2">
            <Link2 size={16} className="text-muted" />
            <input
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://www.allrecipes.com/..."
              className="w-full bg-transparent text-sm outline-none"
              type="url"
              required
            />
          </div>
          {error ? <p className="text-sm text-orange">{error}</p> : null}
          <button
            type="submit"
            disabled={loading || remaining <= 0}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-orange px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {loading ? <LoaderCircle size={16} className="animate-spin" /> : null}
            {remaining <= 0 ? "No imports remaining" : "Import recipe"}
          </button>
        </form>

        <button
          type="button"
          onClick={handleSample}
          disabled={loading}
          className="mt-3 w-full text-center text-sm text-label hover:underline"
        >
          Or add the sample red velvet cake
        </button>
      </div>
    </div>
  );
}
