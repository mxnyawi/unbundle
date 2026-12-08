/**
 * Anonymous counts for the PRD's success metrics. Each event is sent at most
 * once per page load, carries no identifier, and sets no cookie. Visitors
 * with Global Privacy Control or Do Not Track on send nothing.
 */
type MetricEvent = "session" | "selected" | "overlap" | "shared" | "lcp-good" | "lcp-poor";

const sent = new Set<MetricEvent>();

function optedOut(): boolean {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  return n.globalPrivacyControl === true || n.doNotTrack === "1";
}

export function track(event: MetricEvent) {
  if (sent.has(event) || typeof navigator === "undefined" || optedOut() || !navigator.sendBeacon) return;
  sent.add(event);
  navigator.sendBeacon(`/api/event?e=${event}`);
}

/**
 * One "session" per visit, not per page: going from the landing page to a
 * tool is still one visit. The flag lives only as long as the tab.
 */
export function trackVisit() {
  try {
    if (sessionStorage.getItem("unbundle:visit")) return;
    sessionStorage.setItem("unbundle:visit", "1");
  } catch {
    // Storage blocked: count the page as before.
  }
  track("session");
}

/** Largest Contentful Paint against the PRD's 2.0 s target, sent when the page is hidden. */
export function trackLcp() {
  if (typeof PerformanceObserver === "undefined") return;
  let lcp = 0;
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) lcp = entry.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
  } catch {
    return;
  }
  addEventListener(
    "visibilitychange",
    () => {
      if (document.visibilityState === "hidden" && lcp > 0) track(lcp < 2000 ? "lcp-good" : "lcp-poor");
    },
    { once: true },
  );
}
