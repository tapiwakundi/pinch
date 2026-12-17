import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Check, ChevronDown } from "lucide-react";
import {
  COUNTRIES,
  findCountry,
  searchCountries,
  type Country,
} from "../lib/phone";

/**
 * Closed: just the code ("+1"). Open: every country, searchable by name or code.
 * Keyboard: ↑/↓ to move, Enter to pick, Esc to close.
 *
 * The list is positioned against the nearest `relative` parent, so it can open
 * across the whole phone row.
 */
export function CountryCodePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (iso: string) => void;
}) {
  const selected = findCountry(value);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const results = useMemo(() => searchCountries(query), [query]);

  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const optionId = (c: Country) => `${listId}-${c.iso}`;

  function openList() {
    setQuery("");
    setActive(Math.max(0, COUNTRIES.findIndex((c) => c.iso === selected.iso)));
    setOpen(true);
  }

  function close() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  function choose(c: Country) {
    onChange(c.iso);
    close();
  }

  // On open: focus the search box, make sure the whole list fits on screen,
  // and centre the current country in it.
  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus({ preventScroll: true });
    panelRef.current?.scrollIntoView({ block: "nearest" });
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (list && row) {
      list.scrollTop = row.offsetTop - list.clientHeight / 2 + row.clientHeight / 2;
    }
  }, [open]);

  // Keep the highlighted row visible while moving with the keyboard or typing.
  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [open, active, results]);

  // Close when tapping anywhere else.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function onSearchKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const c = results[active];
      if (c) choose(c);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef}>
      <button
        type="button"
        ref={buttonRef}
        className="flex h-full shrink-0 items-center gap-1.5 rounded-xl bg-[#f3f1ec] py-2.5 pl-3 pr-2.5 text-sm tabular-nums hover:bg-[#ece8e0] aria-expanded:bg-[#ece8e0]"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Country code +${selected.dial} (${selected.name})`}
        onClick={() => (open ? close() : openList())}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            openList();
          }
        }}
      >
        <span className="text-xs font-semibold tracking-wide">{selected.iso}</span>
        <span>+{selected.dial}</span>
        <ChevronDown
          size={16}
          className={`text-muted transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          ref={panelRef}
          className="absolute inset-x-0 top-[calc(100%+6px)] z-30 flex flex-col overflow-hidden rounded-2xl border border-black/10 bg-white text-left shadow-[0_12px_32px_rgba(0,0,0,0.16)]"
        >
          <input
            ref={searchRef}
            className="border-b border-black/10 px-3.5 py-3 text-base outline-none sm:text-sm"
            type="search"
            placeholder="Search country or code"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onSearchKeyDown}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={
              results[active] ? optionId(results[active]) : undefined
            }
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
          <ul
            id={listId}
            ref={listRef}
            className="relative m-0 max-h-[min(300px,45vh)] list-none overflow-y-auto overscroll-contain p-1"
            role="listbox"
            aria-label="Countries"
          >
            {results.length === 0 && (
              <li className="px-2.5 py-3 text-sm text-muted">
                No countries match “{query}”
              </li>
            )}
            {results.map((c, i) => (
              <li
                key={c.iso}
                id={optionId(c)}
                data-index={i}
                role="option"
                aria-selected={c.iso === selected.iso}
                className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm aria-selected:font-semibold ${
                  i === active ? "bg-[#f3f1ec]" : ""
                }`}
                onPointerMove={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(c)}
              >
                <span className="min-w-0 flex-1 truncate">{c.name}</span>
                <span className="tabular-nums text-muted">+{c.dial}</span>
                <span className="inline-flex w-3.5 text-orange">
                  {c.iso === selected.iso && <Check size={14} />}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
