/**
 * The catalogue the app draws. The Worker puts the live catalogue (kept
 * current by the refresh job) into the page; the copy built into the bundle
 * is the fallback.
 */
import type { Catalogue, CatalogueInput } from "../../data/schema";
import { bundled, normalise } from "./catalogue-core";
import { indexCatalogue, type Indexed } from "./reach";

function inline(): Catalogue | null {
  // Typed loosely: this module is also type-checked for the Worker, which has no DOM.
  const doc = (globalThis as { document?: { getElementById(id: string): { textContent: string | null } | null } }).document;
  const el = doc?.getElementById("catalogue-data");
  if (!el?.textContent) return null;
  try {
    const data = JSON.parse(el.textContent) as CatalogueInput;
    return data.version === 1 && Array.isArray(data.edges) ? normalise(data) : null;
  } catch {
    return null;
  }
}

export const catalogue: Catalogue = inline() ?? bundled;
export const ix: Indexed = indexCatalogue(catalogue);
export { normalise };

export function providerName(id: string): string {
  const plan = ix.plans.get(id);
  if (!plan) return "";
  return catalogue.providers.find((p) => p.id === plan.providerId)?.name ?? "";
}

/** The provider's own page on how to cancel, where we have one. */
export function cancelUrlOf(id: string): string | null {
  return ix.plans.get(id)?.cancelUrl ?? ix.perks.get(id)?.cancelUrl ?? null;
}
