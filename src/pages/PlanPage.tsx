/**
 * /plans/<id>: what one plan includes. The Worker writes this page from the
 * live catalogue (worker/pages.tsx), so it can be read with no script; the
 * browser then draws the same page and makes it answer taps. Everything it
 * needs comes in as props, because the Worker has no page to read it from.
 */
import { useMemo, useState } from "react";
import { checkedAgo, formatPence } from "../lib/money";
import { headlineOf, type Headline } from "../lib/headline";
import { ownSelection, saveSelection } from "../lib/mine";
import { alsoWith, edgesOf, gist, inWords, planFacts, planPath, planPrice, type PlanFacts, type PlanItem } from "../lib/plan-page";
import { serviceIds, servicePath } from "../lib/service-page";
import { comparisons } from "../lib/compare";
import { nameOf, reach, type Indexed, type ReachResult } from "../lib/reach";
import { GroupIcon, Tick } from "../icons";
import { Rolling, RollingNumber } from "../panels/RollingNumber";
import { edgeStatus } from "../panels/text";
import { CompareLinks } from "./ComparePage";
import { Shell } from "./Shell";

interface Props {
  ix: Indexed;
  id: string;
  today: string;
}

export function PlanPage({ ix, id, today }: Props) {
  const facts = useMemo(() => planFacts(ix, id, today), [ix, id, today]);
  if (!facts) return <NoSuchPlan ix={ix} />;
  return (
    <Shell updatedAt={ix.catalogue.updatedAt}>
      <Plan ix={ix} facts={facts} today={today} />
    </Shell>
  );
}

function Plan({ ix, facts, today }: { ix: Indexed; facts: PlanFacts; today: string }) {
  const { plan, items } = facts;
  const [own] = useState(ownSelection);
  const mine = own.paid.includes(plan.id);
  // If this is one of your plans, start from what you already told us you pay for.
  const [too, setToo] = useState<readonly string[]>(() => (mine ? items.filter((i) => i.counts && own.paid.includes(i.id)).map((i) => i.id) : []));
  const result = useMemo(() => reach(ix, { paid: [plan.id, ...too], annual: own.annual }, today), [ix, plan.id, too, own.annual, today]);
  const toggle = (id: string) => setToo((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));

  /** This plan, and what you said you pay for on this page, join your saved list. */
  const keep = () => {
    const here = new Set(items.filter((i) => i.counts).map((i) => i.id));
    const paid = [...new Set([...own.paid.filter((x) => !(mine && here.has(x))), plan.id, ...too])];
    saveSelection({ ...own, paid });
  };

  return (
    <main className="pp-main">
      <div className="pp-intro">
        <p className="pp-kind">
          <GroupIcon group={facts.group} small />
          {facts.kind}
          {facts.provider ? ` from ${facts.provider.name}` : ""}
        </p>
        <h1>{facts.question}</h1>
        <p className="pp-answer">{facts.answer}</p>
      </div>

      <section className="pp-open" aria-label={`Inside ${plan.name}`}>
        <Answer facts={facts} result={result} mine={mine} onKeep={keep} />
        {items.length > 0 && (
          <div className="pp-inside">
            <Lines items={items} too={too} />
            <ul className="pp-items">
              {items.map((i) => (
                <Item key={i.result.index} ix={ix} item={i} paid={too.includes(i.id)} onToggle={() => toggle(i.id)} />
              ))}
            </ul>
          </div>
        )}
      </section>

      <Proof facts={facts} today={today} />
      <Elsewhere ix={ix} facts={facts} today={today} />
      <Siblings ix={ix} facts={facts} today={today} />
      {comparisons(ix, plan.id).length > 0 && (
        <section className="pp-section" aria-labelledby="versus">
          <h2 id="versus">Side by side</h2>
          <CompareLinks ix={ix} withPlan={plan.id} />
        </section>
      )}
    </main>
  );
}

/** What to know next to "a month at least": that it beats the plan's own price, or that some of it could not be priced. */
function beside(facts: PlanFacts): string {
  if (facts.ahead != null) return `${formatPence(facts.ahead)} more than the plan costs.`;
  const unpriced = facts.items.filter((i) => i.result.state === "active" && i.price == null).length;
  if (unpriced === 0) return "It's all inside this plan.";
  return unpriced === 1 ? "One more has no public price." : `${capital(inWords(unpriced))} more have no public price.`;
}

