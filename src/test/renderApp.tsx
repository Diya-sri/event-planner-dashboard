import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { App } from '../App';
import { ApiProvider } from '../api/ApiContext';
import { createMockApi } from '../api/mockApi';
import { ToastProvider } from '../components/Toast';

export const TEST_TODAY = '2026-12-01';

/** Shows the current URL so tests can check that filters and sorting are saved in it. */
function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname + location.search}</output>;
}

/** Renders the whole app at `route` with an instant, in-memory API and a fixed "today". */
export function renderApp(route = '/', api = createMockApi({ today: TEST_TODAY, latencyMs: 0, storage: null })) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const user = userEvent.setup();
  const utils = render(
    <QueryClientProvider client={client}>
      <ApiProvider api={api} today={TEST_TODAY}>
        <MemoryRouter initialEntries={[route]}>
          <ToastProvider>
            <App />
            <LocationProbe />
          </ToastProvider>
        </MemoryRouter>
      </ApiProvider>
    </QueryClientProvider>,
  );
  return { ...utils, api, user, client };
}
