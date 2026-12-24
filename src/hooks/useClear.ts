import { useState } from "react";
import { EMPTY_SELECTION, type Selection } from "../lib/reach";

/**
 * Clear everything, with the way back in the same place: the button that
 * cleared becomes Undo until the next choice. One button, so keyboard focus
 * never falls off the page, and no timer to race.
 */
export function useClear(selection: Selection, set: (next: Selection) => void) {
  const [cleared, setCleared] = useState<Selection | null>(null);
  const some = selection.paid.length > 0;
  if (some && cleared) setCleared(null);
  if (some) {
    return {
      label: "Clear",
      onClick: () => {
        setCleared(selection);
        // Your age is about you, not your plans: it stays.
        set({ ...EMPTY_SELECTION, ...(selection.age18to24 ? { age18to24: true } : {}) });
      },
    };
  }
  return cleared ? { label: "Undo", onClick: () => set(cleared) } : null;
}
