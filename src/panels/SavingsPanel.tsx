import type { ReachResult } from "../lib/reach";
import { RollingNumber } from "./RollingNumber";
import { formatPence } from "../lib/money";
import { unpricedDoubles, viaText } from "./text";

interface Props {
  result: ReachResult;
  age18to24: boolean;
  showAgeToggle: boolean;
  onAge: (value: boolean) => void;
  onOpen: (id: string) => void;
  onShare: () => void;
}

export function SavingsPanel({ result, age18to24, showAgeToggle, onAge, onOpen, onShare }: Props) {
  return (
    <aside className="panel desktop-only" id="saving" tabIndex={-1} aria-label="Your saving">
      <div>
        <RollingNumber pence={result.saving} className="saving-number" />
        <div className="saving-caption">a month you pay twice</div>
        {unpricedDoubles(result) && <div className="saving-caption">{unpricedDoubles(result)}</div>}
      </div>
      <Overlaps result={result} onOpen={onOpen} />
      <div className="included">
        <span className="included-number tabular">{result.includedCount}</span>
        <span className="saving-caption">
          perks included, free
          {result.includedValue > 0 && (
            <>
              <br />
              worth at least {formatPence(result.includedValue)} a month
            </>
          )}
        </span>
      </div>
      <Legend />
      {showAgeToggle && (
        <label className="check">
          <input type="checkbox" checked={age18to24} onChange={(e) => onAge(e.target.checked)} />
          I'm aged 18 to 24
        </label>
      )}
      <button type="button" className="primary-button" onClick={onShare} disabled={result.saving === 0 && result.includedCount === 0}>
        Share my graph
      </button>
    </aside>
  );
}

export function Overlaps({ result, onOpen }: { result: ReachResult; onOpen: (id: string) => void }) {
  if (result.overlaps.length === 0) return <p className="empty-note">No doubles yet.</p>;
  return (
    <ul className="overlaps" aria-label="Things you get more than once">
      {result.overlaps.map((n) => (
        <li key={n.id}>
          <button type="button" className="overlap-card" onClick={() => onOpen(n.id)}>
            <span className="overlap-head">
              <span className="overlap-name">{n.name}</span>
              <span className="overlap-times tabular">×{n.count}</span>
            </span>
            <span className="overlap-via">{viaText(n)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Legend() {
  return (
    <ul className="legend" aria-label="Key">
      <li>
        <svg aria-hidden="true" width="36" height="4">
          <line x1="2" y1="2" x2="34" y2="2" stroke="#2E4BFF" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        Included
      </li>
      <li>
        <svg aria-hidden="true" width="36" height="4">
          <line x1="2" y1="2" x2="34" y2="2" stroke="#2E4BFF" strokeWidth="2.5" strokeDasharray="2 6" strokeLinecap="round" />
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
