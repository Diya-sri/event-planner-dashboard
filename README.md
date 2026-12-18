# Event Planner

An event planning dashboard built with **React 19 and TypeScript**. Organizers can see how registrations and ticket sales are going, find and manage events in a large table, and set up a new event in a step-by-step builder with validation and a live turnout estimate.

It runs entirely in the browser on a mock events API with generated data, so there is nothing to sign up for and no real tickets or payments involved.

![CI](https://github.com/Diya-sri/event-planner-dashboard/actions/workflows/ci.yml/badge.svg)

**Live demo:** https://diya-sri.github.io/event-planner-dashboard/

## What it does

| Page | What you can do |
| --- | --- |
| **Overview** | KPI tiles (registrations, ticket revenue, page views, conversion rate, cancellations, cancellation rate) with change vs the previous period, a daily registrations and page views chart, and the most popular events. Switch between 7, 14 and 30 days. |
| **Events** | Search by name or city, filter by status and category, sort any column, page through results, open or close registration with a switch, or select several events and change them together. Each row shows how full the event is. Filters, sorting and page live in the URL, so a filtered view can be bookmarked or shared. |
| **Event builder** | Four steps: basics, location and capacity, tickets and schedule, review. Each step is validated before you move on, including rules that compare fields (a city unless the event is online, a price only for paid events, early-bird price below the ticket price, end date after start date). A side panel estimates registrations, attendance and revenue as you fill it in. Save as a draft or publish. |
| **Event detail and edit** | 30-day results, seats filled and a daily chart for one event, its details, a registration switch, and the same builder pre-filled for editing. Events that have already happened can't be edited. |

| **Light and dark theme** | A switch in the sidebar flips between light and dark. It follows your system setting until you pick one, then remembers your choice. |

## Demo walkthrough

1. Open **Overview** and switch the range to **7 days**. The tiles and charts update, and the URL changes to `?range=7`.
2. Under a chart, open **Show data as a table** to read the exact numbers.
3. Go to **Events**, type `london` in Search, then sort by **Seats filled**. Copy the URL and open it in a new tab: you land on the same view.
4. Flip a **Registration** switch. The row updates right away and a confirmation appears. Tick a few rows and use **Close registration**.
5. Click **New event**. Press **Next** with the form empty to see the validation messages. Fill it in, choose **Online** and see the city field go away, change capacity and price and watch the estimate change, then **Publish event**.
6. To try the duplicate-name check, create an event called `Hackathon Weekend`: the builder takes you back to the name with an error.
7. Press **Dark mode** in the sidebar (or Tab to it and press Enter). Reload the page: your choice is remembered.
8. **Reset demo data** in the footer puts everything back.

## Tech stack

- **React 19 + TypeScript** (strict mode), built with **Vite**
- **React Router** for pages, with each page loaded on demand (route-level code splitting keeps the charting library off pages without charts)
- **TanStack Query** for loading, caching and updating server data, including optimistic updates with rollback
- **React Hook Form + Zod** for the multi-step form and its validation rules
- **Recharts** for charts
- **Vitest + React Testing Library + axe-core** for tests
- **GitHub Actions** for CI, **GitHub Pages** for hosting

## How it is built

```
src/
  api/          mock API, React context for it, TanStack Query hooks
  components/   shared UI: KPI tile, chart card, registration switch, toasts, skeletons, loading/error/empty states
  features/
    dashboard/  overview page
    events/     table page and the pure filter/sort/paginate logic (tableQuery.ts)
    builder/    multi-step form, Zod schema, planning estimate panel
    detail/     single event page
  theme/        light/dark theme hook, toggle and storage
  lib/          dates, money and number formatting, metric maths, seeded data generator, estimate model
```

A few decisions worth pointing out:

- **Mock API behind one interface.** `src/api/mockApi.ts` behaves like a small REST backend: async calls with latency, error status codes (404, 409 duplicate name, 422 for events that already happened, 503 outage), and data saved in `localStorage`. Components get it from React context, so tests pass in an instant in-memory version, and a real backend would only need to implement the same `EventsApi` interface.
- **Optimistic updates.** Opening or closing registration changes the table immediately. If the API call fails, the previous state is restored and an error message is shown (`useSetRegistration` in `src/api/queries.ts`).
- **URL as state.** The table's search, filters, sort and page are read from and written to the query string (`tableQuery.ts`). Invalid values in a hand-edited link fall back to defaults instead of breaking the page.
- **Money in cents.** All prices are stored as integer cents to avoid floating-point rounding, and formatted with `Intl.NumberFormat`.
- **Deterministic data.** The 24 demo events and 60 days of daily results come from a seeded random generator, so every run and every test sees the same numbers. Registrations never go over an event's capacity.
- **Themes with CSS variables.** Every colour is a CSS variable, and `data-theme` on `<html>` switches the whole set. A small inline script sets the theme before the first paint, so there's no flash of the wrong colours (`src/theme/`).
- **Skeleton loading states.** While data loads, the overview and the events table show grey placeholders shaped like the real content, so nothing jumps when it arrives. Transitions are short and turn off when the system asks for reduced motion.
- **One schema per form.** A single Zod schema validates the whole event. Each builder step validates only its own fields before moving on, and cross-field rules live in `superRefine`.

## Accessibility

- Every page is checked with **axe-core** in the test suite, including the builder with errors showing (color contrast is checked separately, since it needs a real browser).
- Sortable headers use `aria-sort`, the registration toggle is a `role="switch"`, and the stepper marks the current step with `aria-current`.
- Form errors are linked to their fields with `aria-describedby` and `aria-invalid`; focus moves to the first invalid field, and to the new step's heading when you move between steps.
- Charts are hidden from screen readers and offered as a real data table instead.
- The theme switch is a real button with `aria-pressed`, so it works with Tab, Enter and Space, and axe-core checks pages in the dark theme too.
- Skip link, visible focus styles, keyboard support throughout, and reduced motion respected.

## Tests

68 tests across 12 files:

- **Unit:** metric maths, date helpers, the seeded data generator, the estimate model, table filtering/sorting/pagination and URL parsing, and the Zod schema.
- **API:** creating drafts and published events, duplicate names, events that already happened, bulk registration changes, 404s, period comparison, persistence and reset, and simulated outages.
- **Integration (whole app with React Testing Library):** searching and sorting the table, restoring filters from a link, optimistic toggle and rollback on failure, bulk close, retry after a load error, every step of the builder for paid, free and online events, editing, and the dashboard's range switch.
- **Theme:** follows the system setting, remembers a pick, works from the keyboard, and reacts when the system setting changes.
- **Accessibility:** axe-core on every page, in both light and dark themes.

## Run it locally

Requires Node 20 or later.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # run the test suite
npm run typecheck  # TypeScript, no emit
npm run build      # production build in dist/
```

## Deploy

`.github/workflows/pages.yml` builds the app and publishes it to GitHub Pages on every push to `main`, at `https://diya-sri.github.io/event-planner-dashboard/`. To turn it on for a copy of this repo, set **Settings → Pages → Source** to **GitHub Actions**. The workflow sets the base path to the repo name and copies `index.html` to `404.html`, so links straight to a page like `/events` still load.

## Notes

All event names, numbers and registrations are generated for the demo. They are not real events.

## License

MIT
