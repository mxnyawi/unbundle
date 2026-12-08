import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ProviderKind } from "../../data/schema";
import type { Edge } from "../../data/schema";
import { bestCombos, kindOf, MAX_WISHES, newCustomerOffers, type Combo, type Purchase } from "../lib/best";
import { catalogue, ix } from "../lib/catalogue";
import { checkedAgo, formatPence, todayISO } from "../lib/money";
import { conditionsOf, nameOf, type Selection } from "../lib/reach";
import { CloseButton } from "./Sheet";

interface Props {
  selection: Selection;
  today: string;
  onToggleAnnual: (id: string) => void;
  onClose: () => void;
}

const STORAGE_KEY = "unbundle:wish:v1";
const NONE: readonly string[] = [];

/** Kinds of plan someone may not want to switch just for a perk. */
const SWITCHABLE: { kind: ProviderKind; label: string }[] = [
  { kind: "bank", label: "Bank accounts" },
  { kind: "mobile", label: "Phone plans" },
  { kind: "tv", label: "TV packages" },
];

const KIND_LABEL: Partial<Record<ProviderKind, string>> = {
  bank: "Bank account",
  mobile: "Phone plan",
  broadband: "Broadband",
  tv: "TV package",
  membership: "Membership",
  streaming: "Streaming",
};

const POPULAR = [
  "netflix",
  "disney-plus",
  "amazon-prime",
  "apple-music",
  "uber-one",
  "youtube-premium-lite",
  "tnt-sports",
  "xbox-game-pass-ultimate",
];

/** What someone can wish for: every perk, and memberships and streaming plans. */
const wishable = [
  ...catalogue.perks.map((p) => ({ id: p.id, name: p.name })),
  ...catalogue.plans
    .filter((p) => !ix.perks.has(p.id))
    .filter((p) => {
      const kind = kindOf(ix, p.id);
      return kind === "membership" || kind === "streaming";
    })
    .map((p) => ({ id: p.id, name: p.name })),
].sort((a, b) => a.name.localeCompare(b.name));

interface Saved {
  wishes: string[];
  exclude: ProviderKind[];
  useOwned: boolean;
  /** Wishes the person has no plan for now, so new-customer offers count. */
  newTo: string[];
}

function load(): Saved {
  const fallback: Saved = { wishes: [], exclude: [], useOwned: true, newTo: [] };
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<Saved> | null;
    if (!raw) return fallback;
    const known = (id: unknown): id is string => typeof id === "string" && (ix.plans.has(id) || ix.perks.has(id));
    return {
      wishes: Array.isArray(raw.wishes) ? raw.wishes.filter(known).slice(0, MAX_WISHES) : [],
      exclude: Array.isArray(raw.exclude)
        ? raw.exclude.filter((k): k is ProviderKind => SWITCHABLE.some((s) => s.kind === k))
        : [],
      useOwned: raw.useOwned !== false,
      newTo: Array.isArray(raw.newTo) ? raw.newTo.filter(known) : [],
    };
  } catch {
    return fallback;
  }
}

