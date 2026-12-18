import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useEvents, useSetRegistration } from '../../api/queries';
import { RegistrationSwitch } from '../../components/RegistrationSwitch';
import { TableSkeleton } from '../../components/Skeleton';
import { EmptyState, ErrorState, errorMessage } from '../../components/States';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../components/Toast';
import { formatCurrency, formatDate, formatNumber, formatPercent } from '../../lib/format';
import { conversionRate, fillRate } from '../../lib/metrics';
import { CATEGORY_LABELS, FORMAT_LABELS, STATUS_LABELS, type EventRow } from '../../types';
import { DEFAULT_QUERY, applyQuery, parseQuery, toSearchParams, type SortKey, type TableQuery } from './tableQuery';

const COLUMNS: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: 'name', label: 'Event' },
  { key: 'date', label: 'Date' },
  { key: 'status', label: 'Status' },
  { key: 'price', label: 'Price', numeric: true },
  { key: 'registrations', label: 'Registrations (30d)', numeric: true },
  { key: 'revenue', label: 'Revenue (30d)', numeric: true },
  { key: 'fill', label: 'Seats filled', numeric: true },
  { key: 'conversion', label: 'Conversion', numeric: true },
];

const canToggle = (r: EventRow) => r.status === 'open' || r.status === 'closed';
export const priceLabel = (r: { ticketType: string; priceCents: number }) =>
  r.ticketType === 'free' ? 'Free' : formatCurrency(r.priceCents);

