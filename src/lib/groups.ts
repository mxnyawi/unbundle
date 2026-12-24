/**
 * The four kinds of thing people pay for, in the order every page shows them.
 * One list, so the front page, the graph and the phone layout always agree on
 * names, order and colour (the --tv, --bank, --phone and --own tokens).
 */
import { kindOf } from "./best";
import type { Indexed } from "./reach";

export type GroupId = "tv" | "bank" | "phone" | "own";

export const GROUPS: readonly { id: GroupId; label: string }[] = [
  { id: "tv", label: "TV" },
  { id: "bank", label: "Bank account" },
  { id: "phone", label: "Phone" },
  { id: "own", label: "Subscriptions" },
];

export function groupOf(ix: Indexed, id: string): GroupId {
  switch (kindOf(ix, id)) {
    case "bank":
      return "bank";
    case "mobile":
      return "phone";
    case "tv":
    case "broadband":
      return "tv";
    default:
      return "own";
  }
}
