import { useEffect, useId, useMemo, useRef, useState } from "react";
import { catalogue, ix, providerName } from "../lib/catalogue";
import { formatPence } from "../lib/money";
import { CloseButton } from "./Sheet";

interface Props {
  paid: ReadonlySet<string>;
  onPick: (id: string) => void;
  onClose: () => void;
}

interface Item {
  id: string;
  name: string;
  meta: string;
  haystack: string;
}

const items: Item[] = [
  ...catalogue.plans.map((p) => {
    const provider = providerName(p.id);
    const price =
      p.priceMonthly != null
        ? `${formatPence(p.priceMonthly)} a month`
        : p.priceAnnual != null
          ? `${formatPence(p.priceAnnual)} a year`
          : "";
    return {
      id: p.id,
      name: p.name,
      meta: [provider !== p.name ? provider : "", price, p.note ?? ""].filter(Boolean).join(" · "),
      haystack: `${p.name} ${provider}`.toLowerCase(),
    };
  }),
  ...catalogue.perks
    .filter((p) => !ix.plans.has(p.id))
    .map((p) => ({
      id: p.id,
      name: p.name,
      meta: p.directPriceMonthly != null ? `${formatPence(p.directPriceMonthly)} a month on its own` : "Perk",
      haystack: p.name.toLowerCase(),
    })),
].sort((a, b) => a.name.localeCompare(b.name));

/** Type-ahead over every plan and perk. Picking one marks it as paid for. */
export function Search({ paid, onPick, onClose }: Props) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const list = useRef<HTMLUListElement>(null);
  // New words, new list: start it from the top, not wherever the last one was scrolled.
  useEffect(() => {
    list.current?.scrollTo({ top: 0 });
  }, [query]);

  // Arrow keys can move past the visible rows: keep the chosen one in view.
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    const words = q.split(/\s+/);
    return items
      .filter((it) => words.every((w) => it.haystack.includes(w)))
      .sort((a, b) => Number(!a.haystack.startsWith(q)) - Number(!b.haystack.startsWith(q)));
  }, [query]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && results[active]) {
      e.preventDefault();
      onPick(results[active].id);
    }
  };

  return (
    <div className="search">
      <div className="sheet-top">
        <h2 className="sheet-title">Add what you pay for</h2>
        <CloseButton onClick={onClose} />
      </div>
      <label className="visually-hidden" htmlFor={`${listId}-input`}>
        Search plans and subscriptions
      </label>
      <input
        id={`${listId}-input`}
        className="search-input"
        type="search"
        placeholder="Bank, phone, TV, streaming…"
        autoComplete="off"
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        aria-activedescendant={results[active] ? `${listId}-${results[active].id}` : undefined}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
      />
      <ul ref={list} className="results" id={listId} role="listbox" aria-label="Plans and subscriptions">
        {results.map((it, i) => (
          <li key={it.id} role="option" id={`${listId}-${it.id}`} aria-selected={i === active}>
            <button
              type="button"
              tabIndex={-1}
              className="result"
              data-active={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => onPick(it.id)}
            >
              <span className="result-text">
                <span className="result-name">{it.name}</span>
                {it.meta && <span className="result-meta">{it.meta}</span>}
              </span>
              {paid.has(it.id) && <span className="result-tick">Yours</span>}
            </button>
          </li>
        ))}
        {results.length === 0 && <li className="empty-note">Nothing matches. Suggest it on GitHub.</li>}
      </ul>
    </div>
  );
}
