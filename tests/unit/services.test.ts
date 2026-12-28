import { describe, expect, it } from "vitest";
import indexHtml from "../../index.html?raw";
import wranglerConfig from "../../wrangler.jsonc?raw";
import { bundled } from "../../src/lib/catalogue-core";
import { todayISO } from "../../src/lib/money";
import { planFacts } from "../../src/lib/plan-page";
import { indexCatalogue, isLive, nameOf } from "../../src/lib/reach";
import { serviceFacts, serviceIdOf, serviceIds, servicePath } from "../../src/lib/service-page";
import worker, { app, movedTo, type Env } from "../../worker/index";

const ORIGIN = "https://unbundle.uk";
const ix = indexCatalogue(bundled);
const today = todayISO();
const env = { ASSETS: { fetch: async () => new Response(indexHtml, { headers: { "content-type": "text/html" } }) } } as unknown as Env;
const get = (path: string, headers: Record<string, string> = { accept: "text/html" }) => app.request(`${ORIGIN}${path}`, { headers }, env);
const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const words = (html: string) => decode(html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
const facts = (id: string) => serviceFacts(ix, id, today)!;

describe("what a subscription's page says", () => {
  it("names every plan that brings it, and agrees with each plan's own page", () => {
    for (const id of serviceIds(ix, today)) {
      const f = facts(id);
      const from = new Set(bundled.edges.filter((e) => e.to === id && isLive(e, today)).map((e) => e.from));
      expect(new Set(f.bringers.map((b) => b.plan.id)), id).toEqual(from);
      for (const b of f.bringers) {
        const state = planFacts(ix, b.plan.id, today)!.items.find((i) => i.id === id)!.result.state;
        expect(b.way === "included", `${b.plan.id} ${id}`).toBe(state === "active");
      }
    }
  });

  it("never lets a choice or a trial read as included", () => {
    expect(facts("netflix").answer).toMatch(/^Netflix comes with .* It is one of the extras you can pick with /);
    expect(facts("audible").answer).toMatch(/^Audible is an offer with conditions on /);
    expect(facts("audible").bringers.every((b) => b.way === "offer" && b.terms.some((t) => t.startsWith("Free for")))).toBe(true);
  });

  it("writes names and lists as a person would", () => {
    expect(facts("greggs-treat").answer).toBe("Greggs treats come with Monzo Perks and Monzo Max.");
    expect(facts("discovery-plus").answer).toMatch(/^discovery\+ comes with /);
    expect(facts("travel-insurance").answer).toMatch(/^Travel insurance comes with .* and \w+ more\.$/);
    expect(facts("uber-one").question).toBe("Which UK bank accounts include Uber One?");
    expect(facts("netflix").alone).toBe("On its own, Netflix Standard with adverts is £7.99 a month.");
    expect(facts("audible").alone).toBeNull();
  });

  it("finds the plan inside another plan", () => {
    const through = facts("apple-music").through.map((t) => [t.via.id, t.from.map((p) => p.id)]);
    expect(through).toContainEqual(["apple-one", expect.arrayContaining(["ee-full-works"])]);
  });

  it("reads a subscription from its path and no other", () => {
    for (const id of serviceIds(ix, today)) expect(serviceIdOf(servicePath(id))).toBe(id);
    for (const path of ["/with", "/with/", "/plans/netflix", "/with/a/b"]) expect(serviceIdOf(path)).toBeNull();
  });
});

describe("the subscription pages the Worker writes", () => {
  it("answers in the page itself, with the proof, for every one", async () => {
    for (const id of serviceIds(ix, today)) {
      const res = await get(servicePath(id));
      expect(res.status, id).toBe(200);
      const html = await res.text();
      const text = words(html);
      const f = facts(id);
      expect(html.match(/<h1/g), id).toHaveLength(1);
      expect(text, id).toContain(f.question);
      expect(text, id).toContain(f.answer);
      expect(html, id).toContain(`<link rel="canonical" href="${ORIGIN}${servicePath(id)}" />`);
      expect(html, id).not.toContain('content="noindex"');
      for (const { plan, item } of f.bringers) {
        expect(html, id).toContain(`href="/plans/${plan.id}"`);
        expect(text, id).toContain(item.result.edge.quote.replace(/\s+/g, " "));
      }
    }
  });

  it("gives each its own title and description", async () => {
    const pages = await Promise.all(serviceIds(ix, today).map(async (id) => (await get(servicePath(id))).text()));
    const titles = pages.map((h) => h.match(/<title>([^<]*)</)![1]!);
    expect(new Set(titles).size).toBe(titles.length);
    expect(titles).toContain("Which UK plans include Netflix? · unbundle");
    for (const h of pages) expect(decode(h.match(/<meta name="description" content="([^"]*)"/)![1]!).length).toBeLessThanOrEqual(160);
  });

  it("is linked from the index and from each plan, and listed in the sitemap", async () => {
    const index = await (await get("/plans")).text();
    const xml = await (await get("/sitemap.xml")).text();
    for (const id of serviceIds(ix, today)) {
      expect(index).toContain(`href="${servicePath(id)}"`);
      expect(xml).toContain(`<loc>${ORIGIN}${servicePath(id)}</loc>`);
    }
    expect(await (await get("/plans/ee-full-works")).text()).toContain('href="/with/netflix"');
    expect(wranglerConfig).toContain('"/with/*"');
  });

  it("answers an agent in Markdown", async () => {
    const res = await get("/with/netflix", { accept: "text/markdown" });
    expect(res.headers.get("content-type")).toContain("text/markdown");
    const text = await res.text();
    expect(text).toContain("# Which UK plans include Netflix?");
    for (const b of facts("netflix").bringers) expect(text).toContain(nameOf(ix, b.plan.id));
    expect((await get("/with/nothing", { accept: "text/markdown" })).status).toBe(404);
  });
});

describe("what a search engine must not list", () => {
  it("answers a mistyped address with a page and a real 404", async () => {
    for (const path of ["/nonsense-page", "/with/nothing", "/plans/nothing", "/with"]) {
      const res = await get(path);
      expect(res.status, path).toBe(404);
      const html = await res.text();
      expect(html, path).toContain('<meta name="robots" content="noindex" />');
      expect(html, path).not.toContain('rel="canonical"');
      expect(html.match(/<h1/g), path).toHaveLength(1);
    }
    expect(wranglerConfig).toContain('"not_found_handling": "none"');
  });

  it("gives a program a short answer instead", async () => {
    for (const path of ["/api/nothing", "/.well-known/nothing"]) {
      const res = await get(path);
      expect(res.status, path).toBe(404);
      expect(res.headers.get("content-type"), path).toContain("application/json");
    }
    expect((await get("/missing.png", { accept: "image/png" })).headers.get("content-type")).toContain("application/json");
  });

  it("keeps the data log out", async () => {
    const res = await get("/status");
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<meta name="robots" content="noindex" />');
    expect(html).not.toContain('rel="canonical"');
    expect(await (await get("/sitemap.xml")).text()).not.toContain("/status<");
  });

  it("sends www and plain http to the one address, and leaves previews alone", async () => {
    const to = (u: string) => movedTo(new URL(u));
    expect(to("http://unbundle.uk/with/netflix?a=1")).toBe("https://unbundle.uk/with/netflix?a=1");
    expect(to("https://www.unbundle.uk/")).toBe("https://unbundle.uk/");
    expect(to("http://www.unbundle.uk/plans")).toBe("https://unbundle.uk/plans");
    for (const u of ["https://unbundle.uk/", "http://localhost:5173/", "https://x-unbundle.example.workers.dev/"]) expect(to(u)).toBeNull();
    const res = await worker.fetch!(new Request("http://unbundle.uk/plans") as never, env, {} as never);
    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("https://unbundle.uk/plans");
  });
});
