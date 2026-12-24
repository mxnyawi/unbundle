/**
 * The one figure to lead with. Most people pay for nothing twice
 * (docs/DEMAND.md), so "£0.00" must not be their answer: with no double to
 * cancel, the headline is what their plans already give them.
 */
import type { ReachResult } from "./reach";

export type Headline =
  | { kind: "twice"; pence: number; yearly: number }
  | { kind: "included"; pence: number }
  /** Things are included, but none has a public price of its own. */
  | { kind: "count"; count: number }
  | { kind: "empty" };

export function headlineOf(
  r: Pick<ReachResult, "saving" | "savingYearly" | "includedValue" | "includedCount">,
): Headline {
  if (r.saving > 0) return { kind: "twice", pence: r.saving, yearly: r.savingYearly };
  if (r.includedValue > 0) return { kind: "included", pence: r.includedValue };
  if (r.includedCount > 0) return { kind: "count", count: r.includedCount };
  return { kind: "empty" };
}