/** A wish list, and the cheapest plans that cover all of it. */
export function Wishlist({ selection, today, onToggleAnnual, onClose }: Props) {
  const [saved, setSaved] = useState(load);
  const { wishes, exclude, useOwned, newTo } = saved;
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Private mode: the list lasts for this visit only.
    }
  }, [saved]);

  const owned = useOwned ? selection.paid : NONE;
  const answer = useMemo(
    () =>
      bestCombos(ix, wishes, {
        today,
        owned,
        ownedAnnual: selection.annual,
        age18to24: selection.age18to24 === true,
        newTo,
        exclude,
        limit: 3,
      }),
    [wishes, today, owned, selection.annual, selection.age18to24, newTo, exclude],
  );
  const offers = useMemo(() => newCustomerOffers(ix, wishes, owned, today), [wishes, owned, today]);
  /** Wishes with a new-customer offer the person has not said applies to them. */
  const waiting = useMemo(
    () => new Map(offers.filter((o) => !newTo.includes(o.id)).map((o) => [o.id, o.offers.map((e) => e.from)])),
    [offers, newTo],
  );

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const words = q.split(/\s+/);
    return wishable
      .filter((w) => !wishes.includes(w.id) && words.every((word) => w.name.toLowerCase().includes(word)))
      .slice(0, 6);
  }, [query, wishes]);

  const full = wishes.length >= MAX_WISHES;
  const add = (id: string) => {
    if (full) return;
    setSaved((s) => ({ ...s, wishes: s.wishes.includes(id) ? s.wishes : [...s.wishes, id] }));
    setQuery("");
    setActive(0);
    input.current?.focus();
  };
  const remove = (id: string) => setSaved((s) => ({ ...s, wishes: s.wishes.filter((w) => w !== id) }));
  const toggleNew = (id: string) =>
    setSaved((s) => ({ ...s, newTo: s.newTo.includes(id) ? s.newTo.filter((x) => x !== id) : [...s.newTo, id] }));
  const toggleKind = (kind: ProviderKind) =>
    setSaved((s) => ({
      ...s,
      exclude: s.exclude.includes(kind) ? s.exclude.filter((k) => k !== kind) : [...s.exclude, kind],
    }));

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(matches.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && matches[active]) {
      e.preventDefault();
      add(matches[active].id);
    }
  };

  const suggestions = POPULAR.filter((id) => (ix.perks.has(id) || ix.plans.has(id)) && !wishes.includes(id));

  return (
    <div className="wish">
      <div className="sheet-top">
        <div>
          <h2 className="sheet-title">Find the cheapest mix</h2>
          <p className="sheet-sub">Add what you want. We find the cheapest plans that cover it.</p>
        </div>
        <CloseButton onClick={onClose} />
      </div>

      <section aria-labelledby={`${listId}-want`}>
        <h3 className="m-h" id={`${listId}-want`}>
          What you want
        </h3>
        {wishes.length > 0 && (
          <ul className="chips">
            {wishes.map((id) => (
              <li key={id}>
                <button type="button" className="chip wish-chip" aria-pressed="true" onClick={() => remove(id)}>
                  {nameOf(ix, id)}
                  <span className="visually-hidden">, remove</span>
                  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}
        <label className="visually-hidden" htmlFor={`${listId}-input`}>
          Add a subscription you want
        </label>
        <input
          ref={input}
          id={`${listId}-input`}
          className="search-input wish-input"
          type="search"
          placeholder={full ? "That's the most we can compare" : "Netflix, Railcard, Uber One…"}
          disabled={full}
          autoComplete="off"
          role="combobox"
          aria-expanded={matches.length > 0}
          aria-controls={listId}
          aria-activedescendant={matches[active] ? `${listId}-${matches[active].id}` : undefined}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
        />
        {matches.length > 0 && (
          <ul className="results wish-matches" id={listId} role="listbox" aria-label="Subscriptions">
            {matches.map((m, i) => (
              <li key={m.id} role="option" id={`${listId}-${m.id}`} aria-selected={i === active}>
                <button
                  type="button"
                  tabIndex={-1}
                  className="result"
                  data-active={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => add(m.id)}
                >
                  <span className="result-text">
                    <span className="result-name">{m.name}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {query.trim() !== "" && matches.length === 0 && <p className="empty-note">Nothing matches.</p>}
        {query.trim() === "" && suggestions.length > 0 && !full && (
          <ul className="chips wish-suggest" aria-label="Popular">
            {suggestions.map((id) => (
              <li key={id}>
                <button type="button" className="chip" onClick={() => add(id)}>
                  <span aria-hidden="true">+ </span>
                  <span className="visually-hidden">Add </span>
                  {nameOf(ix, id)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby={`${listId}-consider`}>
        <h3 className="m-h" id={`${listId}-consider`}>
          Plans you would switch
        </h3>
        <p className="wish-note wish-hint">Tap one to leave it out.</p>
        <ul className="chips">
          {SWITCHABLE.map(({ kind, label }) => (
            <li key={kind}>
              <button
                type="button"
                className="chip"
                aria-pressed={!exclude.includes(kind)}
                onClick={() => toggleKind(kind)}
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
        {selection.paid.length > 0 && (
          <label className="check">
            <input
              type="checkbox"
              checked={useOwned}
              onChange={(e) => setSaved((s) => ({ ...s, useOwned: e.target.checked }))}
            />
            Count what I already pay for
          </label>
        )}
      </section>

      {offers.length > 0 && (
        <section aria-labelledby={`${listId}-new`}>
          <h3 className="m-h" id={`${listId}-new`}>
            Offers for new customers
          </h3>
          {offers.map((o) => (
            <div key={o.id} className="wish-offer">
              <label className="check">
                <input type="checkbox" checked={newTo.includes(o.id)} onChange={() => toggleNew(o.id)} />
                I don’t have {nameOf(ix, o.id)} right now
              </label>
              {o.offers.map((e) => (
                <p key={e.from} className="wish-note">
                  {offerText(e)}
                </p>
              ))}
              {o.offers
                .filter((e) => owned.includes(e.from) && conditionsOf(e).includes("annualBilling"))
                .map((e) => (
                  <label key={e.from} className="check">
                    <input
                      type="checkbox"
                      checked={selection.annual.includes(e.from)}
                      onChange={() => onToggleAnnual(e.from)}
                    />
                    My {nameOf(ix, e.from)} is billed yearly
                  </label>
                ))}
            </div>
          ))}
        </section>
      )}

      <Answer wishes={wishes} answer={answer} waiting={waiting} />
    </div>
  );
}

function Answer({
  wishes,
  answer,
  waiting,
}: {
  wishes: string[];
  answer: ReturnType<typeof bestCombos>;
  waiting: ReadonlyMap<string, string[]>;
}) {
  if (wishes.length === 0) {
    return <p className="m-empty">Add what you want to watch, listen to or use.</p>;
  }
  return (
    <section aria-labelledby="wish-answer" aria-live="polite">
      <h3 className="m-h" id="wish-answer">
        {answer.combos.length > 1 ? "Cheapest ways" : "Cheapest way"}
      </h3>
      {answer.unreachable.length > 0 && (
        <p className="m-empty">
          No plan with a known price includes {listOf(answer.unreachable.map((id) => nameOf(ix, id)))}. Take{" "}
          {answer.unreachable.length === 1 ? "it" : "them"} off to see the rest.
        </p>
      )}
      <ol className="combos">
        {answer.combos.map((c, i) => (
          <ComboCard key={c.purchases.map((p) => p.id).join("+")} combo={c} first={i === 0} waiting={waiting} />
        ))}
      </ol>
      {answer.unpriced.length > 0 && (
        <p className="wish-note">
          {answer.unpriced.length <= 3
            ? listOf(answer.unpriced.map((u) => nameOf(ix, u.id)))
            : `${answer.unpriced
                .slice(0, 2)
                .map((u) => nameOf(ix, u.id))
                .join(", ")} and ${answer.unpriced.length - 2} more plans`}{" "}
          may also cover this, but{" "}
          {answer.unpriced.length === 1 ? "has" : "have"} no public price.
        </p>
      )}
      <p className="wish-note">Monthly prices at the cheapest tier. Check each provider’s terms before you switch.</p>
    </section>
  );
}

function ComboCard({ combo, first, waiting }: { combo: Combo; first: boolean; waiting: ReadonlyMap<string, string[]> }) {
  const extras = combo.extras.slice(0, 3).map((id) => nameOf(ix, id));
  const more = combo.extras.length - extras.length;
  return (
    <li className="combo" data-first={first}>
      <p className="combo-head">
        <span className="combo-price">{formatPence(combo.monthly)}</span> a month
        {first && <span className="combo-flag">Cheapest</span>}
      </p>
      <ul className="combo-list">
        {combo.purchases.map((p) => (
          <li key={p.id} className="combo-row">
            <div className="combo-row-top">
              <span className="combo-name">{nameOf(ix, p.id)}</span>
              <span className="combo-cost">{p.owned ? "Yours" : formatPence(p.monthly)}</span>
            </div>
            <span className="combo-meta">{metaOf(p)}</span>
            <span className="combo-gives">Gives you {listOf(givesOf(combo, p))}</span>
            {proofsOf(combo, p).map((e) => (
              <a key={e.to} className="combo-proof" href={e.sourceUrl} target="_blank" rel="noopener noreferrer">
                Proof for {nameOf(ix, e.to)}, {checkedAgo(e.checkedAt, todayISO())}
              </a>
            ))}
            {p.covers
              .filter((id) => waiting.has(id))
              .map((id) => (
                <span key={id} className="combo-hint">
                  {nameOf(ix, id)} could be free with {listOf(waiting.get(id)!.map((f) => nameOf(ix, f)))} if
                  you’re new to it
                </span>
              ))}
          </li>
        ))}
      </ul>
      {extras.length > 0 && (
        <p className="combo-extras">
          Also included: {listOf(more > 0 ? [...extras, `${more} more`] : extras)}
        </p>
      )}
    </li>
  );
}

/** "Uber One gives Disney+ Standard. Free for 12 months. …" */
function offerText(e: Edge): string {
  const head = `${nameOf(ix, e.from)} gives ${nameOf(ix, e.to)}${e.tier ? ` ${e.tier}` : ""}.`;
  return e.note ? `${head} ${e.note}` : head;
}

function metaOf(p: Purchase): string {
  const kind = kindOf(ix, p.id);
  const parts = [kind ? KIND_LABEL[kind] ?? "Plan" : "On its own"];
  if (p.owned) parts.push("you already pay for it");
  else if (p.yearly) parts.push(`billed yearly at ${formatPence(ix.plans.get(p.id)?.priceAnnual ?? p.monthly * 12)}`);
  const picks = Object.values(p.picks).flat();
  if (picks.length > 0) parts.push(`pick ${listOf(picks.map((id) => nameOf(ix, id)))} as your extra`);
  return sentence(parts.join(", "));
}

/** The claims a purchase rests on: one per wish it brings through a plan. */
function proofsOf(combo: Combo, p: Purchase): Edge[] {
  return p.covers.flatMap((id) => {
    const from = combo.sources.find((s) => s.id === id)?.from;
    const via = from ? combo.result.nodes.get(id)?.via.find((v) => v.edge.from === from && v.state === "active") : undefined;
    return via ? [via.edge] : [];
  });
}

/** The wishes this purchase covers, with the tier where it differs. */
function givesOf(combo: Combo, p: Purchase): string[] {
  return p.covers.map((id) => {
    const source = combo.sources.find((s) => s.id === id);
    return source?.tier ? `${nameOf(ix, id)} (${source.tier})` : nameOf(ix, id);
  });
}

function sentence(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function listOf(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
