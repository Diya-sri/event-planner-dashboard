import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { EventInput, EventRow } from '../types';
import { useApi } from './ApiContext';

export const queryKeys = {
  events: ['events'] as const,
  eventList: ['events', 'list'] as const,
  event: (id: string) => ['events', 'detail', id] as const,
  eventSeries: (id: string, days: number) => ['events', 'series', id, days] as const,
  overview: (days: number) => ['overview', days] as const,
};

export function useEvents() {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.eventList, queryFn: () => api.listEvents() });
}

export function useEvent(id: string) {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.event(id), queryFn: () => api.getEvent(id) });
}

export function useEventSeries(id: string, days: number) {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.eventSeries(id, days), queryFn: () => api.getEventSeries(id, days) });
}

export function useOverview(days: number) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.overview(days),
    queryFn: () => api.getOverview(days),
    placeholderData: (prev) => prev, // keep the old numbers on screen while a new range loads
  });
}

/**
 * Open or close registration with an optimistic update: the table changes right away,
 * and rolls back if the API call fails.
 */
export function useSetRegistration() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, status }: { ids: string[]; status: 'open' | 'closed' }) => api.setRegistration(ids, status),
    onMutate: async ({ ids, status }) => {
      await client.cancelQueries({ queryKey: queryKeys.events });
      const previousList = client.getQueryData<EventRow[]>(queryKeys.eventList);
      const previousDetails = ids.map((id) => [id, client.getQueryData<EventRow>(queryKeys.event(id))] as const);
      client.setQueryData<EventRow[]>(queryKeys.eventList, (rows) =>
        rows?.map((r) => (ids.includes(r.id) ? { ...r, status } : r)),
      );
      for (const id of ids) {
        client.setQueryData<EventRow>(queryKeys.event(id), (e) => (e ? { ...e, status } : e));
      }
      return { previousList, previousDetails };
    },
    onError: (_err, _vars, context) => {
      if (!context) return;
      client.setQueryData(queryKeys.eventList, context.previousList);
      for (const [id, data] of context.previousDetails) client.setQueryData(queryKeys.event(id), data);
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: queryKeys.events });
      void client.invalidateQueries({ queryKey: ['overview'] });
    },
  });
}

export function useCreateEvent() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ input, publish }: { input: EventInput; publish: boolean }) => api.createEvent(input, { publish }),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.events }),
  });
}

export function useUpdateEvent(id: string) {
  const api = useApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: EventInput) => api.updateEvent(id, input),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.events }),
  });
}

export function useResetDemoData() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.resetDemoData(),
    onSuccess: () => client.invalidateQueries(),
  });
}
