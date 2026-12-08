/**
 * User state: what you pay for, which of those are yearly, and an age flag.
 * Lives in localStorage and in the share URL (/s/<base64url>). Nothing
 * personal reaches the server: the Worker only decodes it to draw a preview.
 */
import type { Selection } from "./reach";

interface Wire {
  v: 1;
  p: string[];
  a?: string[];
  y?: 1;
}

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_IDS = 200;

export function encodeSelection(sel: Selection): string {
  const wire: Wire = { v: 1, p: [...new Set(sel.paid)].sort() };
  const annual = sel.annual.filter((id) => sel.paid.includes(id));
  if (annual.length) wire.a = [...new Set(annual)].sort();
  if (sel.age18to24) wire.y = 1;
  return toBase64Url(JSON.stringify(wire));
}

/** Returns null for anything that is not a well-formed selection. */
export function decodeSelection(encoded: string): Selection | null {
  try {
    if (!/^[A-Za-z0-9_-]{1,4000}$/.test(encoded)) return null;
    const wire = JSON.parse(fromBase64Url(encoded)) as Partial<Wire>;
    if (wire.v !== 1 || !Array.isArray(wire.p)) return null;
    const clean = (list: unknown): string[] =>
      Array.isArray(list)
        ? list.filter((x): x is string => typeof x === "string" && ID.test(x)).slice(0, MAX_IDS)
        : [];
    const paid = clean(wire.p);
    const annual = clean(wire.a).filter((id) => paid.includes(id));
    return { paid, annual, ...(wire.y === 1 ? { age18to24: true } : {}) };
  } catch {
    return null;
  }
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(encoded: string): string {
  const b64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
}
