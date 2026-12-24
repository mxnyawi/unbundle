/**
 * The phone layout. A drawn graph cannot fit a narrow screen without lines
 * crossing chips and text, so on phones the same reach result is shown as
 * short trees: the plans you pay for, then what you get twice, then what
 * each plan includes, with its chains nested under it. Every connector is
 * local to its card and never crosses another.
 */
import type { CSSProperties } from "react";
import { cancelUrlOf, ix } from "../lib/catalogue";
import { GROUPS, groupOf, type GroupId } from "../lib/groups";
import { formatPence } from "../lib/money";
import { nameOf, type ReachResult } from "../lib/reach";
import { paidPerks, routesTo, sourceCards, subscriptions, type Item } from "../lib/tree";
import type { Columns } from "../graph/layout";
import { GroupIcon, Tick } from "../icons";

interface Props {
  result: ReachResult;
  paid: readonly string[];
  columns: Columns;
  showAgeToggle: boolean;
  age18to24: boolean;
  onToggle: (id: string) => void;
  onDetails: (id: string) => void;
  onSearch: () => void;
  onAge: (on: boolean) => void;
}

/** Every subscription you can pay for on its own, one tap each (Netflix, Uber One). */
const SUBSCRIPTIONS = subscriptions(ix);

function planPrice(id: string, result: ReachResult): string {
  const plan = ix.plans.get(id);
  // Billed yearly: show the yearly price the saving is worked out from.
  const paying = result.nodes.get(id)?.monthlyPrice;
  if (plan?.priceAnnual != null && paying != null && paying !== plan.priceMonthly) return `${formatPence(plan.priceAnnual)} a year`;
  if (plan?.priceMonthly != null) return `${formatPence(plan.priceMonthly)} a month`;
  if (plan?.priceAnnual != null) return `${formatPence(plan.priceAnnual)} a year`;
  return "";
}

/** Rows stagger as their connectors draw; past the sixth they arrive together. */
const stagger = (i: number): CSSProperties => ({ ["--i" as string]: Math.min(i, 6) });

/** Rows an item takes, itself and everything nested under it, so stagger follows reading order. */
const rowsIn = (item: Item): number =>
  1 + (item.kind === "choice" ? item.options : item.children).reduce((n, c) => n + rowsIn(c), 0);

