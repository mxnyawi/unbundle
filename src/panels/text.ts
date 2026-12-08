import type { EdgeResult, NodeResult } from "../lib/reach";
import { nameOf } from "../lib/reach";
import { ix } from "../lib/catalogue";

/** "Sky Ultimate TV, Uber One, you direct" */
export function viaText(n: NodeResult): string {
  const parts = n.via
    .filter((v) => v.state === "active" || v.state === "option")
    .map((v) => nameOf(ix, v.edge.from) + (v.state === "option" ? " (if you pick it)" : ""));
  if (n.paid) parts.push("you, direct");
  return parts.join(", ");
}

export function edgeStatus(r: EdgeResult): string {
  const { edge } = r;
  switch (r.state) {
    case "active":
      return edge.kind === "conditional" ? conditionLabel(edge.condition) : "Included";
    case "option":
      return "Pick one of a set";
    case "trial":
      return r.reason ?? "Trial only";
    case "blocked":
      return r.reason ?? "Conditions not met";
    case "off":
    default:
      if (edge.kind === "pickOne") return "Not yours · pick one";
      if (edge.kind === "trial") return `Not yours · ${edge.duration ?? "trial"}`;
      if (edge.kind === "conditional") return `Not yours · ${conditionLabel(edge.condition).toLowerCase()}`;
      return "Not yours";
  }
}

function conditionLabel(c: string | undefined): string {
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
