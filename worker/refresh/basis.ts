import type { Catalogue } from "../../data/schema";

/**
 * Bump when data/schema.ts or the refresh rules change what a valid live
 * catalogue is. It is part of the basis, so a copy built under older rules
 * is rebuilt before it is served again.
 */
export const RULES = 2;

/**
 * A fingerprint of a bundled catalogue (FNV-1a over its JSON). A live copy
 * built from other data is stale: a deploy changed the catalogue since.
 */
export function basisOf(c: Catalogue): string {
  const text = JSON.stringify(c);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `r${RULES}-${(h >>> 0).toString(16)}-${text.length}`;
}
