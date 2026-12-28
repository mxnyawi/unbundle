import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Bing and other IndexNow engines accept our page lists only while this file holds its own name.
it("has one public IndexNow key file, which holds its own name", () => {
  const dir = new URL("../../public/", import.meta.url);
  const keys = readdirSync(dir).filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
  expect(keys).toHaveLength(1);
  expect(`${readFileSync(new URL(keys[0], dir), "utf8")}.txt`).toBe(keys[0]);
});
