import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { catalogue, ix } from "./lib/catalogue";
import { unpricedDoubles } from "./panels/text";
import { conditionsOf, EMPTY_SELECTION, reach, type Selection } from "./lib/reach";
import { decodeSelection, encodeSelection } from "./lib/state";
import { track, trackLcp, trackVisit } from "./metrics";
import { formatPence, todayISO } from "./lib/money";
import { layoutColumns } from "./graph/layout";
import { Graph } from "./graph/Graph";
import { PhoneView } from "./phone/PhoneView";
import { DESKTOP, useMediaQuery } from "./hooks/useMediaQuery";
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

const STORAGE_KEY = "unbundle:v1";

type SheetContent = { kind: "item"; id: string } | { kind: "search" } | { kind: "overlaps" } | { kind: "wish" };

function initialSelection(): { selection: Selection; fromShare: boolean } {
  const match = location.pathname.match(/^\/s\/([A-Za-z0-9_-]+)/);
  if (match) {
    const decoded = decodeSelection(match[1]!);
    if (decoded) return { selection: decoded, fromShare: true };
  }
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const decoded = decodeSelection(stored);
      if (decoded) return { selection: decoded, fromShare: false };
    }
  } catch {
    // Private mode or storage disabled: start empty.
  }
  return { selection: EMPTY_SELECTION, fromShare: false };
}

/**
 * Routes: / is the landing page, /check the plan checker, /mix the checker
 * with the cheapest-mix sheet open. Shared links (/s/...) land on /check.
 */
export function App() {
  const path = location.pathname;
  if (path === "/status") return <Status />;
  if (path === "/") return <Landing />;
  return <Main startWith={path === "/mix" ? { kind: "wish" } : null} />;
}

function Main({ startWith }: { startWith: SheetContent | null }) {
  const [initial] = useState(initialSelection);
  // A shared graph draws once: start empty, then apply on the next frame.
  const [selection, setSelection] = useState<Selection>(initial.fromShare ? EMPTY_SELECTION : initial.selection);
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
    history.replaceState(null, "", "/check");
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => setSelection(initial.selection));
    });
    return () => cancelAnimationFrame(id);
  }, [initial]);

  useEffect(() => {
    // Looking at a friend's link must not replace your own saved plans. Their
    // selection is saved as yours only once you change it yourself.
    if (initial.fromShare && (selection === EMPTY_SELECTION || selection === initial.selection)) return;
    try {
      localStorage.setItem(STORAGE_KEY, encodeSelection(selection));
    } catch {
      // ignore
    }
  }, [selection, initial]);

  const result = useMemo(() => reach(ix, selection, today), [selection, today]);

  // Anonymous counts for the PRD's success metrics (src/metrics.ts).
  useEffect(() => {
    trackVisit();
    if (initial.fromShare) track("shared");
    trackLcp();
  }, [initial]);
  useEffect(() => {
    // Only a choice this visitor made counts, not one restored from a link or storage.
    if (selection !== initial.selection && selection.paid.length > 0) track("selected");
    if (result.overlaps.length > 0) track("overlap");
  }, [selection, initial, result.overlaps.length]);
  const paid = useMemo(() => new Set(selection.paid), [selection.paid]);

  const visiblePlans = useMemo(() => {
    const set = new Set<string>(pinned);
    for (const p of catalogue.plans) if (p.featured) set.add(p.id);
    return set;
  }, [pinned]);
  const columns = useMemo(() => layoutColumns(ix, visiblePlans, paid), [visiblePlans, paid]);

  const togglePaid = useCallback((id: string) => {
    setSelection((s) => {
      const has = s.paid.includes(id);
      return {
        ...s,
        paid: has ? s.paid.filter((x) => x !== id) : [...s.paid, id],
        annual: has ? s.annual.filter((x) => x !== id) : s.annual,
      };
    });
  }, []);

  const toggleAnnual = useCallback((id: string) => {
    setSelection((s) => ({
      ...s,
      annual: s.annual.includes(id) ? s.annual.filter((x) => x !== id) : [...s.annual, id],
    }));
  }, []);

  const openSheet = useCallback((content: SheetContent) => {
    setSheet(content);
    setSheetOpen(true);
  }, []);
  const closeSheet = useCallback(() => {
    setSheetOpen(false);
    // Closing the mix opened from /mix leaves you on the checker behind it.
    if (location.pathname === "/mix") history.replaceState(null, "", "/check");
  }, []);

  const pick = useCallback(
    (id: string) => {
      if (ix.plans.has(id)) setPinned((p) => new Set(p).add(id));
      if (!selection.paid.includes(id)) togglePaid(id);
      setSheetOpen(false);
    },
    [selection.paid, togglePaid],
  );

  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const showToast = (text: string) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  const share = async () => {
    const url = `${location.origin}/s/${encodeSelection(selection)}`;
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

  const showAgeToggle = catalogue.edges.some((e) => conditionsOf(e).includes("age18to24"));

  return (
    <>
      <TopActions>
        <p className="hint" aria-live="polite" data-idle={selection.paid.length === 0}>
          <span className="hint-dot" aria-hidden="true" />
          {selection.paid.length === 0 ? "Tap what you pay for." : `${selection.paid.length} selected`}
        </p>
        <button type="button" className="ghost-button" onClick={() => openSheet({ kind: "search" })}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.75" />
            <path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          </svg>
          Search
        </button>
        <button type="button" className="ghost-button" onClick={() => openSheet({ kind: "wish" })}>
          Find the cheapest mix
        </button>
      </TopActions>

      <main className="layout">
        {wide ? (
          <Graph
            columns={columns}
            result={result}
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
            onAge={(v) => setSelection((s) => ({ ...s, age18to24: v }))}
          />
        )}
        <SavingsPanel
          result={result}
          age18to24={selection.age18to24 === true}
          showAgeToggle={showAgeToggle}
          onAge={(v) => setSelection((s) => ({ ...s, age18to24: v }))}
          onOpen={(id) => openSheet({ kind: "item", id })}
          onShare={share}
        />
      </main>

      <Footer />

      <div className="savings-bar mobile-only" role="region" aria-label="Your saving">
        <div className="savings-bar-text">
          <RollingNumber pence={result.saving} className="saving-number" />
          <span className="savings-bar-caption">
            a month you pay twice · {result.includedCount} free
          </span>
        </div>
        <button type="button" className="bar-button" onClick={() => openSheet({ kind: "overlaps" })}>
          {result.overlaps.length === 1 ? "1 double" : `${result.overlaps.length} doubles`}
        </button>
        <button type="button" className="icon-button" aria-label="Share my graph" onClick={share}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path d="M9 2v10M5 6l4-4 4 4M3 11v4h12v-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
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
          {sheet.kind === "wish" && <Wishlist selection={selection} today={today} onToggleAnnual={toggleAnnual} onClose={closeSheet} />}
          {sheet.kind === "overlaps" && (
            <>
              <div className="sheet-top">
                <div>
                  <h2 className="sheet-title">Your doubles</h2>
                  <p className="sheet-sub">
                    {formatPence(result.saving)} a month you could stop paying.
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
                    onChange={(e) => setSelection((s) => ({ ...s, age18to24: e.target.checked }))}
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
