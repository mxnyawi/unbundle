/**
 * Which nodes the graph shows, in which column, in which order.
 * Pure: takes the catalogue index and the selection, returns columns.
 */
import { GROUPS, groupOf } from "../lib/groups";
import type { Indexed } from "../lib/reach";

export interface Columns {
  /** Plans nobody gets free: bank accounts, phone plans, TV packages. */
  pay: string[];
  /** Plans that also arrive free through another plan (Uber One, Prime). */
  members: string[];
  perks: string[];
}

/** Plans that are the target of some edge are "memberships". */
export function membershipIds(ix: Indexed): Set<string> {
  const set = new Set<string>();
  for (const e of ix.catalogue.edges) if (ix.plans.has(e.to)) set.add(e.to);
  return set;
}

export function layoutColumns(ix: Indexed, visiblePlans: ReadonlySet<string>, paid: ReadonlySet<string>): Columns {
  const members = membershipIds(ix);
  const shownPlans = new Set<string>();
  for (const id of visiblePlans) if (ix.plans.has(id)) shownPlans.add(id);
  for (const id of paid) if (ix.plans.has(id)) shownPlans.add(id);

  // Pull in memberships reachable from shown plans, transitively.
  let grew = true;
  while (grew) {
    grew = false;
    for (const e of ix.catalogue.edges) {
      if (shownPlans.has(e.from) && ix.plans.has(e.to) && !shownPlans.has(e.to)) {
        shownPlans.add(e.to);
        grew = true;
      }
    }
  }

  const planOrder = ix.catalogue.plans.map((p) => p.id);
  // Plans of one kind sit together, in the order the front page shows them.
  const payIds = planOrder.filter((id) => shownPlans.has(id) && !members.has(id));
  const pay = GROUPS.flatMap((g) => payIds.filter((id) => groupOf(ix, id) === g.id));
  const memberList = planOrder.filter((id) => shownPlans.has(id) && members.has(id));

  const perkSet = new Set<string>();
  for (const e of ix.catalogue.edges) if (shownPlans.has(e.from) && ix.perks.has(e.to)) perkSet.add(e.to);
  for (const id of paid) if (ix.perks.has(id)) perkSet.add(id);

  // Order each column by the mean position of its parents (barycentre), which
  // keeps most curves short and uncrossed.
  const rank = new Map<string, number>();
  pay.forEach((id, i) => rank.set(id, i / Math.max(1, pay.length - 1)));
  const sortByParents = (ids: string[]) => {
    const score = new Map<string, number>();
    for (const id of ids) {
      const parents = (ix.incoming.get(id) ?? [])
        .map((i) => ix.catalogue.edges[i]!.from)
        .filter((p) => rank.has(p));
      score.set(id, parents.length ? parents.reduce((s, p) => s + rank.get(p)!, 0) / parents.length : 2);
    }
    return [...ids].sort((a, b) => score.get(a)! - score.get(b)! || a.localeCompare(b));
  };
  const membersSorted = sortByParents(memberList);
  membersSorted.forEach((id, i) => rank.set(id, i / Math.max(1, membersSorted.length - 1)));
  const perks = sortByParents([...perkSet]);

  return { pay, members: membersSorted, perks };
}
