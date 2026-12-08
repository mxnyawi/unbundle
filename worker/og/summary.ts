/** What a shared graph says, in words for the page title and the preview image. */
import { formatPence } from "../../src/lib/money";
import type { ReachResult } from "../../src/lib/reach";
import type { Card } from "./render";

export type Summary = { title: string; description: string; card: Card };

const list = (names: string[]) =>
  names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

export function summarise(result: ReachResult): Summary {
  const doubles = result.overlaps.slice(0, 3).map((n) => n.name);
  const included = [...result.nodes.values()].filter((n) => n.lit && !n.paid).map((n) => n.name);
  if (result.saving > 0) {
    const amount = `${formatPence(result.saving)} a month`;
    const description = `Paying more than once for ${list(doubles)}. Tap what you pay for to check yours.`;
    return {
      title: `${amount}, paid twice`,
      description,
      card: { headline: [{ text: `${amount},`, colour: "ink" }, { text: "paid twice.", colour: "overlap" }], body: description },
    };
  }
  const description = "Tap the UK plans you pay for. See every subscription they already include.";
  const body = included.length ? `Included: ${list(included.slice(0, 6))}.` : description;
  if (result.includedValue > 0) {
    const amount = `${formatPence(result.includedValue)} a month`;
    return {
      title: `${amount}, already included`,
      description,
      card: { headline: [{ text: `${amount},`, colour: "ink" }, { text: "already included.", colour: "lit" }], body },
    };
  }
  const perks = `${result.includedCount} ${result.includedCount === 1 ? "perk" : "perks"}`;
  return {
    title: `${perks}, already paid for`,
    description,
    card: { headline: [{ text: `${perks},`, colour: "ink" }, { text: "already paid for.", colour: "lit" }], body },
  };
}
