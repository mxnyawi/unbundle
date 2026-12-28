/**
 * /with/<id>: every plan that includes one subscription. Written by the
 * Worker like the plan pages (worker/pages.tsx), and the same with a script
 * as without one: nothing on it needs a tap but its links.
 */
import { checkedAgo } from "../lib/money";
import { inWords, planPath, planPrice } from "../lib/plan-page";
import { serviceFacts, serviceIds, type Bringer, type ServiceFacts, type Way } from "../lib/service-page";
import type { Indexed } from "../lib/reach";
import { groupOf } from "../lib/groups";
import { GroupIcon } from "../icons";
import { host } from "./PlanPage";
import { ServiceLinks } from "./PlansIndex";
import { Shell } from "./Shell";

const HEADING: Record<Way, string> = {
  included: "Included",
  pick: "One you can pick",
  offer: "Offers with conditions",
};
const LEAD: Partial<Record<Way, string>> = {
  pick: "These plans let you choose from a set. You get it only if you choose it.",
  offer: "Check these before you count on them. We never count them as a saving.",
};

export function ServicePage({ ix, id, today }: { ix: Indexed; id: string; today: string }) {
  const facts = serviceFacts(ix, id, today);
  if (!facts) return <NoSuchService ix={ix} />;
  const n = facts.bringers.length;
  return (
    <Shell updatedAt={ix.catalogue.updatedAt}>
      <main className="pp-main">
        <div className="pp-intro">
          <p className="pp-kind">
            {facts.name}, {n < 10 ? inWords(n) : n} UK {n === 1 ? "plan" : "plans"}
          </p>
          <h1>{facts.question}</h1>
          <p className="pp-answer">
            {facts.answer} {facts.alone}
          </p>
          <a className="primary-button pp-go" href="/check">
            Check what I pay twice
          </a>
        </div>
        {(["included", "pick", "offer"] as const).map((way) => (
          <Plans key={way} ix={ix} way={way} bringers={facts.bringers.filter((b) => b.way === way)} />
        ))}
        <Through facts={facts} />
        <Proof facts={facts} today={today} />
        <section className="pp-section" aria-labelledby="others">
          <h2 id="others">Other subscriptions</h2>
          <ServiceLinks ix={ix} ids={serviceIds(ix, today).filter((x) => x !== id)} />
        </section>
      </main>
    </Shell>
  );
}

function Plans({ ix, way, bringers }: { ix: Indexed; way: Way; bringers: readonly Bringer[] }) {
  if (bringers.length === 0) return null;
  return (
    <section className="pp-section" aria-labelledby={way}>
      <h2 id={way}>{HEADING[way]}</h2>
      {LEAD[way] && <p className="pp-lead">{LEAD[way]}</p>}
      <ul className="pp-cards">
        {bringers.map(({ plan, terms }) => (
          <li key={plan.id}>
            <a href={planPath(plan.id)}>
              <b className="pp-card-name">
                <GroupIcon group={groupOf(ix, plan.id)} small />
                {plan.name}
              </b>
              <span>{planPrice(plan).replace(/^no/, "No")}</span>
              {terms.length > 0 && <span>{terms.join(" · ")}</span>}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The long way round: a plan that brings one of the plans above. */
function Through({ facts }: { facts: ServiceFacts }) {
  if (facts.through.length === 0) return null;
  return (
    <section className="pp-section" aria-labelledby="through">
      <h2 id="through">Inside another plan</h2>
      <p className="pp-lead">These plans can bring you one of the plans above, and {facts.name} with it.</p>
      <dl className="pp-also">
        {facts.through.map(({ via, from }) => (
          <div key={via.id}>
            <dt>Through {via.name}</dt>
            <dd>
              {from.map((p) => (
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

function Proof({ facts, today }: { facts: ServiceFacts; today: string }) {
  // One page often speaks for several plans: show each sentence once.
  const said = new Map<string, { url: string; quote: string; extra: string | null; names: string[]; notes: string[]; checkedAt: string }>();
  for (const { plan, item } of facts.bringers) {
    const { sourceUrl, quote, conditionQuote, note, checkedAt } = item.result.edge;
    const key = `${sourceUrl} ${quote}`;
    const was = said.get(key) ?? { url: sourceUrl, quote, extra: conditionQuote ?? null, names: [], notes: [], checkedAt };
    was.names.push(plan.name);
    if (note && !was.notes.includes(note)) was.notes.push(note);
    said.set(key, was);
  }
  return (
    <section className="pp-section" aria-labelledby="proof">
      <h2 id="proof">In the providers' own words</h2>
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
      </ul>
    </section>
  );
}

function NoSuchService({ ix }: { ix: Indexed }) {
  return (
    <Shell updatedAt={ix.catalogue.updatedAt}>
      <main className="pp-main">
        <div className="pp-intro">
          <h1>No plan includes that today.</h1>
          <p className="pp-answer">
            An offer may have ended. <a href="/plans">See every plan we've checked</a>.
          </p>
        </div>
      </main>
    </Shell>
  );
}
