import { createContext, useContext, type ReactNode } from 'react';
import { todayIso } from '../lib/dates';
import type { EventsApi } from './mockApi';

interface ApiContextValue {
  api: EventsApi;
  today: string;
}

const ApiContext = createContext<ApiContextValue | null>(null);

/**
 * Components get the API (and the date the demo treats as "today") from context,
 * so tests can hand in an instant, in-memory version with a fixed date.
 */
export function ApiProvider({ api, today = todayIso(), children }: { api: EventsApi; today?: string; children: ReactNode }) {
  return <ApiContext.Provider value={{ api, today }}>{children}</ApiContext.Provider>;
}

function useApiContext(): ApiContextValue {
  const ctx = useContext(ApiContext);
  if (!ctx) throw new Error('This hook must be used inside <ApiProvider>');
  return ctx;
}

export const useApi = () => useApiContext().api;
export const useToday = () => useApiContext().today;
