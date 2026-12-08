import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { catalogue, ix } from "./lib/catalogue";
import { monthlyPriceOf, nameOf, reach, type NodeResult, type ReachResult, type Selection } from "./lib/reach";
import { bestCombos, kindOf } from "./lib/best";
import { decodeSelection, encodeSelection } from "./lib/state";
import { formatPence, todayISO } from "./lib/money";
import { track, trackLcp, trackVisit } from "./metrics";
import { REPO_URL } from "./Footer";
import { RollingNumber } from "./panels/RollingNumber";

/**
 * The landing page is the checker's first step: tap what you pay for and the
 * answer appears beside it, straight from reach(). The same choices are saved
 * where /check reads them, so "Open the full checker" carries on from here.
 */

const STORAGE_KEY = "unbundle:v1";

type GroupId = "tv" | "bank" | "phone" | "own";
const GROUPS: readonly { id: GroupId; label: string }[] = [
  { id: "tv", label: "TV" },
  { id: "bank", label: "Bank account" },
  { id: "phone", label: "Phone" },
  { id: "own", label: "On its own" },
];
/** Subscriptions people often pay for on their own, alongside their plans. */
const OWN = ["netflix", "disney-plus", "apple-tv-plus", "youtube-premium-lite", "uber-one", "amazon-prime"];
/** What a first-time visitor sees until their first tap. */
const EXAMPLE = ["sky-ultimate-tv", "monzo-perks", "netflix"];
/** The cheapest-mix example: what it costs against the bundle people reach for. */
const MIX_WISHES = ["apple-music", "apple-tv-plus"];
const MIX_BUNDLE = "apple-one";
/** The source shown as proof, if it is still in the catalogue. */
const PROOF = { from: "barclays-blue-rewards", to: "apple-tv-plus" };

const exists = (id: string) => ix.plans.has(id) || ix.perks.has(id);

function groupOf(id: string): GroupId {
  const kind = kindOf(ix, id);
  if (kind === "bank") return "bank";
  if (kind === "mobile") return "phone";
  if (kind === "tv" || kind === "broadband") return "tv";
  return "own";
}

function storedSelection(): Selection | null {
  try {
    const sel = decodeSelection(localStorage.getItem(STORAGE_KEY) ?? "");
    return sel && sel.paid.length > 0 ? sel : null;
  } catch {
    return null;
  }
}

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const count = (n: number) => WORDS[n] ?? String(n);

function list(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

type Item = { id: string; option: boolean; overlap: boolean; price: number | null };
type Block = { from: string; group: GroupId; option: boolean; items: Item[] };

/** What each switched-on plan gives, grouped by that plan: the answer's pills. */
function blocksOf(result: ReachResult, order: readonly string[]): Block[] {
  const none = new Set<string>();
  const byKey = new Map<string, Block>();
  for (const r of result.edges) {
    if (r.state !== "active" && r.state !== "option") continue;
    const option = r.state === "option";
    const key = `${r.edge.from}|${option}`;
    let block = byKey.get(key);
    if (!block) {
      block = { from: r.edge.from, group: groupOf(r.edge.from), option, items: [] };
      byKey.set(key, block);
    }
    if (block.items.some((i) => i.id === r.edge.to)) continue;
    block.items.push({
      id: r.edge.to,
      option,
      overlap: result.nodes.get(r.edge.to)?.overlap ?? false,
      price: monthlyPriceOf(ix, r.edge.to, none),
    });
  }
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i === -1 ? order.length : i;
  };
  const blocks = [...byKey.values()];
  return blocks.sort((a, b) => Number(a.option) - Number(b.option) || rank(a.from) - rank(b.from));
}

function viaNames(node: NodeResult): string[] {
  const from = node.via.filter((v) => v.state === "active" || v.state === "option").map((v) => nameOf(ix, v.edge.from));
  return [...new Set(from)];
}

function savingText(overlaps: NodeResult[]): string {
  if (overlaps.length > 1) {
    // Something you also pay for directly can be cancelled; something two of
    // your plans both include just comes twice.
    const paid = overlaps.filter((o) => o.paid).map((o) => o.name);
    const doubled = overlaps.filter((o) => !o.paid).map((o) => o.name);
    const parts: string[] = [];
    if (paid.length === 1) parts.push(`${paid[0]} already comes with your plans. You can cancel the separate one.`);
    if (paid.length > 1) parts.push(`${list(paid)} already come with your plans. You can cancel the separate ones.`);
    if (doubled.length === 1) parts.push(`${doubled[0]} comes with more than one of your plans.`);
    if (doubled.length > 1) parts.push(`${list(doubled)} each come with more than one of your plans.`);
    return parts.join(" ");
  }
  const o = overlaps[0]!;
  const via = viaNames(o);
  if (o.paid) return `${o.name} comes with ${list(via)}. You can cancel the separate one.`;
  return `${o.name} comes with both ${list(via)}. You only need one of them for it.`;
}