export function PhoneView(props: Props) {
  const { result, paid, columns } = props;
  const paidSet = new Set(paid);

  /** Subscriptions are the ones you can pay for on their own, plus any less usual plan you have added. */
  const idsIn = (group: GroupId) => {
    const plans = columns.pay.filter((id) => groupOf(ix, id) === group);
    return group === "own" ? [...new Set([...SUBSCRIPTIONS, ...plans])] : plans;
  };

  const cards = sourceCards(ix, result, paid);
  const alsoPaid = paidPerks(ix, paid).filter((id) => !result.nodes.get(id)?.overlap);

  return (
    <div className="phone">
      <section className="picker" aria-labelledby="picker-title">
        <h2 id="picker-title" className="m-h">
          You pay for
        </h2>
        {GROUPS.map((g) => (
          <div key={g.id} className="picker-group">
            <h3 className="picker-label">
              <GroupIcon group={g.id} small />
              {g.label}
            </h3>
            <ul className="chips">
              {idsIn(g.id).map((id) => (
                <li key={id}>
                  <button
                    type="button"
                    className="chip"
                    data-group={g.id}
                    aria-pressed={paidSet.has(id)}
                    onClick={() => props.onToggle(id)}
                  >
                    <Tick />
                    {nameOf(ix, id)}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <button type="button" className="add-plan" onClick={props.onSearch}>
          <span aria-hidden="true">+</span> Add another plan
        </button>
      </section>

      {paid.length === 0 && <p className="m-empty">Your free perks and doubles show up here.</p>}

      {result.overlaps.length > 0 && (
        <section aria-labelledby="twice-title" id="paid-twice">
          <h2 id="twice-title" className="m-h">
            {result.overlaps.every((n) => n.paid) ? "Paid twice" : "You get these twice"}
          </h2>
          {result.overlaps.map((n) => (
            <article key={n.id} className="m-card" data-hot="true">
              <button type="button" className="m-card-head" onClick={() => props.onDetails(n.id)}>
                <span className="m-card-name">{n.name}</span>
                <span className="badge">×{n.count}</span>
                {n.saving > 0 && <span className="m-card-meta tabular">{formatPence(n.saving)} a month</span>}
                <Chevron />
              </button>
              <ul className="m-tree">
                {routesTo(result, n.id).map((r, i) => (
                  <li key={r.from ?? "you"} className="m-row" data-applies="true" data-hot="true" style={stagger(i)}>
                    <span className="m-elbow" aria-hidden="true" />
                    <span className="m-row-text">
                      <span className="m-row-name">{r.from ? nameOf(ix, r.from) : "You pay for it yourself"}</span>
                      {r.through && <span className="m-row-note">Through {nameOf(ix, r.through)}</span>}
                    </span>
                  </li>
                ))}
              </ul>
              {n.paid && cancelUrlOf(n.id) && (
                <a className="cancel-link" href={cancelUrlOf(n.id)!} target="_blank" rel="noopener noreferrer">
                  How to cancel<span className="visually-hidden"> {n.name}</span>
                </a>
              )}
            </article>
          ))}
        </section>
      )}

      {cards.length > 0 && (
        <section aria-labelledby="free-title">
          <h2 id="free-title" className="m-h">
            Free with your plans
          </h2>
          {cards.map((card) => (
            <article key={card.id} className="m-card">
              <button type="button" className="m-card-head" onClick={() => props.onDetails(card.id)}>
                <span className="m-card-name">{nameOf(ix, card.id)}</span>
                <span className="m-card-meta tabular">{planPrice(card.id, result)}</span>
                <Chevron />
              </button>
              {card.items.length > 0 ? (
                <Tree items={card.items} start={0} {...props} />
              ) : (
                <p className="m-row-note m-card-none">Nothing we track is included.</p>
              )}
            </article>
          ))}
        </section>
      )}

      {alsoPaid.length > 0 && (
        <section aria-labelledby="also-title">
          <h2 id="also-title" className="m-h">
            You also pay for
          </h2>
          <article className="m-card">
            <ul className="m-list">
              {alsoPaid.map((id) => (
                <li key={id} className="m-list-row">
                  <button type="button" className="m-row-name link-button" onClick={() => props.onDetails(id)}>
                    {nameOf(ix, id)}
                  </button>
                  <PayToggle id={id} on onToggle={props.onToggle} />
                </li>
              ))}
            </ul>
          </article>
        </section>
      )}

      {props.showAgeToggle && paid.length > 0 && (
        <label className="check m-age">
          <input type="checkbox" checked={props.age18to24} onChange={(e) => props.onAge(e.target.checked)} />
          I'm aged 18 to 24
        </label>
      )}
    </div>
  );
}

function Tree({ items, start, ...props }: Props & { items: Item[]; start: number }) {
  let i = start;
  return (
    <ul className="m-tree">
      {items.map((item) => {
        const row = i;
        i += rowsIn(item);
        if (item.kind === "choice") {
          return (
            <li key={item.key} className="m-row" data-applies={item.applies} data-dashed="true" style={stagger(row)}>
              <span className="m-elbow" aria-hidden="true" />
              <div className="m-row-line">
                <span className="m-row-text m-choice">{item.label}</span>
              </div>
              <Tree {...props} items={item.options} start={row + 1} />
            </li>
          );
        }
        const b = item;
        const node = props.result.nodes.get(b.id);
        const hot = b.applies && b.edge.state !== "trial" && node?.overlap === true;
        return (
          <li
            key={b.edge.index}
            className="m-row"
            data-applies={b.applies}
            data-hot={hot}
            data-dashed={b.edge.edge.kind !== "included"}
            style={stagger(row)}
          >
            <span className="m-elbow" aria-hidden="true" />
            <div className="m-row-line">
              <button type="button" className="m-row-text" onClick={() => props.onDetails(b.id)}>
                <span className="m-row-name">
                  {nameOf(ix, b.id)}
                  {hot && node && <span className="badge">×{node.count}</span>}
                </span>
                {b.note && <span className="m-row-note">{b.note}</span>}
              </button>
              {b.applies && <PayToggle id={b.id} on={node?.paid === true} onToggle={props.onToggle} />}
            </div>
            {b.children.length > 0 && <Tree {...props} items={b.children} start={row + 1} />}
          </li>
        );
      })}
    </ul>
  );
}

function PayToggle({ id, on, onToggle }: { id: string; on: boolean; onToggle: (id: string) => void }) {
  return (
    <button type="button" className="pay-toggle" aria-pressed={on} onClick={() => onToggle(id)}>
      {on && (
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="m2.5 6.5 2.5 2.5 4.5-6" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      I pay too
      <span className="visually-hidden"> for {nameOf(ix, id)}</span>
    </button>
  );
}

function Chevron() {
  return (
    <svg className="m-chevron" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
