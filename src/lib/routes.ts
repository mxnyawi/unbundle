import { planIdOf } from "./plan-page";
import { serviceIdOf } from "./service-page";

/** The checker itself: /check, /mix and the links people share. */
export const isTool = (path: string) => /^\/(check|mix)\/?$/.test(path) || path.startsWith("/s/");

/** Pages that carry their own header inside them, so the static ones in index.html must go. */
export const hasOwnHeader = (path: string) => path !== "/" && !isTool(path);

export { planIdOf, serviceIdOf };
