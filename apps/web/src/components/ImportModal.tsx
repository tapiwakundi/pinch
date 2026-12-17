import { useRef, useState } from "react";
import { Check, Link2, LoaderCircle, X } from "lucide-react";
import { PageBlockedError, api } from "../lib/api";
import {
  MIN_PASTED_CHARS,
  readPastedPage,
  type PastedPage,
} from "../lib/pasted-page";
import type { Recipe } from "../lib/types";

type Props = {
  open: boolean;
  onClose: () => void;
  onImported: (recipe: Recipe) => void;
};

/** A page the person pasted, already boiled down to the recipe part. */
type Pasted = { page: PastedPage; characters: number };

/** The select-all and copy keys, on devices that have a keyboard. */
function copyShortcut() {
  if (navigator.maxTouchPoints > 0) return "";
  if (/Mac/.test(navigator.platform)) return " (⌘A, then ⌘C)";
  return " (Ctrl+A, then Ctrl+C)";
}

export function ImportModal({ open, onClose, onImported }: Props) {
  const [url, setUrl] = useState("");
  // Many recipe sites block the importer, so a copied page works as well as a link.
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState<Pasted | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const pasteBox = useRef<HTMLTextAreaElement>(null);

  if (!open) return null;

  function handlePaste(event: React.ClipboardEvent<HTMLTextAreaElement>) {
    const text = event.clipboardData.getData("text/plain");
    if (!text) return;
    // A whole page is far too much text for the box. Read it now and show a summary instead.
    event.preventDefault();
    setPasted({ page: readPastedPage(text), characters: text.length });
    setError(null);
  }

  /** The pasted page, including one typed or dropped into the box without a paste. */
  function pastedPage() {
    if (pasted) return pasted.page;
    const typed = pasteBox.current?.value ?? "";
    return typed.trim() ? readPastedPage(typed) : null;
  }

  async function handleImport(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const page = pasting ? pastedPage() : null;
    if (pasting && !page) {
      setError("Paste the recipe page first.");
      return;
    }
    if (page && page.text.length < MIN_PASTED_CHARS) {
      setError(
        "That doesn’t look like a whole recipe page. Copy the entire page and paste it again.",
      );
      return;
    }

    setLoading(true);
    try {
      const recipe = await api.importRecipe({
        url: url.trim() || undefined,
        page: page ?? undefined,
      });
      setUrl("");
      setPasting(false);
      setPasted(null);
      setBlocked(false);
      onImported(recipe);
    } catch (err) {
      if (err instanceof PageBlockedError) {
        setBlocked(true);
        setPasting(true);
      } else {
        setError(err instanceof Error ? err.message : "Could not import recipe");
      }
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 sm:items-center sm:p-4">
      <div className="card max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-b-none p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:max-h-full sm:rounded-b-2xl sm:p-6">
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
            aria-label="Close"
            className="-mr-1 rounded-full p-2 text-muted hover:bg-cream"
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
              aria-label="Recipe link"
              className="w-full bg-transparent text-base outline-none sm:text-sm"
              type="url"
              required={!pasting}
            />
          </div>

          {pasting ? (
            <div className="space-y-2 rounded-xl bg-[#f3f1ec] p-3 text-sm">
              <p className="font-semibold">
                {blocked
                  ? "That site blocks Pinch from opening the link. Paste the page instead:"
                  : "Paste the recipe page:"}
              </p>
              <ol className="list-decimal space-y-0.5 pl-5 text-muted">
                <li>Open the recipe in your browser.</li>
                <li>Select the whole page and copy it{copyShortcut()}.</li>
                <li>Paste it in the box below.</li>
              </ol>
              {pasted ? (
                <div className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2">
                  <span className="flex items-center gap-2">
                    <Check size={16} className="text-label" />
                    Page pasted ({pasted.characters.toLocaleString()} characters)
                  </span>
                  <button
                    type="button"
                    onClick={() => setPasted(null)}
                    className="text-label hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <textarea
                  ref={pasteBox}
                  onPaste={handlePaste}
                  placeholder="Paste the page here"
                  aria-label="Recipe page"
                  rows={3}
                  className="w-full resize-none rounded-lg bg-white px-3 py-2 text-base outline-none sm:text-sm"
                />
              )}
              <p className="text-xs text-muted">
                The page’s source (View Source, then copy all) works too, and keeps the photo.
              </p>
            </div>
          ) : null}

          {error ? <p className="text-sm text-orange">{error}</p> : null}
          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-orange px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {loading ? <LoaderCircle size={16} className="animate-spin" /> : null}
            Import recipe
          </button>
        </form>

        <div className="mt-3 flex flex-col items-center gap-1 text-sm text-label">
          <button
            type="button"
            onClick={() => {
              setPasting(!pasting);
              setBlocked(false);
              setError(null);
            }}
            disabled={loading}
            className="hover:underline"
          >
            {pasting ? "Use just the link" : "Link not working? Paste the page instead"}
          </button>
          <button
            type="button"
            onClick={handleSample}
            disabled={loading}
            className="hover:underline"
          >
            Or add the sample red velvet cake
          </button>
        </div>
      </div>
    </div>
  );
}
