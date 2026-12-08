/**
 * The catalogue is validated with Zod at build time (scripts/validate-catalogue.ts),
 * so the browser only fills in defaults instead of shipping the validator.
 * Shared by the app and the Worker.
 */
import raw from "../../data/catalogue.json";
import type { Catalogue, CatalogueInput } from "../../data/schema";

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

/** The catalogue as committed to git. The live site may be newer (see worker/refresh). */
export const bundled: Catalogue = normalise(raw as CatalogueInput);
