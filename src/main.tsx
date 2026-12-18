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
// Normal builds use real URLs. VITE_ROUTER=memory builds a copy that runs inside an iframe or file preview.
const Router = import.meta.env.VITE_ROUTER === 'memory' ? MemoryRouter : BrowserRouter;
const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ApiProvider api={api}>
        <Router>
          <ToastProvider>
            <App />
          </ToastProvider>
        </Router>
      </ApiProvider>
    </QueryClientProvider>
  </StrictMode>,
);
