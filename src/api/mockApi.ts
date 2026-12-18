import { addDays, lastNDays, todayIso } from '../lib/dates';
import { emptyTotals, sumTotals, toDailySeries } from '../lib/metrics';
import { createSeed } from '../lib/seed';
import type { DailyMetric, DailyPoint, EventInput, EventRow, PlannedEvent, Totals } from '../types';

/**
 * A fake events API that runs in the browser. It behaves like a small REST backend:
 * async calls with latency, validation errors with status codes, and data that persists in localStorage.
 * Swapping it for a real backend means re-implementing this one interface.
 */
export interface EventsApi {
  listEvents(): Promise<EventRow[]>;
  getEvent(id: string): Promise<EventRow>;
  getOverview(days: number): Promise<Overview>;
  getEventSeries(id: string, days: number): Promise<DailyPoint[]>;
  createEvent(input: EventInput, opts: { publish: boolean }): Promise<PlannedEvent>;
  updateEvent(id: string, input: EventInput): Promise<PlannedEvent>;
  setRegistration(ids: string[], status: 'open' | 'closed'): Promise<PlannedEvent[]>;
  resetDemoData(): Promise<void>;
}

export interface Overview {
  series: DailyPoint[];
  totals: Totals;
  previousTotals: Totals;
  topEvents: { id: string; name: string; registrations: number; revenueCents: number }[];
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public field?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface Store {
  events: PlannedEvent[];
  metrics: DailyMetric[];
  seededFor: string;
}

export interface MockApiOptions {
  /** Fixes "today" so tests are repeatable. Defaults to the real date. */
  today?: string;
  latencyMs?: number;
  /** Where to persist data. Pass null to keep everything in memory (tests). */
  storage?: Storage | null;
}

export const STORAGE_KEY = 'event-planner:v1';

export function createMockApi(options: MockApiOptions = {}): EventsApi & { failNextRequest(message?: string): void } {
  const today = options.today ?? todayIso();
  const latency = options.latencyMs ?? 350;
  const storage = options.storage === undefined ? safeLocalStorage() : options.storage;
  let pendingFailure: string | null = null;
  let store = load();

  function load(): Store {
    if (storage) {
      try {
        const raw = storage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Store;
          // Re-seed when the saved data is from another day so the charts always end today.
          if (parsed.seededFor === today) return parsed;
        }
      } catch {
        // Corrupt or blocked storage: fall back to fresh demo data.
      }
    }
    return { ...createSeed(today), seededFor: today };
  }

  function save() {
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Storage full or disabled: the demo keeps working in memory.
    }
  }

  async function respond<T>(fn: () => T): Promise<T> {
    if (latency > 0) await new Promise((r) => setTimeout(r, latency));
    if (pendingFailure) {
      const message = pendingFailure;
      pendingFailure = null;
      throw new ApiError(503, message);
    }
    // Return copies so callers can never change the "server" state by accident.
    return structuredClone(fn());
  }

  const findEvent = (id: string) => {
    const event = store.events.find((e) => e.id === id);
    if (!event) throw new ApiError(404, 'Event not found');
    return event;
  };

  const metricsFor = (from: string, to: string, eventId?: string) =>
    store.metrics.filter((m) => m.date >= from && m.date <= to && (!eventId || m.eventId === eventId));

  const toRow = (e: PlannedEvent): EventRow => {
    const all = store.metrics.filter((m) => m.eventId === e.id);
    return {
      ...e,
      last30: sumTotals(metricsFor(addDays(today, -29), today, e.id)),
      seatsTaken: all.reduce((n, m) => n + m.registrations - m.cancellations, 0),
    };
  };

  function assertUniqueName(name: string, exceptId?: string) {
    const taken = store.events.some((e) => e.id !== exceptId && e.name.trim().toLowerCase() === name.trim().toLowerCase());
    if (taken) throw new ApiError(409, 'An event with this name already exists', 'name');
  }

  return {
    failNextRequest(message = 'The server is unavailable. Please try again.') {
      pendingFailure = message;
    },

    listEvents: () => respond(() => store.events.map(toRow).sort((a, b) => a.startDate.localeCompare(b.startDate))),

    getEvent: (id) => respond(() => toRow(findEvent(id))),

    getOverview: (days) =>
      respond(() => {
        const dates = lastNDays(today, days);
        const from = dates[0] as string;
        const current = metricsFor(from, today);
        const previous = metricsFor(addDays(from, -days), addDays(from, -1));
        const byEvent = new Map<string, Totals>();
        for (const m of current) byEvent.set(m.eventId, sumTotals([byEvent.get(m.eventId) ?? emptyTotals(), m]));
        const topEvents = [...byEvent.entries()]
          .map(([id, t]) => ({ id, name: findEvent(id).name, registrations: t.registrations, revenueCents: t.revenueCents }))
          .sort((a, b) => b.registrations - a.registrations || a.name.localeCompare(b.name))
          .slice(0, 5);
        return {
          series: toDailySeries(current, dates),
          totals: sumTotals(current),
          previousTotals: sumTotals(previous),
          topEvents,
        };
      }),

    getEventSeries: (id, days) =>
      respond(() => {
        findEvent(id);
        const dates = lastNDays(today, days);
        return toDailySeries(metricsFor(dates[0] as string, today, id), dates);
      }),

    createEvent: (input, { publish }) =>
      respond(() => {
        assertUniqueName(input.name);
        const next = store.events.reduce((max, e) => Math.max(max, Number(e.id.slice(4))), 0) + 1;
        const event: PlannedEvent = {
          ...input,
          name: input.name.trim(),
          id: `evt_${String(next).padStart(3, '0')}`,
          status: publish ? 'open' : 'draft',
          createdAt: new Date().toISOString(),
        };
        store.events.push(event);
        save();
        return event;
      }),

    updateEvent: (id, input) =>
      respond(() => {
        const event = findEvent(id);
        if (event.status === 'past') throw new ApiError(422, "Past events can't be edited");
        assertUniqueName(input.name, id);
        Object.assign(event, input, { name: input.name.trim() });
        save();
        return event;
      }),

    setRegistration: (ids, status) =>
      respond(() => {
        const targets = ids.map(findEvent);
        const blocked = targets.find((e) => e.status === 'past');
        if (blocked) throw new ApiError(422, `"${blocked.name}" has already happened`);
        for (const e of targets) e.status = status;
        save();
        return targets;
      }),

    resetDemoData: () =>
      respond(() => {
        store = { ...createSeed(today), seededFor: today };
        save();
      }),
  };
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}
