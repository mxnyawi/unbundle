/**
 * The plans this visitor saved, in this browser only. Every page reads and
 * writes the same list. Typed loosely: this module is also type-checked for
 * the Worker, where there is no storage and nobody's list to read.
 */
import { EMPTY_SELECTION, type Selection } from "./reach";
import { decodeSelection, encodeSelection } from "./state";

const STORAGE_KEY = "unbundle:v1";

interface Store {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
const store = () => (globalThis as { localStorage?: Store }).localStorage;

/** The saved list, or an empty one. */
export function ownSelection(): Selection {
  try {
    return decodeSelection(store()?.getItem(STORAGE_KEY) ?? "") ?? EMPTY_SELECTION;
  } catch {
    // Private mode or storage disabled: start empty.
    return EMPTY_SELECTION;
  }
}

export function saveSelection(selection: Selection): void {
  try {
    store()?.setItem(STORAGE_KEY, encodeSelection(selection));
  } catch {
    // Storage blocked: the answer still shows, it just isn't kept.
  }
}
