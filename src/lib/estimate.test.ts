import { describe, expect, it } from 'vitest';
import { EARLY_BIRD_SHARE, estimateEvent } from './estimate';

const base = { capacity: 200, ticketType: 'paid' as const, price: 40 };

describe('estimateEvent', () => {
  it('never expects more registrations than seats', () => {
    for (const ticketType of ['paid', 'free'] as const) {
      const e = estimateEvent({ ...base, ticketType });
      expect(e.registrationsHigh).toBeLessThanOrEqual(200);
      expect(e.registrationsLow).toBeLessThanOrEqual(e.registrationsHigh);
      expect(e.attendanceHigh).toBeLessThanOrEqual(e.registrationsHigh);
    }
  });

  it('expects more no-shows and no revenue for free events', () => {
    const paid = estimateEvent(base);
    const free = estimateEvent({ ...base, ticketType: 'free' });
    expect(free.revenueHighCents).toBe(0);
    expect(free.attendanceLow / free.registrationsLow).toBeLessThan(paid.attendanceLow / paid.registrationsLow);
  });

  it('lowers revenue when part of the tickets sell at the early-bird price', () => {
    const full = estimateEvent(base);
    const early = estimateEvent({ ...base, earlyBirdPrice: 30 });
    expect(early.revenueHighCents).toBeLessThan(full.revenueHighCents);
    expect(early.revenueHighCents).toBe(Math.round(full.registrationsHigh * (40 * (1 - EARLY_BIRD_SHARE) + 30 * EARLY_BIRD_SHARE) * 100));
  });

  it('survives empty or invalid numbers while the form is being filled in', () => {
    const e = estimateEvent({ ...base, capacity: Number.NaN, price: Number.NaN });
    expect(e).toEqual({ registrationsLow: 0, registrationsHigh: 0, attendanceLow: 0, attendanceHigh: 0, revenueLowCents: 0, revenueHighCents: 0 });
  });
});
