/**
 * Fetch a provider's page as plain text. We ask once, with an honest user
 * agent, and accept the answer: a refusal is recorded, never worked around.
 * PDFs are converted with Workers AI toMarkdown, which runs off the Worker's
 * CPU budget and costs no neurons.
 */
import { htmlToText, markdownToText, siteOf } from "./text";

export const USER_AGENT = "unbundle-freshness/1.0 (+https://github.com/mxnyawi/unbundle)";

/**
 * What we ask for. Some sites (Uber) answer a request that accepts "anything" with HTTP
 * 406, so say plainly that we want a page, in British English.
 */
export const FETCH_HEADERS = {
  "user-agent": USER_AGENT,
  accept: "text/html,application/xhtml+xml,application/pdf;q=0.9,*/*;q=0.5",
  "accept-language": "en-GB,en;q=0.9",
};

/** Pages larger than this are cut, to keep the cron inside its CPU budget. */
export const MAX_BYTES = 1_500_000;

export type Fetched =
  | { ok: true; text: string; /** Where the page was finally read, when a redirect moved it. */ finalUrl?: string }
  | { ok: false; status: number | null; reason: string };

/** The slice of the Workers AI binding we use here; a plain interface so tests can fake it. */
export interface ToMarkdown {
  toMarkdown(files: { name: string; blob: Blob }[]): Promise<{ format: string; data?: string; error?: string }[]>;
}

export async function fetchSourceText(url: string, ai: ToMarkdown | undefined, fetcher: typeof fetch = fetch): Promise<Fetched> {
  let res: Response;
  try {
    res = await fetcher(url, {
      headers: FETCH_HEADERS,
      redirect: "follow",
      signal: AbortSignal.timeout(20_000),
    });
  } catch (e) {
    return { ok: false, status: null, reason: `network: ${(e as Error).message}` };
  }
  if (!res.ok) {
    await res.body?.cancel();
    return { ok: false, status: res.status, reason: `HTTP ${res.status}` };
  }
  // A redirect to another site (a login or consent page) is not the source.
  if (movedSite(url, res.url)) {
    await res.body?.cancel();
    return { ok: false, status: res.status, reason: "redirected to another site" };
  }

  const type = res.headers.get("content-type") ?? "";
  const isPdf = type.includes("pdf") || new URL(url).pathname.toLowerCase().endsWith(".pdf");
  if (isPdf) {
    if (!ai) return { ok: false, status: res.status, reason: "PDF needs the AI binding" };
    const blob = new Blob([await res.arrayBuffer()], { type: "application/pdf" });
    let doc: Awaited<ReturnType<ToMarkdown["toMarkdown"]>>[number] | undefined;
    try {
      [doc] = await ai.toMarkdown([{ name: "source.pdf", blob }]);
    } catch (e) {
      return { ok: false, status: res.status, reason: `PDF conversion failed: ${(e as Error).message}` };
    }
    if (!doc || doc.format === "error" || typeof doc.data !== "string") {
      return { ok: false, status: res.status, reason: `PDF conversion failed: ${doc?.error ?? "no result"}` };
    }
    return { ok: true, text: markdownToText(doc.data), ...(res.url && res.url !== url ? { finalUrl: res.url } : {}) };
  }

  const html = await res.text();
  const text = htmlToText(html.length > MAX_BYTES ? html.slice(0, MAX_BYTES) : html);
  if (refusal(text)) return { ok: false, status: res.status, reason: "refused with an error page" };
  return { ok: true, text, ...(res.url && res.url !== url ? { finalUrl: res.url } : {}) };
}

/**
 * Some sites answer automated requests with an error or challenge page and a
 * 200 status. Treat that as a refusal, so claims are never taken down
 * because a page we could not really read lacked their quote.
 */
export function refusal(text: string): boolean {
  if (text.length > 6000) return false;
  return /\b(Error 1007|Access Denied|Request unsuccessful|Pardon Our Interruption|Just a moment\.\.\.|Attention Required|verify you are (a )?human|enable JavaScript and cookies|captcha)/i.test(text);
}

/** Did a redirect leave the site that was asked for? */
export function movedSite(asked: string, final: string): boolean {
  if (!final) return false;
  try {
    return siteOf(final) !== siteOf(asked);
  } catch {
    return false;
  }
}
