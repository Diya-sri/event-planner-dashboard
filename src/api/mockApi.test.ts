import { describe, expect, it } from 'vitest';
import type { EventInput } from '../types';
import { ApiError, STORAGE_KEY, createMockApi } from './mockApi';

const today = '2026-12-01';
const input: EventInput = {
  name: 'Brand New Event', category: 'workshop', format: 'in_person', city: 'Toronto', capacity: 40, ticketType: 'paid',
  priceCents: 3000, earlyBirdCents: null, startDate: '2026-12-20', endDate: null, topics: ['tech'],
};

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, v),
  };
}

const newApi = (storage: Storage | null = null) => createMockApi({ today, latencyMs: 0, storage });

describe('mock API', () => {
  it('lists events with 30-day totals and seats taken', async () => {
    const rows = await newApi().listEvents();
    expect(rows).toHaveLength(24);
    expect(rows.some((r) => r.last30.registrations > 0)).toBe(true);
    expect(rows.every((r) => r.seatsTaken <= r.capacity)).toBe(true);
    expect(rows.filter((r) => r.status === 'draft').every((r) => r.seatsTaken === 0 && r.last30.views === 0)).toBe(true);
    expect(rows.map((r) => r.startDate)).toEqual(rows.map((r) => r.startDate).sort());
  });

  it('creates drafts or published events and rejects duplicate names', async () => {
    const api = newApi();
    expect((await api.createEvent(input, { publish: false })).status).toBe('draft');
    expect((await api.createEvent({ ...input, name: 'Another' }, { publish: true })).status).toBe('open');
    await expect(api.createEvent({ ...input, name: ' brand new EVENT ' }, { publish: false })).rejects.toMatchObject({
      status: 409,
      field: 'name',
    });
  });

  it("won't change registration for or edit an event that has happened", async () => {
    const api = newApi();
    const past = (await api.listEvents()).find((e) => e.status === 'past')!;
    await expect(api.setRegistration([past.id], 'open')).rejects.toBeInstanceOf(ApiError);
    await expect(api.updateEvent(past.id, input)).rejects.toMatchObject({ status: 422 });
  });

  it('opens and closes registration for several events at once', async () => {
    const api = newApi();
    const open = (await api.listEvents()).filter((e) => e.status === 'open').slice(0, 2).map((e) => e.id);
    await api.setRegistration(open, 'closed');
    const after = await api.listEvents();
    expect(after.filter((e) => open.includes(e.id)).every((e) => e.status === 'closed')).toBe(true);
  });

  it('returns 404 for an unknown event', async () => {
    await expect(newApi().getEvent('evt_999')).rejects.toMatchObject({ status: 404 });
  });

  it('builds an overview that compares two periods', async () => {
    const overview = await newApi().getOverview(7);
    expect(overview.series).toHaveLength(7);
    expect(overview.series.at(-1)?.date).toBe(today);
    expect(overview.totals.registrations).toBe(overview.series.reduce((s, d) => s + d.registrations, 0));
    expect(overview.previousTotals.registrations).toBeGreaterThan(0);
    expect(overview.topEvents.length).toBeLessThanOrEqual(5);
  });

  it('saves changes to storage and can reset', async () => {
    const storage = memoryStorage();
    const api = newApi(storage);
    const created = await api.createEvent(input, { publish: false });
    expect(storage.getItem(STORAGE_KEY)).toContain(created.name);
    // A fresh API on the same storage sees the change, like a page reload.
    expect((await newApi(storage).listEvents()).map((e) => e.id)).toContain(created.id);
    await api.resetDemoData();
    expect(await newApi(storage).listEvents()).toHaveLength(24);
  });

  it('returns copies, so callers cannot change server data by accident', async () => {
    const api = newApi();
    const [first] = await api.listEvents();
    first!.name = 'Changed';
    expect((await api.getEvent(first!.id)).name).not.toBe('Changed');
  });

  it('can simulate an outage for one request', async () => {
    const api = newApi();
    api.failNextRequest();
    await expect(api.listEvents()).rejects.toMatchObject({ status: 503 });
    await expect(api.listEvents()).resolves.toHaveLength(24);
  });
});
