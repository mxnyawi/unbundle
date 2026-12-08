import { describe, expect, it } from "vitest";
import { decodeSelection, encodeSelection } from "../../src/lib/state";
import { checkedAgo, formatPence } from "../../src/lib/money";

describe("share state", () => {
  it("round-trips a selection", () => {
    const sel = { paid: ["uber-one", "monzo-perks"], annual: ["uber-one"], age18to24: true };
    const decoded = decodeSelection(encodeSelection(sel));
    expect(decoded).toEqual({ paid: ["monzo-perks", "uber-one"], annual: ["uber-one"], age18to24: true });
  });

  it("is URL safe", () => {
    expect(encodeSelection({ paid: ["a", "b-c"], annual: [] })).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("rejects garbage", () => {
    expect(decodeSelection("")).toBeNull();
    expect(decodeSelection("not base64!")).toBeNull();
    expect(decodeSelection(btoa("{}"))).toBeNull();
  });

  it("drops ids that are not catalogue-shaped and annual ids not paid", () => {
    const raw = btoa(JSON.stringify({ v: 1, p: ["ok-id", "<script>", 4], a: ["other"] }))
      .replace(/=+$/, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
    expect(decodeSelection(raw)).toEqual({ paid: ["ok-id"], annual: [] });
  });
});

describe("money", () => {
  it("formats pounds with pence", () => {
    expect(formatPence(1498)).toBe("£14.98");
    expect(formatPence(0)).toBe("£0.00");
    expect(formatPence(123450)).toBe("£1,234.50");
  });
  it("describes freshness", () => {
    expect(checkedAgo("2026-12-05", "2026-12-08")).toBe("checked 3 days ago");
    expect(checkedAgo("2026-12-08", "2026-12-08")).toBe("checked today");
    expect(checkedAgo(null, "2026-12-08")).toBe("not yet checked");
  });
});
