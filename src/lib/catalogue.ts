/**
 * The catalogue is validated with Zod at build time (scripts/validate-catalogue.ts),
 * so the browser only fills in defaults instead of shipping the validator.
 */
import raw from "../../data/catalogue.json";
import type { Catalogue, CatalogueInput } from "../../data/schema";
import { indexCatalogue, type Indexed } from "./reach";

export function normalise(input: CatalogueInput): Catalogue {
  return {
    ...input,
    plans: input.plans.map((p) => ({
      ...p,
      priceAnnual: p.priceAnnual ?? null,
      cancelUrl: p.cancelUrl ?? null,
      featured: p.featured ?? false,
    })),
    perks: input.perks.map((p) => ({
      ...p,
      directPlanName: p.directPlanName ?? null,
      cancelUrl: p.cancelUrl ?? null,
    })),
    edges: input.edges.map((e) => ({ ...e, expiresAt: e.expiresAt ?? null })),
  } as Catalogue;
}

export const catalogue: Catalogue = normalise(raw as CatalogueInput);
export const ix: Indexed = indexCatalogue(catalogue);

export function providerName(id: string): string {
  const plan = ix.plans.get(id);
  if (!plan) return "";
  return catalogue.providers.find((p) => p.id === plan.providerId)?.name ?? "";
}
