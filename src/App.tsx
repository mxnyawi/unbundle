import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { catalogue, ix } from "./lib/catalogue";
import { unpricedDoubles } from "./panels/text";
import { conditionsOf, EMPTY_SELECTION, reach, type Selection } from "./lib/reach";
import { headlineOf } from "./lib/headline";
import { ownSelection, saveSelection } from "./lib/mine";
import { compareSlugOf, isTool, planIdOf, serviceIdOf } from "./lib/routes";
import { where } from "./lib/where";
import { decodeSelection, encodeSelection } from "./lib/state";
import { track, trackLcp, trackVisit } from "./metrics";
import { formatPence, todayISO } from "./lib/money";
import { layoutColumns } from "./graph/layout";
import { Graph } from "./graph/Graph";
import { PhoneView } from "./phone/PhoneView";
import { useClear } from "./hooks/useClear";
import { DESKTOP, useMediaQuery } from "./hooks/useMediaQuery";
import { SearchIcon } from "./icons";
import { Overlaps, SavingsPanel } from "./panels/SavingsPanel";
import { RollingNumber } from "./panels/RollingNumber";
import { Sheet } from "./panels/Sheet";
import { PerkDetail } from "./panels/PerkDetail";
import { Search } from "./panels/Search";
import { Wishlist } from "./panels/Wishlist";
import { CloseButton } from "./panels/Sheet";
import { Status } from "./Status";
import { Footer } from "./Footer";
import { Landing } from "./Landing";
import { PlanPage } from "./pages/PlanPage";
import { NoSuchPage } from "./pages/NoSuchPage";
import { PlansIndex } from "./pages/PlansIndex";
import { ServicePage } from "./pages/ServicePage";
import { ComparePage } from "./pages/ComparePage";

/** What "Show me an example" lights up: a chain, two doubles, and plenty included. */
const EXAMPLE: Selection = { paid: ["sky-ultimate-tv", "monzo-perks", "netflix", "uber-one"], annual: [] };

type SheetContent = { kind: "item"; id: string } | { kind: "search" } | { kind: "overlaps" } | { kind: "wish" };

function initialSelection(): { selection: Selection; fromShare: boolean } {
  const match = where.path().match(/^\/s\/([A-Za-z0-9_-]+)/);
  if (match) {
    const decoded = decodeSelection(match[1]!);
    if (decoded) return { selection: decoded, fromShare: true };
  }
  return { selection: ownSelection(), fromShare: false };
}

/**
 * Routes: / is the landing page, /check the plan checker, /mix the checker
 * with the cheapest-mix sheet open, /plans every plan /plans/<id> one,
 * /with/<id> every plan that includes a subscription, /compare/<a>-vs-<b>
 * two plans side by side. Shared links (/s/...) land on /check.
 */
export function App() {
  const path = where.path();
  const plan = planIdOf(path);
  if (path === "/status") return <Status />;
  if (path === "/") return <Landing />;
  const service = serviceIdOf(path);
  if (service) return <ServicePage ix={ix} id={service} today={todayISO()} />;
  const pair = compareSlugOf(path);
  if (pair) return <ComparePage ix={ix} slug={pair} today={todayISO()} />;
  if (plan === "") return <PlansIndex ix={ix} today={todayISO()} />;
  if (plan) return <PlanPage ix={ix} id={plan} today={todayISO()} />;
  if (!isTool(path)) return <NoSuchPage updatedAt={ix.catalogue.updatedAt} />;
  return <Main startWith={path === "/mix" ? { kind: "wish" } : null} />;
}

