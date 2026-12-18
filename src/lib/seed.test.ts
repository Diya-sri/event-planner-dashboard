import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { HISTORY_DAYS, createSeed } from './seed';

describe('createSeed', () => {
  const today = '2026-12-01';
  const { events, metrics } = createSeed(today);

  it('is deterministic for the same date and seed', () => {
    expect(createSeed(today)).toEqual({ events, metrics });
    expect(createSeed(today, 7)).not.toEqual({ events, metrics });
  });

  it('creates a realistic mix of events', () => {
    expect(events).toHaveLength(24);
    const count = (status: string) => events.filter((e) => e.status === status).length;
    expect([count('open'), count('closed'), count('past'), count('draft')]).toEqual([10, 4, 6, 4]);
    expect(new Set(events.map((e) => e.id)).size).toBe(24);
    for (const e of events) {
      expect(e.status === 'past' ? e.startDate < today : e.startDate > today).toBe(true);
      expect(e.city === null).toBe(e.format === 'online');
      expect(e.priceCents === 0).toBe(e.ticketType === 'free');
      if (e.earlyBirdCents !== null) expect(e.earlyBirdCents).toBeLessThan(e.priceCents);
    }
  });

  it('only records registrations before the event and within capacity', () => {
    const byId = new Map(events.map((e) => [e.id, e]));
    const seats = new Map<string, number>();
    for (const m of metrics) {
      const e = byId.get(m.eventId)!;
      expect(e.status).not.toBe('draft');
      expect(m.date < e.startDate).toBe(true);
      expect(m.date <= today).toBe(true);
      expect(m.date > addDays(today, -HISTORY_DAYS)).toBe(true);
      expect(m.registrations).toBeLessThanOrEqual(m.views);
      expect(m.cancellations).toBeLessThanOrEqual(m.registrations);
      seats.set(e.id, (seats.get(e.id) ?? 0) + m.registrations - m.cancellations);
    }
    for (const [id, taken] of seats) expect(taken).toBeLessThanOrEqual(byId.get(id)!.capacity);
  });
});