/** What the plan's one figure means, in two short lines. */
function caption(facts: PlanFacts, headline: Headline) {
  const choice = facts.items.some((i) => i.result.state === "option");
  const say = (first: string, then: string) => (
    <>
      <b>{first}</b> {then}
    </>
  );
  switch (headline.kind) {
    case "twice":
      return say("a month you'd pay twice.", `That's ${formatPence(headline.yearly)} a year you could save.`);
    case "included":
      if (choice) return say("a month at least, on its own.", "That's the dearest one you can pick.");
      return say(facts.items.length === 1 ? "a month at least, on its own." : "a month at least, on their own.", beside(facts));
    case "count":
      return headline.count === 1
        ? say("thing included.", "It has no public price of its own.")
        : say("things included.", "None has a public price of its own.");
    case "empty":
      return facts.items.length === 1
        ? say("offer, with conditions.", "We never count it as a saving.")
        : say("offers, with conditions.", "We never count them as savings.");
  }
}

/** The plan itself, with the one figure that matters. Its height never changes, so a tap moves nothing under your finger. */
function Answer({ facts, result, mine, onKeep }: { facts: PlanFacts; result: ReachResult; mine: boolean; onKeep: () => void }) {
  const { plan, items } = facts;
  const headline = headlineOf(result);
  return (
    <div className="pp-plan" data-group={facts.group}>
      <p className="pp-plan-name">{plan.name}</p>
      <p className="pp-plan-price">
        {planPrice(plan).replace(/^no/, "No")}
        {plan.note && plan.note !== facts.kind ? `. ${plan.note}` : ""}
      </p>
      <div className="pp-figure" data-kind={headline.kind} aria-live="polite">
        {/* One number throughout, so it rolls on from whatever it last said. */}
        {headline.kind === "twice" || headline.kind === "included" ? (
          <RollingNumber pence={headline.pence} className="pp-number" />
        ) : (
          <Rolling text={String(headline.kind === "count" ? headline.count : items.length)} className="pp-number" />
        )}
        <p>{caption(facts, headline)}</p>
      </div>
      <a className="primary-button" href="/check" onClick={onKeep}>
        {mine ? "Update my plans" : "Add to my plans"}
      </a>
    </div>
  );
}

/**
 * The plan's lines to what is inside it. Every row is the same height, so row
 * i sits at i + ½ of n and the curves need no measuring: they are right in the
 * Worker's HTML, before any script runs.
 */
function Lines({ items, too }: { items: readonly PlanItem[]; too: readonly string[] }) {
  const n = items.length;
  return (
    <svg className="pp-lines" viewBox={`0 0 100 ${n}`} preserveAspectRatio="none" aria-hidden="true">
      {items.map((i, at) => (
        <path
          key={i.result.index}
          d={`M0 ${n / 2}C50 ${n / 2} 50 ${at + 0.5} 100 ${at + 0.5}`}
          data-sure={i.result.state === "active"}
          data-twice={too.includes(i.id)}
        />
      ))}
    </svg>
  );
}

