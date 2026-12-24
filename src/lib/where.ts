/**
 * Which page this is. One place to ask, so a copy of the app with no server
 * behind it (scripts/preview) can answer for itself.
 */
interface Here {
  location: { pathname: string; origin: string };
  history: { replaceState(data: unknown, unused: string, url: string): void };
}
const here = globalThis as unknown as Here;

export const where = {
  path: () => here.location.pathname,
  /** Change the address without loading a page. */
  replace: (path: string) => here.history.replaceState(null, "", path),
  /** Where a shared link points. */
  origin: () => here.location.origin,
};
