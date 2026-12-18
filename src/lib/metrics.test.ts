import { describe, expect, it } from 'vitest';
import { cancellationRate, conversionRate, fillRate, percentChange, revenuePerRegistration, sumTotals, toDailySeries } from './metrics';

const t = (views: number, registrations: number, cancellations: number, revenueCents: number) => ({ views, registrations, cancellations, revenueCents });

describe('metrics', () => {
  it('adds totals together', () => {
    expect(sumTotals([t(1000, 40, 2, 80_000), t(500, 10, 0, 20_000)])).toEqual(t(1500, 50, 2, 100_000));
    expect(sumTotals([])).toEqual(t(0, 0, 0, 0));
  });

  it('computes conversion, cancellation and revenue per registration', () => {
    const x = t(2_000, 50, 5, 125_000);
    expect(conversionRate(x)).toBeCloseTo(0.025);
    expect(cancellationRate(x)).toBeCloseTo(0.1);
    expect(revenuePerRegistration(x)).toBe(2_500);
  });

  it('returns null instead of dividing by zero', () => {
    const none = t(0, 0, 0, 0);
    expect([conversionRate(none), cancellationRate(none), revenuePerRegistration(none), fillRate(0, 0)]).toEqual([null, null, null, null]);
  });

  it('caps the fill rate at 100%', () => {
    expect(fillRate(30, 120)).toBeCloseTo(0.25);
    expect(fillRate(130, 120)).toBe(1);
  });

  it('computes percent change and handles missing baselines', () => {
    expect(percentChange(120, 100)).toBeCloseTo(0.2);
    expect(percentChange(80, 100)).toBeCloseTo(-0.2);
    expect(percentChange(50, 0)).toBeNull();
    expect(percentChange(null, 10)).toBeNull();
  });

  it('groups rows by day and fills gaps with zeros', () => {
    const series = toDailySeries(
      [
        { date: '2026-01-01', ...t(100, 4, 0, 1_000) },
        { date: '2026-01-01', ...t(50, 2, 1, 500) },
        { date: '2026-01-03', ...t(10, 0, 0, 0) },
      ],
      ['2026-01-01', '2026-01-02', '2026-01-03'],
    );
    expect(series).toEqual([
      { date: '2026-01-01', ...t(150, 6, 1, 1_500) },
      { date: '2026-01-02', ...t(0, 0, 0, 0) },
      { date: '2026-01-03', ...t(10, 0, 0, 0) },
    ]);
  });
});
