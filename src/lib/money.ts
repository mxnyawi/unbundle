/** Pounds with pence, always: £4.99, £0.00, £1,234.50. */
export function formatPence(pence: number): string {
  const pounds = Math.abs(pence) / 100;
  const text = pounds.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${pence < 0 ? "−" : ""}£${text}`;
}

/** "checked 3 days ago" from an ISO date. */
export function checkedAgo(iso: string | null | undefined, today: string): string {
  if (!iso) return "not yet checked";
  const days = Math.round((Date.parse(today) - Date.parse(iso)) / 86_400_000);
  if (days <= 0) return "checked today";
  if (days === 1) return "checked yesterday";
  if (days < 60) return `checked ${days} days ago`;
  const months = Math.round(days / 30);
  return `checked ${months} months ago`;
}

export function todayISO(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** "8 December 2026" from an ISO date. */
export function longDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
