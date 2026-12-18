import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import { App } from './App';
import { ApiProvider } from './api/ApiContext';
import { createMockApi } from './api/mockApi';
import { ToastProvider } from './components/Toast';
import './styles.css';

const api = createMockApi();
const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
});

// Normal builds use real URLs under BASE_URL ("/" locally, "/event-planner-dashboard/" on GitHub Pages).
// VITE_ROUTER=memory builds a copy that runs inside an iframe or file preview.
const memory = import.meta.env.VITE_ROUTER === 'memory';
const basename = import.meta.env.BASE_URL.replace(/\/$/, '');

const app = (
  <ToastProvider>
    <App />
  </ToastProvider>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ApiProvider api={api}>
        {memory ? <MemoryRouter>{app}</MemoryRouter> : <BrowserRouter basename={basename}>{app}</BrowserRouter>}
      </ApiProvider>
    </QueryClientProvider>
  </StrictMode>,
);