function Main({ startWith }: { startWith: SheetContent | null }) {
  const [initial] = useState(initialSelection);
  // A shared graph draws once: start empty, then apply on the next frame.
  const [selection, setSelection] = useState<Selection>(initial.fromShare ? EMPTY_SELECTION : initial.selection);
  // Someone else's plans, or our example: shown, but not saved as yours.
  const [visiting, setVisiting] = useState<"shared" | "example" | null>(initial.fromShare ? "shared" : null);
  /** Has this visitor chosen anything themselves? Restored and shared lists don't count. */
  const [chose, setChose] = useState(false);
  const [pinned, setPinned] = useState<Set<string>>(() => new Set());
  const [sheet, setSheet] = useState<SheetContent | null>(startWith);
  const [sheetOpen, setSheetOpen] = useState(startWith !== null);
  const [toast, setToast] = useState<string | null>(null);
  const today = todayISO();
  // Phones and small laptops get card trees instead of the drawn graph
  // (src/phone/PhoneView.tsx).
  const wide = useMediaQuery(DESKTOP);

  useEffect(() => {
    if (!initial.fromShare) return;
    where.replace("/check");
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => setSelection(initial.selection));
    });
    return () => cancelAnimationFrame(id);
  }, [initial]);

  useEffect(() => {
    // Looking at a friend's link must not replace your own saved plans. Their
    // selection is saved as yours only once you change it yourself.
    if (visiting) return;
    saveSelection(selection);
  }, [selection, visiting]);

  const result = useMemo(() => reach(ix, selection, today), [selection, today]);

  // Anonymous counts for the PRD's success metrics (src/metrics.ts).
  useEffect(() => {
    trackVisit();
    if (initial.fromShare) track("shared");
    trackLcp();
  }, [initial]);
  useEffect(() => {
    // Only a choice this visitor made counts, not one restored from a link or storage.
    if (chose && selection.paid.length > 0) track("selected");
    if (visiting !== "example" && result.overlaps.length > 0) track("overlap");
  }, [chose, visiting, selection, result.overlaps.length]);
  const paid = useMemo(() => new Set(selection.paid), [selection.paid]);

  const visiblePlans = useMemo(() => {
    const set = new Set<string>(pinned);
    for (const p of catalogue.plans) if (p.featured) set.add(p.id);
    return set;
  }, [pinned]);
  const columns = useMemo(() => layoutColumns(ix, visiblePlans, paid), [visiblePlans, paid]);

  /** Every change the visitor makes goes through here: from then on the list is theirs, and saved. */
  const change = useCallback(
    (next: (s: Selection) => Selection) => {
      // The first tap after the example starts the visitor's own list, as on the front page.
      setSelection(visiting === "example" ? next(EMPTY_SELECTION) : next);
      setVisiting(null);
      setChose(true);
    },
    [visiting],
  );

  const togglePaid = useCallback(
    (id: string) =>
      change((s) => {
        const has = s.paid.includes(id);
        return {
          ...s,
          paid: has ? s.paid.filter((x) => x !== id) : [...s.paid, id],
          annual: has ? s.annual.filter((x) => x !== id) : s.annual,
        };
      }),
    [change],
  );

  const toggleAnnual = useCallback(
    (id: string) =>
      change((s) => ({
        ...s,
        // Said of a plan in the example, it starts your list with that plan.
        paid: s.paid.includes(id) ? s.paid : [...s.paid, id],
        annual: s.annual.includes(id) ? s.annual.filter((x) => x !== id) : [...s.annual, id],
      })),
    [change],
  );

  const setAge = useCallback((age18to24: boolean) => change((s) => ({ ...s, age18to24 })), [change]);
  const clear = useClear(selection, (next) => change(() => next));

  const showExample = () => {
    setSelection(EXAMPLE);
    setVisiting("example");
  };
  /** Leave someone else's plans, or the example, for your own: saved ones if you have them. */
  const showMine = () => {
    setSelection(ownSelection());
    setVisiting(null);
  };

  const openSheet = useCallback((content: SheetContent) => {
    setSheet(content);
    setSheetOpen(true);
  }, []);
  const closeSheet = useCallback(() => {
    setSheetOpen(false);
    // Closing the mix opened from /mix leaves you on the checker behind it.
    if (where.path() === "/mix") where.replace("/check");
  }, []);

  const pick = useCallback(
    (id: string) => {
      if (ix.plans.has(id)) setPinned((p) => new Set(p).add(id));
      if (visiting === "example" || !selection.paid.includes(id)) togglePaid(id);
      setSheetOpen(false);
    },
    [visiting, selection.paid, togglePaid],
  );

  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const showToast = (text: string) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  const share = async () => {
    const url = `${where.origin()}/s/${encodeSelection(selection)}`;
    const text =
      result.saving > 0
        ? `I pay ${formatPence(result.saving)} a month for things I already get free.`
        : result.includedValue > 0
          ? `My plans already include ${formatPence(result.includedValue)} a month of subscriptions.`
          : `My plans include ${result.includedCount} perks I already get free.`;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    if (coarse && navigator.share) {
      try {
        await navigator.share({ title: "unbundle", text, url });
        return;
      } catch {
        // cancelled: fall through to copy
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast("Link copied");
    } catch {
      window.prompt("Copy this link", url);
    }
  };

  const headline = headlineOf(result);
  const showAgeToggle = catalogue.edges.some((e) => conditionsOf(e).includes("age18to24"));

  return (
    <>
      <TopActions>
        <div className="hint">
          <p aria-live="polite">{selection.paid.length === 0 ? "Tap what you pay for." : `${selection.paid.length} selected`}</p>
          {clear && !visiting && (
            <button type="button" className="text-button" onClick={clear.onClick}>
              {clear.label}
            </button>
          )}
        </div>
        <button type="button" className="ghost-button" onClick={() => openSheet({ kind: "search" })}>
          <SearchIcon />
          Search
        </button>
        <button type="button" className="ghost-button" onClick={() => openSheet({ kind: "wish" })}>
          Find the cheapest mix
        </button>
      </TopActions>

      {visiting && (
        <div className="visiting" role="status">
          <p>{visiting === "shared" ? "These are someone else's plans." : "This is an example. Your first tap starts your own list."}</p>
          <button type="button" className="ghost-button" onClick={showMine}>
            {visiting === "shared" ? "Check my own plans" : "Start my own"}
          </button>
        </div>
      )}

      <main className="layout">
        {wide ? (
          <Graph
            columns={columns}
            result={result}
            today={today}
            onToggle={togglePaid}
            onDetails={(id) => openSheet({ kind: "item", id })}
            onSearch={() => openSheet({ kind: "search" })}
          />
        ) : (
          <PhoneView
            result={result}
            paid={selection.paid}
            columns={columns}
            showAgeToggle={showAgeToggle}
            age18to24={selection.age18to24 === true}
            onToggle={togglePaid}
            onDetails={(id) => openSheet({ kind: "item", id })}
            onSearch={() => openSheet({ kind: "search" })}
            onAge={setAge}
          />
        )}
        <SavingsPanel
          result={result}
          age18to24={selection.age18to24 === true}
          showAgeToggle={showAgeToggle}
          onAge={setAge}
          onOpen={(id) => openSheet({ kind: "item", id })}
          onShare={share}
          onExample={showExample}
        />
      </main>

      <Footer />

      <div className="savings-bar mobile-only" role="region" aria-label="Your saving">
        <div className="savings-bar-text">
          {headline.kind === "empty" && <span className="savings-bar-empty">Tap what you pay for</span>}
          {headline.kind === "count" && (
            <span className="savings-bar-empty">
              {headline.count} {headline.count === 1 ? "perk" : "perks"} already included
            </span>
          )}
          {(headline.kind === "twice" || headline.kind === "included") && (
            <>
              <RollingNumber pence={headline.pence} className="saving-number" />
              <span className="savings-bar-caption">
                {headline.kind === "twice"
                  ? `a month twice, ${formatPence(headline.yearly)} a year`
                  : `a month, ${result.includedCount} already included`}
              </span>
            </>
          )}
        </div>
        {headline.kind === "empty" && (
          <button type="button" className="bar-button" onClick={showExample}>
            See an example
          </button>
        )}
        {result.overlaps.length > 0 && (
          <button type="button" className="bar-button" onClick={() => openSheet({ kind: "overlaps" })}>
            {result.overlaps.length === 1 ? "1 double" : `${result.overlaps.length} doubles`}
          </button>
        )}
        {headline.kind !== "empty" && (
          <button type="button" className="icon-button" aria-label="Share my graph" onClick={share}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M9 2v10M5 6l4-4 4 4M3 11v4h12v-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>

      {sheet && (
        <Sheet
          open={sheetOpen}
          tall={sheet.kind === "search"}
          label={
            sheet.kind === "search"
              ? "Search"
              : sheet.kind === "overlaps"
                ? "Your doubles"
                : sheet.kind === "wish"
                  ? "Find the cheapest mix"
                  : "Details"
          }
          onClose={closeSheet}
          onClosed={() => setSheet(null)}
        >
          {sheet.kind === "item" && (
            <PerkDetail
              id={sheet.id}
              result={result}
              selection={selection}
              today={today}
              onTogglePaid={togglePaid}
              onToggleAnnual={toggleAnnual}
              onOpen={(id) => setSheet({ kind: "item", id })}
              onClose={closeSheet}
            />
          )}
          {sheet.kind === "search" && <Search paid={paid} onPick={pick} onClose={closeSheet} />}
          {sheet.kind === "wish" && <Wishlist selection={visiting === "example" ? EMPTY_SELECTION : selection} today={today} onToggleAnnual={toggleAnnual} onClose={closeSheet} />}
          {sheet.kind === "overlaps" && (
            <>
              <div className="sheet-top">
                <div>
                  <h2 className="sheet-title">Your doubles</h2>
                  <p className="sheet-sub">
                    {result.saving > 0
                      ? `${formatPence(result.savingYearly)} a year you could stop paying.`
                      : "Things you get more than once."}
                    {unpricedDoubles(result) && ` ${unpricedDoubles(result)}.`}
                  </p>
                </div>
                <CloseButton onClick={closeSheet} />
              </div>
              <Overlaps result={result} onOpen={(id) => setSheet({ kind: "item", id })} />
              {showAgeToggle && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={selection.age18to24 === true}
                    onChange={(e) => setAge(e.target.checked)}
                  />
                  I'm aged 18 to 24
                </label>
              )}
            </>
          )}
        </Sheet>
      )}

      <div className="toast" role="status" data-show={toast !== null}>
        {toast}
      </div>
    </>
  );
}

/**
 * The header's live controls, drawn into the static header in index.html.
 * The plain-HTML hint there is removed before the first paint after mount.
 */
function TopActions({ children }: { children: ReactNode }) {
  const slot = document.getElementById("top-actions");
  useLayoutEffect(() => {
    slot?.querySelectorAll("[data-shell]").forEach((el) => el.remove());
  }, [slot]);
  return slot ? createPortal(children, slot) : null;
}
