import { lazy, Suspense } from 'react';
import { NavLink, Route, Routes, Link } from 'react-router-dom';
import { useResetDemoData } from './api/queries';
import { EmptyState, LoadingState } from './components/States';
import { useToast } from './components/Toast';
import { ThemeToggle } from './theme/ThemeToggle';

// Each page loads on demand, so the charting library is only downloaded on pages with charts.
const DashboardPage = lazy(() => import('./features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const EventsPage = lazy(() => import('./features/events/EventsPage').then((m) => ({ default: m.EventsPage })));
const EventDetailPage = lazy(() => import('./features/detail/EventDetailPage').then((m) => ({ default: m.EventDetailPage })));
const NewEventPage = lazy(() => import('./features/builder/EventBuilderPage').then((m) => ({ default: m.NewEventPage })));
const EditEventPage = lazy(() => import('./features/builder/EventBuilderPage').then((m) => ({ default: m.EditEventPage })));

export function App() {
  const reset = useResetDemoData();
  const toast = useToast();
  return (
    <div className="app">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand__mark" aria-hidden="true" />
          Event Planner
        </Link>
        <nav aria-label="Main">
          <NavLink to="/" end>Overview</NavLink>
          <NavLink to="/events" end>Events</NavLink>
          <NavLink to="/events/new">New event</NavLink>
        </nav>
        <span className="topbar__spacer" />
        <ThemeToggle />
      </header>
      <main id="main" tabIndex={-1} className="main">
        <Suspense fallback={<LoadingState label="Loading page" />}>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/events/new" element={<NewEventPage />} />
          <Route path="/events/:id" element={<EventDetailPage />} />
          <Route path="/events/:id/edit" element={<EditEventPage />} />
          <Route
            path="*"
            element={
              <EmptyState title="Page not found.">
                <Link to="/">Go to the overview</Link>
              </EmptyState>
            }
          />
        </Routes>
        </Suspense>
      </main>
      <footer className="footer">
        <span>Demo app with generated data. No real events or tickets.</span>
        <button
          type="button"
          className="btn btn--ghost"
          disabled={reset.isPending}
          onClick={() => reset.mutate(undefined, { onSuccess: () => toast.show('Demo data reset') })}
        >
          Reset demo data
        </button>
      </footer>
    </div>
  );
}
