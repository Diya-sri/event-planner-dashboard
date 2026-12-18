import type { DailyPoint, Totals } from '../types';

export const emptyTotals = (): Totals => ({ views: 0, registrations: 0, cancellations: 0, revenueCents: 0 });

export function sumTotals(rows: readonly Totals[]): Totals {
  return rows.reduce<Totals>(
    (acc, r) => ({
      views: acc.views + r.views,
      registrations: acc.registrations + r.registrations,
      cancellations: acc.cancellations + r.cancellations,
      revenueCents: acc.revenueCents + r.revenueCents,
    }),
    emptyTotals(),
  );
}

/** Share of page views that turned into a registration (0.05 = 5%). Null when nobody viewed the page. */
export const conversionRate = (t: Totals): number | null => (t.views > 0 ? t.registrations / t.views : null);

/** Share of registrations that were cancelled. */
export const cancellationRate = (t: Totals): number | null =>
  t.registrations > 0 ? t.cancellations / t.registrations : null;

/** Average revenue per registration, in cents. */
export const revenuePerRegistration = (t: Totals): number | null =>
  t.registrations > 0 ? t.revenueCents / t.registrations : null;

/** How full an event is (0.8 = 80% of seats taken). */
export const fillRate = (seatsTaken: number, capacity: number): number | null =>
  capacity > 0 ? Math.min(seatsTaken / capacity, 1) : null;

/** Change from `previous` to `current` as a ratio (0.1 = +10%). Null when there is nothing to compare against. */
export function percentChange(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous === 0) return null;
  return (current - previous) / previous;
}

/** Groups metric rows by date and fills days with no activity with zeros. */
export function toDailySeries<T extends Totals & { date: string }>(rows: readonly T[], dates: readonly string[]): DailyPoint[] {
  const byDate = new Map<string, Totals>();
  for (const row of rows) {
    const prev = byDate.get(row.date) ?? emptyTotals();
    byDate.set(row.date, sumTotals([prev, row]));
  }
  return dates.map((date) => ({ date, ...(byDate.get(date) ?? emptyTotals()) }));
}
