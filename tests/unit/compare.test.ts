import { describe, expect, it } from "vitest";
import wranglerConfig from "../../wrangler.jsonc?raw";
import { app, type Env } from "../../worker/index";
import { bundled } from "../../src/lib/catalogue-core";
import { compareFacts, comparePath, compareSlugOf, comparisons, PAIRS } from "../../src/lib/compare";
import { indexCatalogue } from "../../src/lib/reach";

const ORIGIN = "https://unbundle.test";
const shell = `<!doctype html><html><head><title>x</title><meta name="description" content="x" /><meta property="og:title" content="x" /><meta property="og:description" content="x" /><meta property="og:image" content="x" /><link rel="canonical" href="https://unbundle.uk/" /></head><body><div id="root"></div></body></html>`;
const env: Env = { ASSETS: { fetch: async () => new Response(shell, { headers: { "content-type": "text/html" } }) } as unknown as Fetcher };
const get = (path: string, headers: Record<string, string> = { accept: "text/html" }) => app.request(`${ORIGIN}${path}`, { headers }, env);
const ix = indexCatalogue(bundled);
const today = new Date().toISOString().slice(0, 10);
const facts = (slug: string) => compareFacts(ix, slug, today)!;
const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

describe("two plans side by side", () => {
  it("lists only plans we have, and only pairs that differ", () => {
    expect(comparisons(ix)).toHaveLength(PAIRS.length);
    for (const { slug } of comparisons(ix)) {
      const { rows, answer } = facts(slug);
      expect(rows.some((r) => JSON.stringify(r.cells[0]) !== JSON.stringify(r.cells[1])), slug).toBe(true);
      expect(answer.length, slug).toBeGreaterThan(40);
    }
  });

  it("says the difference as the catalogue has it", () => {
    const { answer, rows } = facts("monzo-perks-vs-monzo-max");
    expect(answer).toContain("Monzo Max costs £10.00 a month more than Monzo Perks.");
    expect(answer).toContain("Only Monzo Max includes breakdown cover, phone insurance and travel insurance.");
    expect(rows.find((r) => r.id === "travel-insurance")!.cells).toEqual([null, { way: "included", terms: [] }]);
    // A choice is never called an inclusion.
    expect(facts("ee-all-rounder-vs-ee-full-works").answer).not.toMatch(/include/);
    expect(facts("ee-all-rounder-vs-ee-full-works").answer).toContain("Each lets you pick one extra from a list.");
  });

  it("is written into the page, linked from the plans and in the sitemap", async () => {
    const xml = await (await get("/sitemap.xml")).text();
    const index = await (await get("/plans")).text();
    for (const { slug, title, ids } of comparisons(ix)) {
      const path = comparePath(slug);
      const res = await get(path);
      expect(res.status, slug).toBe(200);
      const html = await res.text();
      expect(html.match(/<h1/g), slug).toHaveLength(1);
      expect(html).toContain(`<title>${title} · unbundle</title>`);
      expect(html).toContain(`<link rel="canonical" href="${ORIGIN}${path}" />`);
      expect(words(html)).toContain(facts(slug).answer);
      expect(xml).toContain(`<loc>${ORIGIN}${path}</loc>`);
      expect(index).toContain(`href="${path}"`);
      for (const id of ids) expect(await (await get(`/plans/${id}`)).text()).toContain(`href="${path}"`);
    }
    expect(wranglerConfig).toContain('"/compare/*"');
  });

  it("answers an agent in Markdown, and 404 for a pair we have not checked", async () => {
    const md = await (await get("/compare/monzo-perks-vs-monzo-max", { accept: "text/markdown" })).text();
    expect(md).toContain("# Monzo Perks vs Monzo Max");
    for (const headers of [{ accept: "text/html" }, { accept: "text/markdown" }]) {
      expect((await get("/compare/monzo-max-vs-netflix", headers)).status).toBe(404);
    }
    expect(compareSlugOf("/compare")).toBeNull();
  });
});

it("tells a search engine the site's name on the front page, and nowhere else", async () => {
  const data = (html: string) => [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]!));
  const [home] = data(await (await get("/")).text());
  expect(home["@graph"][0]).toMatchObject({ "@type": "WebSite", name: "unbundle", url: `${ORIGIN}/` });
  expect(home["@graph"][1].offers.price).toBe("0");
  expect(data(await (await get("/plans")).text())[0]["@type"]).toBe("BreadcrumbList");
});
