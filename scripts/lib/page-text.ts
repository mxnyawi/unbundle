/**
 * Fetch a source page as plain text from Node, the way the Worker does it:
 * the same honest user agent, and no retries around a refusal. PDFs are read
 * with unpdf here; the Worker uses Workers AI toMarkdown for them.
 */
import { extractText, getDocumentProxy } from "unpdf";
import { htmlToText } from "../../worker/refresh/text";
import { movedSite, refusal, USER_AGENT } from "../../worker/refresh/fetch";

export type PageText = { ok: true; text: string } | { ok: false; reason: string };

const cache = new Map<string, Promise<PageText>>();

export function pageText(url: string): Promise<PageText> {
  let hit = cache.get(url);
  if (!hit) {
    hit = load(url);
    cache.set(url, hit);
  }
  return hit;
}

async function load(url: string): Promise<PageText> {
  let res: Response;
  try {
    res = await fetch(url, { headers: { "user-agent": USER_AGENT }, redirect: "follow", signal: AbortSignal.timeout(30_000) });
  } catch (e) {
    return { ok: false, reason: `network: ${(e as Error).message}` };
  }
  if (!res.ok) return { ok: false, reason: `HTTP ${res.status}` };
  if (movedSite(url, res.url)) return { ok: false, reason: "redirected to another site" };
  const type = res.headers.get("content-type") ?? "";
  if (type.includes("pdf") || new URL(url).pathname.toLowerCase().endsWith(".pdf")) {
    const pdf = await getDocumentProxy(new Uint8Array(await res.arrayBuffer()));
    const { text } = await extractText(pdf, { mergePages: true });
    return { ok: true, text: String(text).replace(/\s+/g, " ").trim() };
  }
  const text = htmlToText(await res.text());
  return refusal(text) ? { ok: false, reason: "refused with an error page" } : { ok: true, text };
}
