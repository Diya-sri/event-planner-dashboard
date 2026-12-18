import { describe, expect, it } from 'vitest';
import { buildEventSchema, defaultFormValues, toEventInput, type EventFormValues } from './schema';

const today = '2026-12-01';
const valid: EventFormValues = { ...defaultFormValues(today), name: 'Winter Design Meetup', category: 'meetup', topics: ['design'], city: 'Chicago' };

function errorsFor(values: Partial<EventFormValues>, opts = {}) {
  const result = buildEventSchema({ today, ...opts }).safeParse({ ...valid, ...values });
  if (result.success) return {};
  return Object.fromEntries(result.error.issues.map((i) => [i.path.join('.'), i.message]));
}

describe('event schema', () => {
  it('accepts a complete event and converts dollars to cents', () => {
    const result = buildEventSchema({ today }).parse({ ...valid, price: 24.99, earlyBirdPrice: 19.5, endDate: '2026-12-16' });
    expect(toEventInput(result)).toMatchObject({ name: 'Winter Design Meetup', priceCents: 2499, earlyBirdCents: 1950, city: 'Chicago', endDate: '2026-12-16' });
  });

  it('drops the city for online events and the prices for free ones', () => {
    const result = buildEventSchema({ today }).parse({ ...valid, format: 'online', ticketType: 'free', earlyBirdPrice: 10 });
    expect(toEventInput(result)).toMatchObject({ city: null, priceCents: 0, earlyBirdCents: null, endDate: null });
  });

  it('checks required fields and limits', () => {
    expect(errorsFor({ name: '  ab ' }).name).toBe('Name must be at least 3 characters');
    expect(errorsFor({ category: undefined }).category).toBe('Choose a category');
    expect(errorsFor({ topics: [] }).topics).toBe('Pick at least one topic');
    expect(errorsFor({ topics: ['tech', 'design', 'music', 'food'] }).topics).toBe('Pick up to 3 topics');
    expect(errorsFor({ capacity: Number.NaN }).capacity).toBe('Enter how many people can attend');
    expect(errorsFor({ capacity: 0 }).capacity).toBe('Capacity must be at least 1');
  });

  it('needs a city unless the event is online', () => {
    expect(errorsFor({ city: '' }).city).toBe('Choose a city for in-person and hybrid events');
    expect(errorsFor({ city: '', format: 'hybrid' }).city).toBe('Choose a city for in-person and hybrid events');
    expect(errorsFor({ city: '', format: 'online' })).toEqual({});
  });

  it('checks ticket prices only for paid events', () => {
    expect(errorsFor({ price: Number.NaN }).price).toBe('Enter a ticket price, or make the event free');
    expect(errorsFor({ price: 0.5 }).price).toBe('Ticket price must be between $1 and $5,000');
    expect(errorsFor({ price: 20, earlyBirdPrice: 25 }).earlyBirdPrice).toBe('Early-bird price must be more than $0 and less than the ticket price');
    expect(errorsFor({ ticketType: 'free', price: Number.NaN })).toEqual({});
  });

  it('checks the dates', () => {
    expect(errorsFor({ startDate: '2026-11-30' }).startDate).toBe("Start date can't be in the past");
    expect(errorsFor({ endDate: '2026-12-10' }).endDate).toBe("End date can't be before the start date");
    expect(errorsFor({ startDate: '2026-10-01' }, { originalStartDate: '2026-10-01' })).toEqual({});
  });
});
