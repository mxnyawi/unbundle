/**
 * The plan pages as HTML. The rest of the site is a tool and draws itself in
 * the browser; these are pages people search for, so the Worker writes them
 * out in full from the live catalogue. The browser then draws the same
 * components over the top (src/App.tsx), and they answer taps.
 */
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { encodeSelection } from "../src/lib/state";
import { planFacts, planPath } from "../src/lib/plan-page";
import type { Indexed } from "../src/lib/reach";
import { PlanPage } from "../src/pages/PlanPage";
import { NoSuchPage } from "../src/pages/NoSuchPage";
import { PlansIndex } from "../src/pages/PlansIndex";
import { ServicePage } from "../src/pages/ServicePage";
import { serviceFacts, servicePath } from "../src/lib/service-page";
import { compareFacts, comparePath } from "../src/lib/compare";
import { ComparePage } from "../src/pages/ComparePage";

export interface Written {
  status: 200 | 404;
  title: string;
  description: string;
  /** Paths on this site. A page that is not there has no canonical address. */
  canonical: string | null;
  image: string;
  body: string;
  /** Where the page sits, for a search result's breadcrumb. */
  crumbs: { name: string; path: string }[];
}

const DESCRIPTION_MAX = 160;
/** Whole words only, for a search result's snippet. */
function snippet(text: string): string {
  if (text.length <= DESCRIPTION_MAX) return text;
  return `${text.slice(0, DESCRIPTION_MAX - 1).replace(/[\s,]+\S*$/, "")}…`;
}

const write = (page: ReactElement) => renderToStaticMarkup(page);

export function plansPage(ix: Indexed, today: string): Written {
  return {
    status: 200,
    title: "What does your plan include? · unbundle",
    description: `${ix.catalogue.plans.length} UK bank accounts, phone, TV and broadband plans, and the subscriptions each one includes, with proof.`,
    canonical: "/plans",
    image: "/og-default.png",
    body: write(<PlansIndex ix={ix} today={today} />),
    crumbs: [{ name: "All plans", path: "/plans" }],
  };
}

export function planPage(ix: Indexed, id: string, today: string): Written {
  const facts = planFacts(ix, id, today);
  const body = write(<PlanPage ix={ix} id={id} today={today} />);
  if (!facts) {
    return { ...missing, title: "We don't have that plan · unbundle", description: "It may have changed its name or been withdrawn.", body };
  }
  return {
    status: 200,
    title: `${facts.question} · unbundle`,
    description: snippet(`${facts.answer} See the proof, and check you don't pay twice.`),
    canonical: planPath(id),
    image: `/og/${encodeSelection({ paid: [id], annual: [] })}.png`,
    body,
    crumbs: [
      { name: "All plans", path: "/plans" },
      { name: facts.plan.name, path: planPath(id) },
    ],
  };
}

export function servicePage(ix: Indexed, id: string, today: string): Written {
  const facts = serviceFacts(ix, id, today);
  const body = write(<ServicePage ix={ix} id={id} today={today} />);
  if (!facts) {
    return { ...missing, title: "No plan includes that today · unbundle", description: "An offer may have ended.", body };
  }
  return {
    status: 200,
    title: `${facts.question} · unbundle`,
    description: snippet(`${facts.answer} See the proof, and check you don't pay twice.`),
    canonical: servicePath(id),
    image: "/og-default.png",
    body,
    crumbs: [
      { name: "All plans", path: "/plans" },
      { name: facts.name, path: servicePath(id) },
    ],
  };
}

export function comparePage(ix: Indexed, slug: string, today: string): Written {
  const facts = compareFacts(ix, slug, today);
  if (!facts) return noSuchPage(ix);
  return {
    status: 200,
    title: `${facts.title} · unbundle`,
    description: snippet(`${facts.answer} See both side by side.`),
    canonical: comparePath(slug),
    image: "/og-default.png",
    body: write(<ComparePage ix={ix} slug={slug} today={today} />),
    crumbs: [
      { name: "All plans", path: "/plans" },
      { name: facts.title, path: comparePath(slug) },
    ],
  };
}

const missing = { status: 404, canonical: null, image: "/og-default.png", crumbs: [] } satisfies Partial<Written>;

/** An address with nothing at it: a real 404, so a search engine never takes it for another front page. */
export function noSuchPage(ix: Indexed): Written {
  return {
    ...missing,
    title: "There's nothing here · unbundle",
    description: "The address may be mistyped.",
    body: write(<NoSuchPage updatedAt={ix.catalogue.updatedAt} />),
  };
}

/** schema.org data in a script tag. It is data, so the content policy has nothing to allow. */
const asData = (value: unknown) => `<script type="application/ld+json">${JSON.stringify(value).replace(/</g, "\\u003c")}</script>`;

/** The front page: the site's name, which a search result shows, and that the tool is free. */
export function siteFacts(origin: string): string {
  return asData({
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", name: "unbundle", alternateName: ["unbundle UK", "unbundle.uk"], url: `${origin}/`, inLanguage: "en-GB" },
      {
        "@type": "WebApplication",
        name: "unbundle",
        url: `${origin}/`,
        description: "See the subscriptions your UK bank, phone and TV plans already include, and where you pay twice.",
        applicationCategory: "FinanceApplication",
        operatingSystem: "Any",
        offers: { "@type": "Offer", price: "0", priceCurrency: "GBP" },
      },
    ],
  });
}

/** schema.org's breadcrumb list. */
export function breadcrumbs(crumbs: Written["crumbs"], origin: string): string {
  if (crumbs.length === 0) return "";
  return asData({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: `${origin}${c.path}` })),
  });
}