export function Landing() {
  const today = todayISO();
  const [stored] = useState(storedSelection);
  const [selection, setSelection] = useState<Selection>(() => stored ?? { paid: EXAMPLE.filter(exists), annual: [] });
  const [example, setExample] = useState(stored === null);
  /** New pills animate in only after a tap, never on load. */
  const [live, setLive] = useState(false);
  const result = useMemo(() => reach(ix, selection, today), [selection, today]);
  const blocks = useMemo(() => blocksOf(result, selection.paid), [result, selection.paid]);
  const answerRef = useRef<HTMLDivElement>(null);
  const peek = usePeek(answerRef);

  useEffect(() => {
    trackVisit();
    trackLcp();
  }, []);

  useEffect(() => {
    if (example) return;
    try {
      localStorage.setItem(STORAGE_KEY, encodeSelection(selection));
    } catch {
      // Storage blocked: the answer still shows, it just isn't kept.
    }
    if (selection.paid.length > 0) track("selected");
    if (result.overlaps.length > 0) track("overlap");
  }, [example, selection, result.overlaps.length]);

  // Chips stay where they are while you tap; only a new visit re-sorts them.
  const [chips] = useState(() => {
    const ids = [
      ...catalogue.plans.filter((p) => p.featured).map((p) => p.id),
      ...OWN.filter(exists),
      ...selection.paid.filter(exists),
    ];
    const out = new Map<GroupId, string[]>(GROUPS.map((g) => [g.id, []]));
    for (const id of new Set(ids)) out.get(groupOf(id))!.push(id);
    return out;
  });

  const toggle = (id: string) => {
    setLive(true);
    if (example) {
      // The first tap starts the visitor's own list.
      setExample(false);
      setSelection({ paid: [id], annual: [] });
      return;
    }
    setSelection((s) => {
      const has = s.paid.includes(id);
      return {
        ...s,
        paid: has ? s.paid.filter((x) => x !== id) : [...s.paid, id],
        annual: has ? s.annual.filter((x) => x !== id) : s.annual,
      };
    });
  };

  const paid = new Set(selection.paid);
  const n = result.includedCount;
  const twice = result.overlaps.length;
  const anything = blocks.length > 0;

  // New pills stagger within their own plan's group, so a group lower down
  // never waits on pills above it that did not change.
  const pill = (item: Item, key: string, i: number) => (
    <li
      key={key}
      className="lp-pill"
      data-twice={item.overlap}
      data-option={item.option}
      style={{ "--i": Math.min(i, 5) } as CSSProperties}
    >
      {nameOf(ix, item.id)}
      {item.overlap ? (
        <span>{result.nodes.get(item.id)?.paid ? "· you pay twice" : "· comes twice"}</span>
      ) : (
        item.price != null && <small>{formatPence(item.price)}</small>
      )}
    </li>
  );

  return (
    <>
      <main className="lp" data-live={live}>
        <div className="lp-tool">
          <div className="lp-pick">
            <p className="lp-eyebrow">I pay for</p>
            {example && <p className="lp-example">This is an example. Your first tap starts your own list.</p>}
            {GROUPS.map((g) => {
              const ids = chips.get(g.id) ?? [];
              if (ids.length === 0) return null;
              return (
                <fieldset className="lp-group" key={g.id}>
                  <legend>
                    <span className="lp-icon" data-group={g.id} aria-hidden="true">
                      <GroupIcon group={g.id} />
                    </span>
                    {g.label}
                  </legend>
                  <div className="lp-chips">
                    {ids.map((id) => (
                      <button
                        key={id}
                        type="button"
                        className="lp-chip"
                        data-group={g.id}
                        aria-pressed={paid.has(id)}
                        onClick={() => toggle(id)}
                      >
                        <Tick />
                        {nameOf(ix, id)}
                      </button>
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </div>

          <div className="lp-answer" id="answer" ref={answerRef} aria-live="polite">
            <p className="lp-eyebrow">{example ? "For example, these plans include" : "Your plans already include"}</p>
            {!anything ? (
              <>
                <p className="lp-big">Nothing yet.</p>
                <p className="lp-empty">Tap a TV, bank or phone plan you pay for. We'll show everything inside it.</p>
              </>
            ) : (
              <>
                <p className="lp-big">
                  {n} {n === 1 ? "thing" : "things"}
                  {twice > 0 ? `, and ${count(twice)} you ${result.overlaps.every((o) => o.paid) ? "pay for" : "get"} twice.` : "."}
                </p>
                {twice > 0 && (
                  <div className="lp-save">
                    {result.saving > 0 && (
                      <strong>
                        <RollingNumber pence={result.saving} />
                      </strong>
                    )}
                    <p>
                      {result.saving > 0 && <b>a month you can save</b>}
                      {savingText(result.overlaps)}
                    </p>
                  </div>
                )}
                {blocks.map((b) => (
                  <div className="lp-from" key={`${b.from}|${b.option}`}>
                    <p>
                      <i data-group={b.group} aria-hidden="true" />
                      {b.option ? `${nameOf(ix, b.from)}: you pick one` : `From ${nameOf(ix, b.from)}`}
                    </p>
                    <ul>{b.items.map((item, i) => pill(item, `${b.from}|${item.id}`, i))}</ul>
                  </div>
                ))}
              </>
            )}
            <a className="lp-more" href="/check">
              {example ? "Check my own plans" : "Open the full checker"}
              <Arrow />
            </a>
          </div>
        </div>
        <p className="lp-alt">
          Want something you don't have yet? <a href="/mix">Find the cheapest way to get it</a>
        </p>

        <MixExample today={today} />

        <section className="lp-section" id="how" aria-labelledby="how-title">
          <h2 id="how-title">How it works</h2>
          <ol className="lp-steps">
            <Step n={1} group="tv" icon={<TapIcon />}>
              Tap the plans and subscriptions you pay for.
            </Step>
            <Step n={2} group="bank" icon={<ListIcon />}>
              See everything they already include.
            </Step>
            <Step n={3} group="phone" icon={<CutIcon />}>
              Cancel what you're paying for twice.
            </Step>
          </ol>
        </section>

        <Proof />
      </main>

      <footer className="lp-footer">
        <p>Free and open source. Not affiliated with any provider. Not financial advice.</p>
        <nav aria-label="About unbundle">
          <a href="/status">Data freshness</a>
          <a href={`${REPO_URL}/issues/new?template=wrong-perk.yml`}>Report a wrong perk</a>
          <a href={REPO_URL}>GitHub</a>
        </nav>
      </footer>

      <a className="lp-peek" href="#answer" hidden={!peek}>
        <span>
          {anything ? `${n} included` : "Tap a plan you pay for"}
          {result.saving > 0 && <em> · {formatPence(result.saving)} to save</em>}
        </span>
        <b>See</b>
      </a>
    </>
  );
}

/** On phones the answer sits below the plans: a pinned summary until it scrolls into view. */
function usePeek(ref: RefObject<HTMLElement | null>): boolean {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => {
      if (e) setShow(!e.isIntersecting && e.boundingClientRect.top > 0);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return show;
}

/** A real cheapest mix, worked out now, against the bundle people usually buy. */
function MixExample({ today }: { today: string }) {
  const mix = useMemo(() => {
    const bundle = ix.plans.get(MIX_BUNDLE);
    if (!bundle?.priceMonthly || !MIX_WISHES.every(exists)) return null;
    const best = bestCombos(ix, MIX_WISHES, { today, limit: 1 }).combos[0];
    if (!best || best.monthly >= bundle.priceMonthly) return null;
    // Plans that bring something else along read first: "Blue Rewards, plus Apple Music".
    const bringsMore = (p: (typeof best.purchases)[number]) => Number(p.covers.some((c) => c !== p.id));
    const purchases = [...best.purchases].sort((a, b) => bringsMore(b) - bringsMore(a));
    const notes = purchases
      .filter((p) => ix.plans.has(p.id) && p.covers.some((c) => c !== p.id))
      .map(
        (p) =>
          `${nameOf(ix, p.id)} costs ${formatPence(p.monthly)} and includes ${list(p.covers.filter((c) => c !== p.id).map((c) => nameOf(ix, c)))}.`,
      );
    return {
      wishes: list(MIX_WISHES.map((id) => nameOf(ix, id))),
      bundle: bundle.name,
      bundlePrice: bundle.priceMonthly,
      label: purchases.map((p) => nameOf(ix, p.id)).join(", plus "),
      price: best.monthly,
      notes,
    };
  }, [today]);
  if (!mix) return null;
  return (
    <section className="lp-section lp-two" id="mix" aria-labelledby="mix-title">
      <div>
        <h2 id="mix-title">Want something new? We'll find the cheapest way.</h2>
        <p className="lp-text">
          Pick what you want. We compare every plan that includes it, including bank accounts you'd never think of.
        </p>
        <a className="lp-button" href="/mix">
          Find the cheapest mix
        </a>
      </div>
      <figure className="lp-bars">
        <figcaption>{mix.wishes}, each month</figcaption>
        <div className="lp-bar">
          <p>
            {mix.bundle} <span>{formatPence(mix.bundlePrice)}</span>
          </p>
          <i />
        </div>
        <div className="lp-bar" data-win="true">
          <p>
            {mix.label} <span>{formatPence(mix.price)}</span>
          </p>
          <i style={{ width: `${(mix.price / mix.bundlePrice) * 100}%` }} />
          {mix.notes.length > 0 && <small>{mix.notes.join(" ")}</small>}
        </div>
      </figure>
    </section>
  );
}

function Proof() {
  const edge =
    catalogue.edges.find((e) => e.from === PROOF.from && e.to === PROOF.to && e.quote) ??
    catalogue.edges.find((e) => e.quote);
  const host = edge ? new URL(edge.sourceUrl).hostname.replace(/^www\./, "") : null;
  return (
    <section className="lp-section lp-two" aria-labelledby="proof-title">
      <div>
        <h2 id="proof-title">Every answer links to the provider's own page.</h2>
        <p className="lp-text">
          {catalogue.providers.length} providers and {catalogue.plans.length} plans, last updated{" "}
          {longDate(catalogue.updatedAt)}. No sign-up, no bank linking. Your choices stay on your device.
        </p>
      </div>
      {edge && host && (
        <blockquote className="lp-quote" cite={edge.sourceUrl}>
          <p>“{edge.quote}”</p>
          <footer>
            <span className="lp-icon" data-group="bank" aria-hidden="true">
              <LinkIcon />
            </span>
            <span>
              <a href={edge.sourceUrl}>{host}</a>, checked {longDate(edge.checkedAt)}
            </span>
          </footer>
        </blockquote>
      )}
    </section>
  );
}

function Step({ n, group, icon, children }: { n: number; group: GroupId; icon: ReactNode; children: ReactNode }) {
  return (
    <li>
      <span className="lp-icon" data-group={group} aria-hidden="true">
        {icon}
      </span>
      <small>Step {n}</small>
      {children}
    </li>
  );
}

function Svg({ children, size = 20 }: { children: ReactNode; size?: number }) {
  return (
    <svg className="lp-svg" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

function GroupIcon({ group }: { group: GroupId }) {
  switch (group) {
    case "tv":
      return (
        <Svg>
          <rect x="3" y="5" width="18" height="12" rx="2.5" />
          <path d="M8 21h8M12 17v4" />
        </Svg>
      );
    case "bank":
      return (
        <Svg>
          <path d="M3.5 9.5 12 4l8.5 5.5z" />
          <path d="M6 10v7M10 10v7M14 10v7M18 10v7M4 20h16" />
        </Svg>
      );
    case "phone":
      return (
        <Svg>
          <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
          <path d="M11 18h2" />
        </Svg>
      );
    case "own":
      return (
        <Svg>
          <circle cx="12" cy="12" r="9" />
          <path d="M10 8.5v7l5.5-3.5z" />
        </Svg>
      );
  }
}

const TapIcon = () => (
  <Svg>
    <path d="M9 11.5V5.5a1.5 1.5 0 0 1 3 0V11l4.2.9a2 2 0 0 1 1.6 2.2l-.6 4.4A2.5 2.5 0 0 1 14.7 21h-3.4a2.5 2.5 0 0 1-2-1L6 15.6a1.5 1.5 0 0 1 2.2-2l.8.8" />
  </Svg>
);
const ListIcon = () => (
  <Svg>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <circle cx="4.5" cy="6" r="1" />
    <circle cx="4.5" cy="12" r="1" />
    <circle cx="4.5" cy="18" r="1" />
  </Svg>
);
const CutIcon = () => (
  <Svg>
    <circle cx="6" cy="7" r="2.5" />
    <circle cx="6" cy="17" r="2.5" />
    <path d="M8.2 8.4 20 17M8.2 15.6 20 7" />
  </Svg>
);
const LinkIcon = () => (
  <Svg size={14}>
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
    <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  </Svg>
);
const Tick = () => (
  <svg className="lp-tick" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);
const Arrow = () => (
  <svg className="lp-arrow" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path d="M3 8h9M8.5 4l4 4-4 4" />
  </svg>
);
