import { describe, expect, it } from "vitest";
import indexHtml from "../../index.html?raw";
import wranglerConfig from "../../wrangler.jsonc?raw";
import { app, type Env } from "../../worker/index";
import { bundled } from "../../src/lib/catalogue-core";
import { alsoWith, edgesOf, gist, list, planFacts, planIdOf, planPath, planPrice } from "../../src/lib/plan-page";
import { indexCatalogue, nameOf } from "../../src/lib/reach";

const env: Env = { ASSETS: { fetch: async () => new Response(indexHtml, { headers: { "content-type": "text/html" } }) } as unknown as Fetcher };
const ORIGIN = "https://unbundle.test";
const get = (path: string, headers: Record<string, string> = {}) => app.request(`${ORIGIN}${path}`, { headers }, env);
const ix = indexCatalogue(bundled);
const today = new Date().toISOString().slice(0, 10);
const facts = (id: string) => planFacts(ix, id, today)!;
/** The words a reader sees: tags dropped, entities read. */
const words = (html: string) =>
  html
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");

describe("what a plan's page says", () => {
  it("names every live inclusion of every plan, once, and nothing else", () => {
    for (const plan of bundled.plans) {
      const f = facts(plan.id);
      expect(f.items.map((i) => i.id).sort(), plan.id).toEqual(edgesOf(ix, plan.id, today).map((e) => e.to).sort());
      expect(f.question).toBe(`What does ${plan.name} include?`);
      expect(f.answer, plan.id).toContain(plan.name);
      expect(f.answer, plan.id).toMatch(/\.$/);
      expect(f.answer, plan.id).not.toMatch(/undefined|null|\s\s| \./);
    }
  });

  it("says includes only for what is plainly included", () => {
    for (const plan of bundled.plans) {
      const kinds = new Set(edgesOf(ix, plan.id, today).map((e) => e.kind));
      const { answer } = facts(plan.id);
      if (!kinds.has("included") && !kinds.has("conditional")) expect(answer, plan.id).not.toContain("includes");
      if (kinds.has("pickOne")) expect(answer, plan.id).toContain("lets you pick");
      if (kinds.has("trial")) expect(answer, plan.id).toMatch(/free for (up to|a limited)/);
    }
  });

  it("never lets a trial or an unmet condition be a double", () => {
    for (const plan of bundled.plans) {
      for (const i of facts(plan.id).items) {
        if (i.counts) expect(["included", "pickOne", "conditional"], plan.id).toContain(i.result.edge.kind);
        if (i.result.edge.kind === "trial") expect(i.counts, plan.id).toBe(false);
      }
    }
  });

  it("claims a plan beats its own price only when everything in it is included and priced", () => {
    for (const plan of bundled.plans) {
      const { ahead, items, alone } = facts(plan.id);
      if (ahead == null) continue;
      expect(plan.priceMonthly, plan.id).toBeGreaterThan(0);
      expect(items.every((i) => i.result.state === "active"), plan.id).toBe(true);
      expect(ahead, plan.id).toBe(alone.includedValue - plan.priceMonthly!);
    }
  });

  it("lists other plans that bring the same thing, never the plan itself", () => {
    const others = alsoWith(ix, "netflix", "sky-ultimate-tv", today).map((p) => p.id);
    expect(others).toContain("sky-essential-tv");
    expect(others).not.toContain("sky-ultimate-tv");
    expect(new Set(others).size).toBe(others.length);
  });

  it("writes lists, prices and gists as a person would", () => {
    expect(list(["a"])).toBe("a");
    expect(list(["a", "b", "c"])).toBe("a, b and c");
    expect(list(["a", "b"], "or")).toBe("a or b");
    expect(planPrice({ priceMonthly: 499, priceAnnual: 4999 })).toBe("£4.99 a month, or £49.99 a year");
    expect(planPrice({ priceMonthly: null, priceAnnual: null })).toBe("no public price");
    expect(gist(edgesOf(ix, "ee-full-works", today))).toBe("Pick 1 of 5");
    expect(gist([])).toBe("Nothing found yet");
  });

  it("reads a plan from its path and no other", () => {
    for (const plan of bundled.plans) expect(planIdOf(planPath(plan.id))).toBe(plan.id);
    expect(planIdOf("/plans")).toBe("");
    expect(planIdOf("/plans/")).toBe("");
    for (const path of ["/", "/check", "/plansx", "/plans/a/b"]) expect(planIdOf(path)).toBeNull();
  });
});

describe("the plan pages the Worker writes", () => {
  it("answers in the page itself, for every plan", async () => {
    for (const plan of bundled.plans) {
      const res = await get(planPath(plan.id));
      expect(res.status, plan.id).toBe(200);
      const html = await res.text();
      const text = words(html);
      const f = facts(plan.id);
      expect(html.match(/<h1/g), plan.id).toHaveLength(1);
      expect(text, plan.id).toContain(f.question);
      expect(text, plan.id).toContain(f.answer);
      for (const e of edgesOf(ix, plan.id, today)) {
        expect(text, plan.id).toContain(nameOf(ix, e.to));
        // The proof is on the page, not behind a tap.
        expect(text, plan.id).toContain(e.quote.replace(/\s+/g, " "));
        expect(html, plan.id).toContain(`href="${e.sourceUrl.replace(/&/g, "&amp;")}"`);
      }
    }
  });

  it("gives each page its own title, address, description and breadcrumb", async () => {
    const html = await (await get("/plans/sky-ultimate-tv")).text();
    expect(html).toContain("<title>What does Sky Ultimate TV include? · unbundle</title>");
    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}/plans/sky-ultimate-tv" />`);
    expect(html.match(/rel="canonical"/g)).toHaveLength(1);
    const description = html.match(/<meta name="description" content="([^"]*)"/)![1]!;
    expect(description).toContain("Sky Ultimate TV includes Netflix");
    expect(description.length).toBeLessThanOrEqual(160);
    const crumbs = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1]!);
    expect(crumbs.itemListElement.map((c: { item: string }) => c.item)).toEqual([`${ORIGIN}/plans`, `${ORIGIN}/plans/sky-ultimate-tv`]);
  });

  it("links every plan from the index", async () => {
    const res = await get("/plans");
    expect(res.status).toBe(200);
    const html = await res.text();
    for (const plan of bundled.plans) expect(html).toContain(`href="${planPath(plan.id)}"`);
  });

  it("says so, with a 404, when there is no such plan", async () => {
    const res = await get("/plans/no-such-plan");
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(words(html)).toContain("We don't have that plan.");
    expect(html).toContain('<meta name="robots" content="noindex" />');
    expect(html).not.toContain('rel="canonical"');
    // Nothing from the address is written into the page.
    expect(await (await get("/plans/%3Cimg%20src=x%3E")).text()).not.toContain("<img");
  });

  it("answers an agent in Markdown", async () => {
    const res = await get("/plans/monzo-max", { accept: "text/markdown" });
    expect(res.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
    expect(res.headers.get("vary")).toBe("Accept");
    const md = await res.text();
    expect(md).toContain("# What does Monzo Max include?");
    expect(md).toContain(facts("monzo-max").answer);
    expect((await get("/plans/no-such-plan", { accept: "text/markdown" })).status).toBe(404);
  });

  it("is in the sitemap, and served by the Worker rather than the asset store", async () => {
    const xml = await (await get("/sitemap.xml")).text();
    for (const plan of bundled.plans) expect(xml).toContain(`<loc>${ORIGIN}${planPath(plan.id)}</loc>`);
    for (const path of ["/plans", "/plans/*"]) expect(wranglerConfig).toContain(`"${path}"`);
  });
});
