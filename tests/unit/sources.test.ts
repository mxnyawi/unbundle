import { describe, expect, it } from "vitest";
import { checkSource, MAX_FAILURES, pageText, quotesMissing, sourcesOf } from "../../worker/sources";
import { fixture } from "./fixture";

const html = (body: string) =>
  new Response(`<html><head><script>var x = "hidden";</script></head><body>${body}</body></html>`, {
    headers: { "content-type": "text/html; charset=utf-8" },
  });

describe("freshness check", () => {
  it("reads visible text only and normalises it", () => {
    const text = pageText("<p>Includes&nbsp;<b>Disney+</b>  Standard &amp; more</p><script>nope</script>");
    expect(text).toBe("includes disney+ standard & more");
  });

  it("matches quotes across curly quotes, case and stitched fragments", () => {
    const text = pageText("<p>It’s included with Perks. Later on, you get a Railcard every year.</p>");
    expect(quotesMissing(text, ["it's INCLUDED with perks"])).toEqual([]);
    expect(quotesMissing(text, ["It's included with Perks ... a Railcard every year"])).toEqual([]);
    expect(quotesMissing(text, ["Netflix is included"])).toEqual(["Netflix is included"]);
  });

  it("groups every quote by source page", () => {
    const sources = sourcesOf(fixture);
    expect(sources).toHaveLength(1);
    expect(sources[0]!.quotes).toContain("monzo-perks includes uber-one");
  });

  it("flags a page whose quote disappeared", async () => {
    const source = { url: "https://example.com/a", quotes: ["Uber One is included"] };
    const ok = await checkSource(source, null, "t1", async () => html("<p>Uber One is included.</p>"));
    expect(ok.state).toBe("ok");
    const gone = await checkSource(source, ok, "t2", async () => html("<p>Something else now.</p>"));
    expect(gone.state).toBe("quote-missing");
    expect(gone.missingQuotes).toEqual(["Uber One is included"]);
  });

  it("notes a changed page that still has its quote", async () => {
    const source = { url: "https://example.com/a", quotes: ["Uber One is included"] };
    const first = await checkSource(source, null, "t1", async () => html("<p>Uber One is included.</p>"));
    const second = await checkSource(source, first, "t2", async () => html("<p>New banner. Uber One is included.</p>"));
    expect(second.state).toBe("changed");
  });

  it("asks for a manual check after repeated failures, without retrying around blocks", async () => {
    const source = { url: "https://example.com/a", quotes: ["x x x x x x x x"] };
    let record = null;
    let calls = 0;
    for (let i = 0; i < MAX_FAILURES; i++) {
      record = await checkSource(source, record, `t${i}`, async () => {
        calls++;
        return new Response("blocked", { status: 403 });
      });
    }
    expect(calls).toBe(MAX_FAILURES);
    expect(record!.state).toBe("unreachable");
  });
});
