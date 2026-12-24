import type { EdgeResult, NodeResult } from "../lib/reach";
import { conditionsOf, nameOf } from "../lib/reach";
import type { Edge } from "../../data/schema";
import { ix } from "../lib/catalogue";

/** "Sky Ultimate TV and EE All Rounder, and you pay for it too" */
export function viaText(n: NodeResult): string {
  const names = n.via
    .filter((v) => v.state === "active" || v.state === "option")
    .map((v) => nameOf(ix, v.edge.from) + (v.state === "option" ? " (if you pick it)" : ""));
  const from = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "");
  return n.paid ? `In ${from}, and you pay for it too` : `In ${from}`;
}

export function edgeStatus(r: EdgeResult): string {
  const { edge } = r;
  switch (r.state) {
    case "active":
      return edge.kind === "conditional" ? conditionLabel(edge) : "Included";
    case "option":
      return edge.kind === "pickOne" ? "Pick one of a set" : (r.reason ?? "Depends on your pick");
    case "trial":
      return r.reason ?? "Trial only";
    case "blocked":
      return r.reason ?? "Conditions not met";
    case "off":
    default:
      if (edge.kind === "pickOne") return "Not yours · pick one";
      if (edge.kind === "trial") return `Not yours · ${edge.duration ?? "trial"}`;
      if (edge.kind === "conditional") return `Not yours · ${conditionLabel(edge).toLowerCase()}`;
      return "Not yours";
  }
}

function conditionLabel(edge: Edge): string {
  const labels = conditionsOf(edge).map(labelOf);
  if (labels.length === 0) return "Conditions apply";
  return [labels[0], ...labels.slice(1).map((l) => l.toLowerCase())].join(", ");
}

function labelOf(c: string | undefined): string {
  switch (c) {
    case "paidDirect":
      return "When you pay for it yourself";
    case "annualBilling":
      return "Annual plan only";
    case "newCustomer":
      return "New customers only";
    case "age18to24":
      return "Ages 18 to 24";
    default:
      return "Conditions apply";
  }
}

/**
 * A double with no public price adds nothing to the total, so say it is
 * there: "1 more has no public price", or nothing.
 */
export function unpricedDoubles(result: { overlaps: readonly NodeResult[] }): string {
  const n = result.overlaps.filter((o) => o.paid && o.monthlyPrice == null).length;
  return n === 0 ? "" : `${n} more ${n === 1 ? "has" : "have"} no public price`;
}
