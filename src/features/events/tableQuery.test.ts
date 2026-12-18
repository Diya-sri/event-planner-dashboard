import { describe, expect, it } from 'vitest';
import type { EventRow, Totals } from '../../types';
import { DEFAULT_QUERY, applyQuery, parseQuery, toSearchParams } from './tableQuery';

const totals = (views: number, registrations: number, revenueCents: number): Totals => ({ views, registrations, cancellations: 0, revenueCents });

function row(id: string, name: string, patch: Partial<EventRow> = {}, last30 = totals(1000, 20, 40_000)): EventRow {
  return {
    id, name, category: 'meetup', status: 'open', format: 'in_person', city: 'Austin', capacity: 100,
    ticketType: 'paid', priceCents: 2000, earlyBirdCents: null, startDate: '2026-12-10', endDate: null,
    topics: ['tech'], createdAt: '2026-11-01T00:00:00Z', seatsTaken: 20, last30, ...patch,
  };
}

const rows = [
  row('evt_001', 'Alpha Workshop', { status: 'closed', category: 'workshop', startDate: '2026-12-20', seatsTaken: 10 }, totals(500, 5, 10_000)),
  row('evt_002', 'Bravo Conference', { category: 'conference', format: 'online', city: null, startDate: '2026-12-05', seatsTaken: 90 }, totals(9000, 90, 900_000)),
  row('evt_003', 'Charlie Social', { status: 'draft', category: 'social', startDate: '2027-01-15', seatsTaken: 0 }, totals(0, 0, 0)),
  row('evt_004', 'Delta Meetup', { city: 'Seattle', startDate: '2026-12-12' }),
];
const names = (r: EventRow[]) => r.map((x) => x.name);

describe('applyQuery', () => {
  it('filters by search text, status and category', () => {
    expect(names(applyQuery(rows, { ...DEFAULT_QUERY, q: 'seattle' }).pageRows)).toEqual(['Delta Meetup']);
    expect(names(applyQuery(rows, { ...DEFAULT_QUERY, q: 'online' }).pageRows)).toEqual(['Bravo Conference']);
    expect(names(applyQuery(rows, { ...DEFAULT_QUERY, q: 'evt_001' }).pageRows)).toEqual(['Alpha Workshop']);
    expect(applyQuery(rows, { ...DEFAULT_QUERY, status: 'closed' }).total).toBe(1);
    expect(applyQuery(rows, { ...DEFAULT_QUERY, category: 'meetup' }).total).toBe(1);
  });

  it('sorts by date first, soonest at the top, and both ways by other columns', () => {
    expect(names(applyQuery(rows, DEFAULT_QUERY).pageRows)).toEqual(['Bravo Conference', 'Delta Meetup', 'Alpha Workshop', 'Charlie Social']);
    expect(names(applyQuery(rows, { ...DEFAULT_QUERY, sort: 'revenue', dir: 'desc' }).pageRows)).toEqual([
      'Bravo Conference', 'Delta Meetup', 'Alpha Workshop', 'Charlie Social',
    ]);
    expect(names(applyQuery(rows, { ...DEFAULT_QUERY, sort: 'name', dir: 'desc' }).pageRows)).toEqual([
      'Delta Meetup', 'Charlie Social', 'Bravo Conference', 'Alpha Workshop',
    ]);
  });

  it('keeps rows with no value last in either direction', () => {
    // A draft has no seats filled and no page views, so no fill rate or conversion.
    for (const dir of ['asc', 'desc'] as const) {
      expect(names(applyQuery(rows, { ...DEFAULT_QUERY, sort: 'fill', dir }).pageRows).at(-1)).toBe('Charlie Social');
      expect(names(applyQuery(rows, { ...DEFAULT_QUERY, sort: 'conversion', dir }).pageRows).at(-1)).toBe('Charlie Social');
    }
  });

  it('paginates and clamps a page number that is too high', () => {
    const page = applyQuery(rows, { ...DEFAULT_QUERY, page: 9 }, 3);
    expect(page.pageCount).toBe(2);
    expect(page.page).toBe(2);
    expect(page.pageRows).toHaveLength(1);
  });
});

describe('URL state', () => {
  it('round-trips through search params and leaves defaults out', () => {
    const query = { ...DEFAULT_QUERY, q: 'jazz', status: 'open' as const, sort: 'fill' as const, dir: 'desc' as const, page: 2 };
    const params = toSearchParams(query);
    expect(params.toString()).toBe('q=jazz&status=open&sort=fill&dir=desc&page=2');
    expect(parseQuery(params)).toEqual(query);
    expect(toSearchParams(DEFAULT_QUERY).toString()).toBe('');
  });

  it('falls back to defaults for invalid values', () => {
    expect(parseQuery(new URLSearchParams('status=deleted&sort=hack&dir=up&page=-3&category=x'))).toEqual(DEFAULT_QUERY);
  });
});
