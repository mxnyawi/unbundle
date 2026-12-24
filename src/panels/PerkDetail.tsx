import { useEffect, useRef } from "react";
import { dependentsOf, type EdgeResult, isLive, nameOf, type ReachResult, type Selection } from "../lib/reach";
import { cancelUrlOf, ix, providerName } from "../lib/catalogue";
import { checkedAgo, formatPence } from "../lib/money";
import { CloseButton } from "./Sheet";
import { planPath } from "../lib/plan-page";
import { edgeStatus } from "./text";

interface Props {
  id: string;
  result: ReachResult;
  selection: Selection;
  today: string;
  onTogglePaid: (id: string) => void;
  onToggleAnnual: (id: string) => void;
  onOpen: (id: string) => void;
  onClose: () => void;
}

/** One item in the centre, every plan that can include it around it, your status on each. */
export function PerkDetail({ id, result, selection, today, onTogglePaid, onToggleAnnual, onOpen, onClose }: Props) {
  // Opening another item inside the sheet replaces the control that had
  // focus, so move focus to the new title instead of losing it to the page.
  const title = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else title.current?.focus();
  }, [id]);

  const node = result.nodes.get(id);
  if (!node) return null;
  const plan = ix.plans.get(id);
  const perk = ix.perks.get(id);
  const RANK = { active: 0, option: 1, trial: 2, blocked: 3, off: 4 } as const;
  // Yours first, then what could be yours.
  const incoming = (ix.incoming.get(id) ?? [])
    .map((i) => result.edges[i]!)
    .sort((a, b) => RANK[a.state] - RANK[b.state]);
  const yours = incoming.filter((r) => r.state !== "off");
  // An offer that has ended is no way to get it.
  const others = incoming.filter((r) => r.state === "off" && isLive(r.edge, today));
  const outgoing = (ix.outgoing.get(id) ?? []).map((i) => result.edges[i]!);
  const dependents = dependentsOf(result, ix, id);
  const annual = selection.annual.includes(id);
  const price = node.monthlyPrice ?? (plan ? plan.priceMonthly : perk?.directPriceMonthly) ?? null;
  const cancelUrl = cancelUrlOf(id);
  const sourceUrl = plan?.sourceUrl ?? perk?.sourceUrl ?? null;
  const checked = plan?.checkedAt ?? perk?.checkedAt ?? null;

  // One plan that brings this item: its status, the provider's own words, and the page they are on.
  const sourceCard = (r: EdgeResult) => {
    const counted = r.state === "active" || r.state === "option";
    return (
      <li key={r.index} className="source-card" data-state={r.state} data-hot={counted && node.overlap}>
        <button type="button" className="source-name link-button" onClick={() => onOpen(r.edge.from)}>
          {nameOf(ix, r.edge.from)}
        </button>
        <span className="source-status">
          {edgeStatus(r)}
          {r.edge.tier ? ` · ${r.edge.tier}` : ""}
        </span>
        {r.edge.note && <span className="source-status">{r.edge.note}</span>}
        <q className="source-quote">{r.edge.quote}</q>
        {r.edge.conditionQuote && <q className="source-quote">{r.edge.conditionQuote}</q>}
        <a className="source-proof" href={r.edge.sourceUrl} target="_blank" rel="noopener noreferrer">
          Proof, {checkedAgo(r.edge.checkedAt, today)}
        </a>
      </li>
    );
  };

  const headline = node.overlap
    ? `You have it ${times(node.count)}.`
    : node.paid
      ? "You pay for this."
      : node.via.some((v) => v.state === "active")
        ? "Included in a plan you pay for."
        : node.via.some((v) => v.state === "option")
          ? "One you could pick in your plan."
          : node.via.some((v) => v.state === "trial")
            ? "A trial or offer, not counted."
            : plan
          ? "Not one of yours yet."
          : "You don't have this yet.";

  // Said beside the cancel button, where it matters.
  const ends = dependents.length > 0 && (
    <p className="dependents">
      Paying for {node.name} yourself also gives you {dependents.map((d) => nameOf(ix, d.edge.to)).join(", ")}. Cancelling
      it ends that too.
    </p>
  );

  return (
    <>
      <div className="sheet-top">
        <div>
          <h2 className="sheet-title" ref={title} tabIndex={-1}>{node.name}</h2>
          <p className="sheet-sub">{headline}</p>
        </div>
        <CloseButton onClick={onClose} />
      </div>

      {incoming.length > 0 && (
        <div className="hub" aria-hidden="true">
          <span className="hub-line" />
          <span className="hub-circle" data-overlap={node.overlap}>
            <span className="hub-count tabular">×{node.count}</span>
            {price != null && <span className="hub-price tabular">{formatPence(price)}/mo</span>}
          </span>
          <span className="hub-line" />
        </div>
      )}

      {node.overlap && node.paid && (
        <section className="sheet-save" aria-label="What you could save">
          <p className="sheet-saving">
            <span className="sheet-saving-label">Cancel your own and save</span>
            <span className="sheet-saving-value tabular">
              {node.saving > 0
                ? `${formatPence(node.savingYearly)} a year`
                : node.monthlyPrice == null
                  ? "Price not known"
                  : "Depends on your pick"}
            </span>
          </p>
          {cancelUrl && (
            <a className="primary-button" href={cancelUrl} target="_blank" rel="noopener noreferrer">
              Show me how to cancel
            </a>
          )}
          {ends}
        </section>
      )}
      {!(node.overlap && node.paid) && ends}

      {(yours.length > 0 || (node.paid && incoming.length > 0)) && (
        <section aria-label="Where you get it">
          <ul className="sources">
            {yours.map(sourceCard)}
            {node.paid && (
              <li className="source-card" data-state="paid" data-hot={node.overlap}>
                <span className="source-name">You pay for it yourself</span>
                <span className="source-status">{price != null ? `${formatPence(price)} a month` : "Paid directly"}</span>
              </li>
            )}
          </ul>
        </section>
      )}

      {others.length > 0 && (
        // Every plan that could bring it: the answer when you have none of
        // them, and out of the way of the cancel button when you do.
        <details key={id} className="others" open={yours.length === 0 && !node.paid}>
          <summary>
            {others.length} {yours.length > 0 || node.paid ? "other " : ""}
            {others.length === 1 ? "plan" : "plans"} can include it
          </summary>
          <ul className="sources">{others.map(sourceCard)}</ul>
        </details>
      )}

      {outgoing.length > 0 && (
        <section aria-label="What it includes">
          <h3 className="col-title">Includes</h3>
          {plan && <a className="sheet-page" href={planPath(id)}>See its own page</a>}
          <ul className="sources">
            {outgoing.map((r) => (
              <li key={r.index} className="source-card" data-state={r.state === "off" ? "off" : r.state}>
                <button
                  type="button"
                  className="source-name link-button"
                  onClick={() => onOpen(r.edge.to)}
                >
                  {nameOf(ix, r.edge.to)}
                </button>
                <span className="source-status">
                  {r.state === "off" ? inclusionLabel(r.edge.kind, r.edge.duration) : edgeStatus(r)}
                  {r.edge.tier ? ` · ${r.edge.tier}` : ""}
                </span>
                <a className="source-proof" href={r.edge.sourceUrl} target="_blank" rel="noopener noreferrer">
                  Proof, {checkedAgo(r.edge.checkedAt, today)}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="sheet-actions">
        <label className="check">
          <input type="checkbox" checked={node.paid} onChange={() => onTogglePaid(id)} />
          {plan ? "I pay for this plan" : "I pay for this myself"}
        </label>
        {plan && plan.priceAnnual != null && node.paid && (
          <label className="check">
            <input type="checkbox" checked={annual} onChange={() => onToggleAnnual(id)} />
            I pay yearly ({formatPence(plan.priceAnnual)} a year)
          </label>
        )}
      </div>

      <div className="sheet-actions">
        <button type="button" className="secondary-button" onClick={onClose}>
          {node.overlap && node.paid ? "Keep it" : "Done"}
        </button>
      </div>

      <p className="fine">
        {plan ? providerName(id) + ". " : ""}
        {sourceUrl ? (
          <>
            Price from{" "}
            <a href={sourceUrl} target="_blank" rel="noopener noreferrer">
              the provider's page
            </a>
            , {checkedAgo(checked, today)}.{" "}
          </>
        ) : null}
        Check the provider's terms before you cancel anything. unbundle is not affiliated with any provider.
      </p>
    </>
  );
}

function times(n: number): string {
  return n === 2 ? "twice" : n === 3 ? "three times" : `${n} times`;
}

function inclusionLabel(kind: string, duration?: string): string {
  if (kind === "pickOne") return "Pick one of a set";
  if (kind === "trial") return `Free for ${duration ?? "a while"}`;
  if (kind === "conditional") return "Conditions apply";
  return "Included";
}
