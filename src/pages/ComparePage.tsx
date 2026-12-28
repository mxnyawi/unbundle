/**
 * /compare/<one>-vs-<other>: two plans side by side. Written by the Worker
 * like the plan pages (worker/pages.tsx), and the same with a script as
 * without one.
 */
import { GroupIcon } from "../icons";
import { compareFacts, comparePath, comparisons, type Cell } from "../lib/compare";
import { checkedAgo } from "../lib/money";
import { COMMON, planPath, planPrice } from "../lib/plan-page";
import type { Indexed } from "../lib/reach";
import { serviceIds, servicePath } from "../lib/service-page";
import { NoSuchPage } from "./NoSuchPage";
import { Shell } from "./Shell";

const WAY = { included: "Included", pick: "You can pick it", offer: "Offer" } as const;
const COVER: ReadonlySet<string> = new Set(["breakdown-cover", "phone-insurance", "travel-insurance"]);

export function ComparePage({ ix, slug, today }: { ix: Indexed; slug: string; today: string }) {
  const facts = compareFacts(ix, slug, today);
  if (!facts) return <NoSuchPage updatedAt={ix.catalogue.updatedAt} />;
  const { plans, rows } = facts;
  const pages = new Set(serviceIds(ix, today));
  const sameCover = rows.some((r) => COMMON[r.id] && COVER.has(r.id) && r.cells[0] && r.cells[1]);
  return (
    <Shell updatedAt={ix.catalogue.updatedAt}>
      <main className="pp-main">
        <div className="pp-intro">
          <p className="pp-kind">
            <GroupIcon group={plans[0].group} small />
            Two plans side by side
          </p>
          <h1>{facts.title}</h1>
          <p className="pp-answer">{facts.answer}</p>
          <a className="primary-button pp-go" href="/check">
            Check what I pay twice
          </a>
        </div>
        <section className="pp-section" aria-labelledby="inside">
          <h2 id="inside">What each one brings</h2>
          <table className="pp-vs">
            <thead>
              <tr>
                <td />
                {plans.map((f) => (
                  <th key={f.plan.id} scope="col">
                    <a href={planPath(f.plan.id)}>{f.plan.name}</a>
                    <span>{planPrice(f.plan).replace(/^no/, "No")}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <th scope="row">{pages.has(r.id) ? <a href={servicePath(r.id)}>{r.name}</a> : r.name}</th>
                  {r.cells.map((c, n) => (
                    <Way key={plans[n]!.plan.id} cell={c} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {sameCover && <p className="pp-lead pp-after">Cover with the same name can differ. Read both policies before you choose.</p>}
        </section>
        <section className="pp-section" aria-labelledby="proof">
          <h2 id="proof">Where this comes from</h2>
          <p className="pp-lead">Each plan has a page with the provider's own words for everything above.</p>
          <ul className="pp-links">
            {plans.map((f) => (
              <li key={f.plan.id}>
                <a className="pp-link" href={planPath(f.plan.id)}>
                  {f.plan.name}, price {checkedAgo(f.plan.checkedAt, today)}
                </a>
              </li>
            ))}
          </ul>
        </section>
        <section className="pp-section" aria-labelledby="others">
          <h2 id="others">Other comparisons</h2>
          <CompareLinks ix={ix} but={slug} />
        </section>
      </main>
    </Shell>
  );
}

function Way({ cell }: { cell: Cell | null }) {
  if (!cell) return <td className="pp-vs-no">No</td>;
  return (
    <td>
      <b>{WAY[cell.way]}</b>
      {cell.terms.length > 0 && <span>{cell.terms.join(", ")}</span>}
    </td>
  );
}

/** The comparisons there are: all of them, or those with one plan. */
export function CompareLinks({ ix, withPlan, but }: { ix: Indexed; withPlan?: string; but?: string }) {
  return (
    <ul className="pp-links">
      {comparisons(ix, withPlan)
        .filter((c) => c.slug !== but)
        .map((c) => (
          <li key={c.slug}>
            <a className="pp-link" href={comparePath(c.slug)}>
              {c.title}
            </a>
          </li>
        ))}
    </ul>
  );
}
