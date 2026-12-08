import { useSyncExternalStore } from "react";

/**
 * Where the checker switches from phone card trees to the drawn graph. The
 * graph's three columns need about 750px beside the 324px saving panel, so
 * below 1200px they would run under the panel. src/styles.css uses the same
 * width (min-width: 1200px / max-width: 1199px) for the graph's layout.
 */
export const DESKTOP = "(min-width: 1200px)";

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
