/** /plans: every plan in the catalogue, by kind, each leading to its own page. */
import { useState } from "react";
import { GROUPS, groupOf, type GroupId } from "../lib/groups";
import { edgesOf, gist, planPath, planPrice } from "../lib/plan-page";
import { nameOf, type Indexed } from "../lib/reach";
import { serviceIds, servicePath } from "../lib/service-page";
import { GroupIcon, SearchIcon } from "../icons";
import { CompareLinks } from "./ComparePage";
import { Shell } from "./Shell";

const HEADING: Record<GroupId, string> = {
  tv: "TV and broadband",
  bank: "Bank accounts and cards",
  phone: "Phone plans",
  own: "Subscriptions and memberships",
};

export function ServiceLinks({ ix, ids }: { ix: Indexed; ids: readonly string[] }) {
  return (
    <ul className="pp-links">
      {ids.map((id) => (
        <li key={id}>
          <a className="pp-link" href={servicePath(id)}>
            {nameOf(ix, id)}
          </a>
        </li>
      ))}
    </ul>
  );
}

const plain = (s: string) => s.toLowerCase().normalize("NFKD");

export function PlansIndex({ ix, today }: { ix: Indexed; today: string }) {
  const [query, setQuery] = useState("");
  const words = plain(query).split(/\s+/).filter(Boolean);
  const all = ix.catalogue.plans.map((plan) => {
    const edges = edgesOf(ix, plan.id, today);
    const names = [...new Set(edges.map((e) => nameOf(ix, e.to)))];
    const provider = ix.catalogue.providers.find((p) => p.id === plan.providerId)?.name ?? "";
    return { plan, edges, names, group: groupOf(ix, plan.id), text: plain(`${plan.name} ${provider} ${names.join(" ")}`) };
  });
  const found = all.filter((p) => words.every((w) => p.text.includes(w)));

  return (
    <Shell updatedAt={ix.catalogue.updatedAt}>
      <main className="pp-main">
        <div className="pp-intro">
          <h1>What does your plan include?</h1>
          <p className="pp-answer">{all.length} UK plans, each with everything inside it and the provider's own words to prove it.</p>
          <label className="pp-find">
            <SearchIcon />
            <span className="visually-hidden">Find a plan or a subscription</span>
            <input
              id="find-plan"
              type="search"
              placeholder="Try Sky, Monzo or Netflix"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery((e.target as unknown as { value: string }).value)}
            />
          </label>
          <p className="visually-hidden" role="status">
            {words.length > 0 ? `${found.length} ${found.length === 1 ? "plan" : "plans"} found` : ""}
          </p>
        </div>
        {found.length === 0 && (
          <p className="pp-none">
            Nothing matches "{query.trim()}".{" "}
            <button type="button" className="text-button" onClick={() => setQuery("")}>
              Show every plan
            </button>
          </p>
        )}
        {GROUPS.map((g) => {
          const here = found.filter((p) => p.group === g.id);
          if (here.length === 0) return null;
          return (
            <section key={g.id} className="pp-section" aria-labelledby={`kind-${g.id}`}>
              <h2 id={`kind-${g.id}`}>
                <GroupIcon group={g.id} />
                {HEADING[g.id]}
              </h2>
              <ul className="pp-cards">
                {here.map(({ plan, edges, names }) => (
                  <li key={plan.id}>
                    <a href={planPath(plan.id)}>
                      <b>{plan.name}</b>
                      <span>{[gist(edges), planPrice(plan)].join(" · ")}</span>
                      <span>{names.join(", ")}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {words.length === 0 && (
          <section className="pp-section" aria-labelledby="side-by-side">
            <h2 id="side-by-side">Two plans side by side</h2>
            <CompareLinks ix={ix} />
          </section>
        )}
        {words.length === 0 && (
          <section className="pp-section" aria-labelledby="by-subscription">
            <h2 id="by-subscription">Start from a subscription</h2>
            <p className="pp-lead">See every plan that includes the one you want.</p>
            <ServiceLinks ix={ix} ids={serviceIds(ix, today)} />
          </section>
        )}
      </main>
    </Shell>
  );
}