function Item({ ix, item, paid, onToggle }: { ix: Indexed; item: PlanItem; paid: boolean; onToggle: () => void }) {
  const { edge } = item.result;
  const cancel = ix.plans.get(item.id)?.cancelUrl ?? ix.perks.get(item.id)?.cancelUrl ?? null;
  // A subscription is priced at its cheapest tier, which may not be the one in the plan.
  const price = item.price == null ? "" : `${ix.perks.has(item.id) ? "from " : ""}${formatPence(item.price)}`;
  const brings = item.brings.length > 0 ? `Brings ${item.brings.join(", ")}` : "";
  const status = item.result.state === "active" ? "" : edgeStatus(item.result);
  return (
    <li className="pp-item" data-sure={item.result.state === "active"} data-twice={paid}>
      <div className="pp-item-card">
        <div className="pp-item-text">
          <p className="pp-item-name"><a href={ix.plans.has(item.id) ? planPath(item.id) : servicePath(item.id)}>{item.name}</a></p>
          {/* Both texts share one place, and the one not in use is unseen, so a tap cannot change the row's height. */}
          <div className="pp-item-sub">
            <p data-on={!paid}>
              {[status, edge.tier, brings].filter(Boolean).join(" · ") || "Included"}
              {price && (
                <span className="pp-item-from">
                  {" "}
                  · <span className="pp-nowrap">{price}</span>
                </span>
              )}
            </p>
            {item.counts && (
              <p data-on={paid} data-nosnippet="">
                You pay twice.
                {cancel && (
                  <>
                    {" "}
                    <a className="pp-nowrap" href={cancel} target="_blank" rel="noopener noreferrer">
                      How to cancel<span className="visually-hidden"> {item.name}</span>
                    </a>
                  </>
                )}
              </p>
            )}
          </div>
        </div>
        {price && <span className="pp-item-price tabular">{price}</span>}
        {item.counts && (
          <button type="button" className="pay-toggle" aria-label={`I pay too for ${item.name}`} aria-pressed={paid} onClick={onToggle}>
            <Tick />I pay too
          </button>
        )}
      </div>
    </li>
  );
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const possessive = (name: string) => (name.endsWith("s") ? `${name}'` : `${name}'s`);
export const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");

/** The provider's own words for the price and for everything inside. */
function Proof({ facts, today }: { facts: PlanFacts; today: string }) {
  const { plan, items } = facts;
  // Providers often name everything in one sentence: show each sentence once.
  const said = new Map<string, { url: string; quote: string; extra: string | null; names: string[]; notes: string[]; checkedAt: string }>();
  for (const { name, result } of items) {
    const { sourceUrl, quote, conditionQuote, note, checkedAt } = result.edge;
    const key = `${sourceUrl} ${quote}`;
    const was = said.get(key) ?? { url: sourceUrl, quote, extra: conditionQuote ?? null, names: [], notes: [], checkedAt };
    was.names.push(name);
    if (note && !was.notes.includes(note)) was.notes.push(note);
    said.set(key, was);
  }
  return (
    <section className="pp-section" aria-labelledby="proof">
      <h2 id="proof">In {possessive(facts.provider?.name ?? "the provider")} own words</h2>
      <ul className="pp-proof">
        {[...said.values()].map((s) => (
          <li key={s.url + s.quote}>
            <h3>{s.names.join(", ")}</h3>
            <q>{s.quote}</q>
            {s.extra && <q>{s.extra}</q>}
            {s.notes.map((n) => (
              <p key={n}>{n}</p>
            ))}
            <a href={s.url} target="_blank" rel="noopener noreferrer">
              {host(s.url)}, {checkedAgo(s.checkedAt, today)}
            </a>
          </li>
        ))}
        {plan.quote && (
          <li>
            <h3>The price</h3>
            <q>{plan.quote}</q>
            <a href={plan.sourceUrl} target="_blank" rel="noopener noreferrer">
              {host(plan.sourceUrl)}, {checkedAgo(plan.checkedAt, today)}
            </a>
          </li>
        )}
      </ul>
    </section>
  );
}

/** The other plans that bring the same things: where a second double hides. */
function Elsewhere({ ix, facts, today }: { ix: Indexed; facts: PlanFacts; today: string }) {
  const rows = facts.items.map((i) => ({ i, plans: alsoWith(ix, i.id, facts.plan.id, today) })).filter((r) => r.plans.length > 0);
  if (rows.length === 0) return null;
  const pages = new Set(serviceIds(ix, today));
  return (
    <section className="pp-section" aria-labelledby="also">
      <h2 id="also">Other plans that include these</h2>
      <p className="pp-lead">Have one of them as well? You could be getting the same thing twice.</p>
      <dl className="pp-also">
        {rows.map(({ i, plans }) => (
          <div key={i.result.index}>
            <dt>{pages.has(i.id) ? <a href={servicePath(i.id)}>{i.name}</a> : i.name}</dt>
            <dd>
              {plans.map((p) => (
                <a key={p.id} className="pp-link" href={planPath(p.id)}>
                  {p.name}
                </a>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Siblings({ ix, facts, today }: { ix: Indexed; facts: PlanFacts; today: string }) {
  if (facts.siblings.length === 0 || !facts.provider) return null;
  return (
    <section className="pp-section" aria-labelledby="more">
      <h2 id="more">More from {facts.provider.name}</h2>
      <ul className="pp-cards">
        {facts.siblings.map((p) => {
          const edges = edgesOf(ix, p.id, today);
          return (
            <li key={p.id}>
              <a href={planPath(p.id)}>
                <b>{p.name}</b>
                <span>{[gist(edges), planPrice(p)].join(" · ")}</span>
                <span>{[...new Set(edges.map((e) => nameOf(ix, e.to)))].join(", ")}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function NoSuchPlan({ ix }: { ix: Indexed }) {
  return (
    <Shell updatedAt={ix.catalogue.updatedAt}>
      <main className="pp-main">
        <div className="pp-intro">
          <h1>We don't have that plan.</h1>
          <p className="pp-answer">
            It may have changed its name or been withdrawn. <a href="/plans">See every plan we've checked</a>.
          </p>
        </div>
      </main>
    </Shell>
  );
}
