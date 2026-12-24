import type { ReachResult } from "../lib/reach";
import { cancelUrlOf } from "../lib/catalogue";
import { headlineOf } from "../lib/headline";
import { formatPence } from "../lib/money";
import { Rolling, RollingNumber } from "./RollingNumber";
import { unpricedDoubles, viaText } from "./text";

interface Props {
  result: ReachResult;
  age18to24: boolean;
  showAgeToggle: boolean;
  onAge: (value: boolean) => void;
  onOpen: (id: string) => void;
  onShare: () => void;
  onExample: () => void;
}

export function SavingsPanel({ result, age18to24, showAgeToggle, onAge, onOpen, onShare, onExample }: Props) {
  const headline = headlineOf(result);
  return (
    <aside className="panel desktop-only" id="saving" tabIndex={-1} aria-label="Your saving">
      <div className="panel-head" data-kind={headline.kind}>
        {/* One number throughout, so it rolls on from whatever it last said. */}
        {headline.kind === "count" ? (
          <Rolling text={String(headline.count)} className="saving-number" />
        ) : (
          <RollingNumber pence={headline.kind === "empty" ? 0 : headline.pence} className="saving-number" />
        )}
        {headline.kind === "twice" && (
          <p className="saving-caption">
            a month you pay twice. <b>That's {formatPence(headline.yearly)} a year.</b>
          </p>
        )}
        {headline.kind === "included" && (
          <p className="saving-caption">a month at least, already paid for</p>
        )}
        {headline.kind === "count" && (
          <p className="saving-caption">{headline.count === 1 ? "perk" : "perks"} already included</p>
        )}
        {headline.kind === "empty" && (
          <p className="saving-caption">Tap a plan on the left. Its lines light up to everything it includes.</p>
        )}
        {unpricedDoubles(result) && <p className="saving-caption">{unpricedDoubles(result)}</p>}
      </div>

      {headline.kind === "empty" ? (
        <button type="button" className="secondary-button" onClick={onExample}>
          Show me an example
        </button>
      ) : (
        <>
          <Overlaps result={result} onOpen={onOpen} />
          <p className="included">
            <Rolling text={String(result.includedCount)} className="included-number" />
            <span className="saving-caption">
              {result.includedCount === 1 ? "perk" : "perks"} included
              {headline.kind === "twice" && result.includedValue > 0 && `, worth at least ${formatPence(result.includedValue)} a month`}
            </span>
          </p>
        </>
      )}

      <Legend />
      {showAgeToggle && (
        <label className="check">
          <input type="checkbox" checked={age18to24} onChange={(e) => onAge(e.target.checked)} />
          I'm aged 18 to 24
        </label>
      )}
      {headline.kind !== "empty" && (
        <button type="button" className="primary-button" onClick={onShare}>
          Share my graph
        </button>
      )}
    </aside>
  );
}

export function Overlaps({ result, onOpen }: { result: ReachResult; onOpen: (id: string) => void }) {
  if (result.overlaps.length === 0) return <p className="empty-note">Nothing paid twice. Good going.</p>;
  return (
    <ul className="overlaps" aria-label="Things you get more than once">
      {result.overlaps.map((n) => {
        const cancel = n.paid ? cancelUrlOf(n.id) : null;
        return (
          <li key={n.id} className="overlap-card">
            <button type="button" className="overlap-open" onClick={() => onOpen(n.id)}>
              <span className="overlap-head">
                <span className="overlap-name">
                  {n.name} <span className="badge">×{n.count}</span>
                </span>
                {n.saving > 0 && <span className="overlap-price tabular">{formatPence(n.saving)}</span>}
              </span>
              <span className="overlap-via">{viaText(n)}</span>
            </button>
            {cancel && (
              <a className="cancel-link" href={cancel} target="_blank" rel="noopener noreferrer">
                How to cancel<span className="visually-hidden"> {n.name}</span>
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Legend() {
  return (
    <ul className="legend" aria-label="Key">
      <li>
        <svg aria-hidden="true" width="36" height="4">
          <line x1="2" y1="2" x2="34" y2="2" className="legend-line" />
        </svg>
        Included
      </li>
      <li>
        <svg aria-hidden="true" width="36" height="4">
          <line x1="2" y1="2" x2="34" y2="2" className="legend-line dashed" />
        </svg>
        Pick one, trial or conditions apply
      </li>
      <li>
        <span className="legend-swatch" aria-hidden="true" />
        You get it more than once
      </li>
    </ul>
  );
}
