/**
 * The whole app as one page with no server behind it, to show someone the
 * work before it is deployed (npm run preview:page). The same components and
 * catalogue; only the addresses differ. A page is a plain #name, because that
 * is all a hosted single file can link to: #check, #mix, #plans, #plan-<id>.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import "@fontsource-variable/figtree";
import "../../src/styles.css";
import { App } from "../../src/App";
import { catalogue } from "../../src/lib/catalogue";
import { planIdOf, planPath } from "../../src/lib/plan-page";
import { where } from "../../src/lib/where";

const SITE = "https://unbundle.uk";
const TITLES: Record<string, string> = {
  "/": "unbundle: stop paying twice",
  "/check": "See what you get free · unbundle",
  "/mix": "Find the cheapest mix · unbundle",
  "/plans": "What does your plan include? · unbundle",
};

const hashOf = (path: string) => (path === "/" ? "" : planIdOf(path) ? `#plan-${planIdOf(path)}` : `#${path.slice(1)}`);
/** The page a hash names, or null for a place on the page you are already on (#how, #saving). */
function pathOf(hash: string): string | null {
  const name = hash.replace(/^#/, "");
  if (name === "") return "/";
  if (name.startsWith("plan-")) return planPath(name.slice(5));
  return `/${name}` in TITLES ? `/${name}` : null;
}

/** Some frames refuse storage. A list kept in memory still carries from page to page. */
try {
  localStorage.getItem("unbundle:v1");
} catch {
  const kept = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) },
  });
}

let path = pathOf(location.hash) ?? "/";
const setHash = (to: string, how: "pushState" | "replaceState") => {
  try {
    history[how](null, "", hashOf(to) || location.pathname + location.search);
  } catch {
    // The frame keeps its own address. The page still changes.
  }
};
where.path = () => path;
where.origin = () => SITE;
where.replace = (to) => {
  path = to;
  setHash(to, "replaceState");
};

const root = createRoot(document.getElementById("root")!);
let visit = 0;
function draw() {
  const id = planIdOf(path);
  const own = id !== null;
  document.documentElement.dataset.page = own ? "bare" : path === "/" ? "home" : "app";
  document.getElementById("page")!.className = own ? "" : "page";
  const plan = id && catalogue.plans.find((p) => p.id === id);
  document.title = plan ? `What does ${plan.name} include? · unbundle` : (TITLES[path] ?? "unbundle");
  root.render(
    <StrictMode>
      <App key={visit++} />
    </StrictMode>,
  );
}

/** A new page, crossfaded as the site's own pages are. */
function show(to: string) {
  path = to;
  const change = () => {
    flushSync(draw);
    scrollTo({ top: 0, behavior: "instant" });
  };
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  const fade = document.startViewTransition(change);
  // Skipped when another tap comes first: the page has still changed.
  fade.ready.catch(() => {});
  fade.finished.catch(() => {});
}

function follow(e: MouseEvent) {
  const link = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="/"]');
  if (!link) return;
  const to = link.getAttribute("href")!;
  if (to === "/status") {
    // Asks the server how fresh the data is, so only the site can show it.
    link.href = SITE + to;
    link.target = "_blank";
    return;
  }
  e.preventDefault();
  setHash(to, "pushState");
  show(to);
}
document.addEventListener("click", follow);
document.addEventListener("auxclick", follow);
for (const event of ["popstate", "hashchange"]) {
  addEventListener(event, () => {
    const to = pathOf(location.hash);
    if (to !== null && to !== path) show(to);
  });
}

draw();
