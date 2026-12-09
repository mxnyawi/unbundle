/**
 * Turning a source page into comparable text, and checking that a quote is on
 * it. Comparison ignores case, punctuation and spacing, so "£9 a month." and
 * "£9 a month" match, but every word must appear in the same order.
 */

const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ensp: " ",
  emsp: " ",
  thinsp: " ",
  pound: "£",
  euro: "€",
  ndash: "-",
  mdash: "-",
  lsquo: "'",
  rsquo: "'",
  ldquo: '"',
  rdquo: '"',
  hellip: "…",
  trade: "™",
  reg: "®",
  copy: "©",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === "#") {
      const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : whole;
    }
    return NAMED[code.toLowerCase()] ?? whole;
  });
}

/** Visible text of an HTML page: scripts, styles and tags removed, entities decoded. */
export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

/** Markdown (from AI.toMarkdown) to plain text: link targets and markup dropped. */
export function markdownToText(md: string): string {
  return md
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`#>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Lowercase words and numbers only; everything else becomes one space. */
export function loose(s: string): string {
  return decodeEntities(s)
    .toLowerCase()
    .replace(/[‘’‛′]/g, "'")
    .replace(/'/g, "")
    .replace(/[^a-z0-9£€%+]+/g, " ")
    .trim();
}

/**
 * A quote may join separate passages of the same page with "…" or "...".
 * Each passage of 8+ characters must be on the page.
 */
export function quoteFragments(quote: string): string[] {
  return quote
    .split(/…|\.{3}/)
    .map(loose)
    .filter((f) => f.length >= 8);
}

/** `text` must already be passed through `loose`. */
export function hasQuote(looseText: string, quote: string): boolean {
  const fragments = quoteFragments(quote);
  if (fragments.length === 0) return false;
  const padded = ` ${looseText} `;
  return fragments.every((f) => padded.includes(` ${f} `));
}

export async function fingerprint(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** "£9", "£9.00", "£4.99" from pence: the forms a page may use. */
export function priceForms(pence: number): string[] {
  const pounds = Math.floor(pence / 100);
  const p = pence % 100;
  const forms = [`£${pounds}.${String(p).padStart(2, "0")}`];
  if (p === 0) forms.push(`£${pounds}`);
  return forms.map(loose);
}

/**
 * Does the quote state this price? "£14", "£14pm" and "£4.99/mo" all count.
 * A price of nothing must be said too: "£0" or "no monthly fee".
 */
export function quoteStatesPrice(quote: string, pence: number): boolean {
  const q = loose(quote);
  if (pence === 0) return /(?:^| )(?:£0(?: 00)?|no (?:monthly |annual |account )?fee)(?= |$)/.test(q);
  // "£9" must not be the start of "£9.99", which loose() writes as "£9 99".
  return priceForms(pence).some((f) =>
    new RegExp(`(?:^| )${f.replace(/[.+]/g, "\\$&")}(?:pm|pcm|pw|pa)?(?= |$)(?! \\d\\d(?: |$))`).test(q),
  );
}

/**
 * The site a URL belongs to: its host without subdomains, so www.sky.com and
 * help.sky.com are both "sky.com". Good enough for the .com and .co.uk hosts
 * the catalogue cites; it is a guard against a source on someone else's site.
 */
export function siteOf(url: string): string {
  const labels = new URL(url).hostname.toLowerCase().split(".");
  const twoPart = labels.length > 2 && /^(co|org|ac|gov|net|me|ltd|plc)$/.test(labels[labels.length - 2]!) && labels[labels.length - 1] === "uk";
  return labels.slice(twoPart ? -3 : -2).join(".");
}

/**
 * What a page says closest to a quote it no longer has: the text around the
 * first of the quote's prices or longer words found there. `looseText` and
 * the result are in loose() form. Null when nothing of the quote is there.
 */
export function nearest(looseText: string, quote: string, pence: number | null = null, span = 110): string | null {
  const words = loose(quote)
    .split(" ")
    .filter((w) => w.length >= 5 || w.startsWith("£"));
  for (const anchor of [...(pence == null ? [] : priceForms(pence)), ...words]) {
    const at = ` ${looseText} `.indexOf(` ${anchor} `);
    if (at < 0) continue;
    return looseText.slice(Math.max(0, at - span), at + anchor.length + span).trim();
  }
  return null;
}