export function EventsPage() {
  const [params, setParams] = useSearchParams();
  const query = useMemo(() => parseQuery(params), [params]);
  const { data, isPending, isError, error, refetch } = useEvents();
  const setRegistration = useSetRegistration();
  const toast = useToast();
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const update = (patch: Partial<TableQuery>) => {
    // Any filter or sort change sends you back to page 1.
    setParams(toSearchParams({ ...query, page: 1, ...patch }), { replace: true });
  };

  const result = useMemo(() => (data ? applyQuery(data, query) : null), [data, query]);
  const filtersActive = query.q !== '' || query.status !== 'all' || query.category !== 'all';

  const changeRegistration = (rows: EventRow[], status: 'open' | 'closed') => {
    const ids = rows.filter(canToggle).map((r) => r.id);
    if (!ids.length) return;
    setRegistration.mutate(
      { ids, status },
      {
        onSuccess: () => {
          const verb = status === 'open' ? 'Opened' : 'Closed';
          toast.show(
            ids.length === 1
              ? `${verb} registration for ${rows.find((r) => r.id === ids[0])?.name}`
              : `${verb} registration for ${ids.length} events`,
          );
          setSelected(new Set());
        },
        onError: (err) => toast.show(`Couldn't update: ${errorMessage(err)}`, 'error'),
      },
    );
  };

  const pageRows = result?.pageRows ?? [];
  const selectedRows = (data ?? []).filter((r) => selected.has(r.id));
  const allOnPageSelected = pageRows.length > 0 && pageRows.every((r) => selected.has(r.id));
  const someOnPageSelected = pageRows.some((r) => selected.has(r.id));

  const toggleRow = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const togglePage = () =>
    setSelected((s) => {
      const next = new Set(s);
      for (const r of pageRows) {
        if (allOnPageSelected) next.delete(r.id);
        else next.add(r.id);
      }
      return next;
    });

  const sortLabel = COLUMNS.find((c) => c.key === query.sort)?.label ?? '';

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Events</h1>
          <p className="muted">{data ? `${data.length} events, soonest first` : 'All your events'}</p>
        </div>
        <Link to="/events/new" className="btn btn--primary">
          New event
        </Link>
      </div>

      <div className="card">
        <div className="toolbar" role="search">
          <div className="field field--inline">
            <label htmlFor="search">Search</label>
            <input
              id="search"
              type="search"
              placeholder="Event name, city or ID"
              value={query.q}
              onChange={(e) => update({ q: e.target.value })}
            />
          </div>
          <div className="field field--inline">
            <label htmlFor="status-filter">Status</label>
            <select id="status-filter" value={query.status} onChange={(e) => update({ status: e.target.value as TableQuery['status'] })}>
              <option value="all">All statuses</option>
              {Object.entries(STATUS_LABELS).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>
          <div className="field field--inline">
            <label htmlFor="category-filter">Category</label>
            <select id="category-filter" value={query.category} onChange={(e) => update({ category: e.target.value as TableQuery['category'] })}>
              <option value="all">All categories</option>
              {Object.entries(CATEGORY_LABELS).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>
          {filtersActive && (
            <button type="button" className="btn btn--ghost" onClick={() => update({ q: '', status: 'all', category: 'all' })}>
              Clear filters
            </button>
          )}
        </div>

        {selectedRows.length > 0 && (
          <div className="bulk-bar" role="region" aria-label="Bulk actions">
            <span>{selectedRows.length} selected</span>
            <button type="button" className="btn" disabled={setRegistration.isPending} onClick={() => changeRegistration(selectedRows, 'closed')}>
              Close registration
            </button>
            <button type="button" className="btn" disabled={setRegistration.isPending} onClick={() => changeRegistration(selectedRows, 'open')}>
              Open registration
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => setSelected(new Set())}>
              Clear selection
            </button>
          </div>
        )}

        {isPending ? (
          <TableSkeleton label="Loading events" />
        ) : isError ? (
          <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
        ) : result && result.total === 0 ? (
          <EmptyState title="No events match your filters.">
            <button type="button" className="btn" onClick={() => setParams(toSearchParams(DEFAULT_QUERY))}>
              Clear filters
            </button>
          </EmptyState>
        ) : (
          result && (
            <>
              <div className="table-scroll">
                <table className="table">
                  <caption className="visually-hidden">
                    Events, sorted by {sortLabel}, {query.dir === 'asc' ? 'ascending' : 'descending'}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col" className="col-check">
                        <input
                          type="checkbox"
                          aria-label="Select all events on this page"
                          checked={allOnPageSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = someOnPageSelected && !allOnPageSelected;
                          }}
                          onChange={togglePage}
                        />
                      </th>
                      {COLUMNS.map((col) => {
                        const active = query.sort === col.key;
                        return (
                          <th
                            key={col.key}
                            scope="col"
                            className={col.numeric ? 'num' : undefined}
                            aria-sort={active ? (query.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                          >
                            <button
                              type="button"
                              className="sort-btn"
                              onClick={() =>
                                update({
                                  sort: col.key,
                                  dir: active ? (query.dir === 'asc' ? 'desc' : 'asc') : col.numeric ? 'desc' : 'asc',
                                })
                              }
                            >
                              {col.label}
                              <span className="sort-btn__icon" aria-hidden="true">
                                {active ? (query.dir === 'asc' ? '▲' : '▼') : '↕'}
                              </span>
                            </button>
                          </th>
                        );
                      })}
                      <th scope="col">Registration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.pageRows.map((row) => {
                      const fill = fillRate(row.seatsTaken, row.capacity);
                      return (
                        <tr key={row.id} className={selected.has(row.id) ? 'is-selected' : undefined}>
                          <td className="col-check">
                            <input
                              type="checkbox"
                              aria-label={`Select ${row.name}`}
                              checked={selected.has(row.id)}
                              onChange={() => toggleRow(row.id)}
                            />
                          </td>
                          <th scope="row">
                            <Link to={`/events/${row.id}`}>{row.name}</Link>
                            <div className="muted small">
                              {CATEGORY_LABELS[row.category]} · {row.city ?? FORMAT_LABELS.online}
                            </div>
                          </th>
                          <td className="nowrap">{formatDate(row.startDate)}</td>
                          <td><StatusBadge status={row.status} /></td>
                          <td className="num">{priceLabel(row)}</td>
                          <td className="num">{formatNumber(row.last30.registrations)}</td>
                          <td className="num">{formatCurrency(row.last30.revenueCents)}</td>
                          <td className="num">
                            {row.status === 'draft' ? '–' : (
                              <span title={`${row.seatsTaken} of ${row.capacity} seats`}>
                                {formatPercent(fill)}
                                <span className="meter" aria-hidden="true"><span style={{ width: `${(fill ?? 0) * 100}%` }} /></span>
                              </span>
                            )}
                          </td>
                          <td className="num">{formatPercent(conversionRate(row.last30))}</td>
                          <td>
                            {canToggle(row) ? (
                              <RegistrationSwitch name={row.name} status={row.status} onChange={(s) => changeRegistration([row], s)} />
                            ) : (
                              <span className="muted small">{row.status === 'draft' ? 'Not published' : 'Event over'}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <nav className="pagination" aria-label="Pagination">
                <span>
                  Page {result.page} of {result.pageCount} · {result.total} {result.total === 1 ? 'event' : 'events'}
                </span>
                <div>
                  <button type="button" className="btn" disabled={result.page <= 1} onClick={() => setParams(toSearchParams({ ...query, page: result.page - 1 }))}>
                    Previous
                  </button>
                  <button type="button" className="btn" disabled={result.page >= result.pageCount} onClick={() => setParams(toSearchParams({ ...query, page: result.page + 1 }))}>
                    Next
                  </button>
                </div>
              </nav>
            </>
          )
        )}
      </div>
    </>
  );
}
