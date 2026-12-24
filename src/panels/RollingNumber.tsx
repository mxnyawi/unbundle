import { formatPence } from "../lib/money";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

/**
 * A figure that rolls to its new value. Each digit is a vertical strip of 0–9
 * moved with a transform; tabular figures keep the width fixed. Digits are
 * keyed from the right so the pence never jump when pounds gain a digit.
 */
export function Rolling({ text, className }: { text: string; className?: string }) {
  const chars = [...text];
  return (
    <span className={className}>
      <span className="visually-hidden">{text}</span>
      <span className="roll" aria-hidden="true">
        {chars.map((ch, i) => {
          const key = chars.length - i;
          if (!/\d/.test(ch)) return <span key={`s${key}`}>{ch}</span>;
          return (
            <span key={`d${key}`} className="roll-digit">
              <span className="roll-strip" style={{ transform: `translateY(-${Number(ch) * 10}%)` }}>
                {DIGITS.map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}

export function RollingNumber({ pence, className }: { pence: number; className?: string }) {
  return <Rolling text={formatPence(pence)} {...(className ? { className } : {})} />;
}
