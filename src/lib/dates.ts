/** Date helpers that work on plain YYYY-MM-DD strings, so there are no time-zone surprises. */

const pad = (n: number) => String(n).padStart(2, '0');

/** Today's date in the browser's local time zone. */
export function todayIso(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** The `days` dates that end on `endIso`, oldest first. */
export function lastNDays(endIso: string, days: number): string[] {
  return Array.from({ length: days }, (_, i) => addDays(endIso, i - days + 1));
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return addDays(value, 0) === value;
}
