import { Link, useParams } from 'react-router-dom';
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ApiError } from '../../api/mockApi';
import { useEvent, useEventSeries, useSetRegistration } from '../../api/queries';
import { ChartCard } from '../../components/ChartCard';
import { KpiTile } from '../../components/KpiTile';
import { RegistrationSwitch } from '../../components/RegistrationSwitch';
import { EmptyState, ErrorState, LoadingState, errorMessage } from '../../components/States';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../components/Toast';
import { formatCurrency, formatDate, formatNumber, formatPercent, formatShortDate } from '../../lib/format';
import { conversionRate, fillRate, sumTotals } from '../../lib/metrics';
import { CATEGORY_LABELS, FORMAT_LABELS, TOPIC_LABELS } from '../../types';
import { priceLabel } from '../events/EventsPage';

export function EventDetailPage() {
  const { id = '' } = useParams();
  const event = useEvent(id);
  const series = useEventSeries(id, 30);
  const setRegistration = useSetRegistration();
  const toast = useToast();

  if (event.isPending) return <LoadingState label="Loading event" />;
  if (event.isError) {
    if (event.error instanceof ApiError && event.error.status === 404) {
      return (
        <EmptyState title="We couldn't find that event.">
          <Link to="/events">Back to events</Link>
        </EmptyState>
      );
    }
    return <ErrorState message={errorMessage(event.error)} onRetry={() => void event.refetch()} />;
  }

  const e = event.data;
  const totals = series.data ? sumTotals(series.data) : e.last30;
  const toggleable = e.status === 'open' || e.status === 'closed';

  return (
    <>
      <div className="page-header">
        <div>
          <p className="breadcrumb">
            <Link to="/events">Events</Link> /
          </p>
          <h1>{e.name}</h1>
          <p className="muted">
            <StatusBadge status={e.status} /> {CATEGORY_LABELS[e.category]} · {formatDate(e.startDate)}
          </p>
        </div>
        <div className="page-header__actions">
          {toggleable && (
            <label className="switch-label">
              <RegistrationSwitch
                name={e.name}
                status={e.status}
                disabled={setRegistration.isPending}
                onChange={(status) =>
                  setRegistration.mutate(
                    { ids: [e.id], status },
                    {
                      onSuccess: () => toast.show(`${status === 'open' ? 'Opened' : 'Closed'} registration for ${e.name}`),
                      onError: (err) => toast.show(`Couldn't update: ${errorMessage(err)}`, 'error'),
                    },
                  )
                }
              />
              <span aria-hidden="true">{e.status === 'open' ? 'Registration open' : 'Registration closed'}</span>
            </label>
          )}
          {e.status !== 'past' && (
            <Link to={`/events/${e.id}/edit`} className="btn">
              Edit event
            </Link>
          )}
        </div>
      </div>

      <dl className="kpi-grid">
        <KpiTile label="Registrations (30 days)" value={formatNumber(totals.registrations)} />
        <KpiTile label="Ticket revenue (30 days)" value={formatCurrency(totals.revenueCents, { compact: true })} />
        <KpiTile label="Seats filled" value={e.status === 'draft' ? '–' : `${formatNumber(e.seatsTaken)}/${formatNumber(e.capacity)}`} />
        <KpiTile label="Fill rate" value={formatPercent(e.status === 'draft' ? null : fillRate(e.seatsTaken, e.capacity))} />
        <KpiTile label="Page views" value={formatNumber(totals.views)} />
        <KpiTile label="Conversion rate" value={formatPercent(conversionRate(totals))} />
      </dl>

      <div className="chart-grid">
        {series.isPending ? (
          <LoadingState label="Loading daily results" />
        ) : series.isError ? (
          <ErrorState message={errorMessage(series.error)} onRetry={() => void series.refetch()} />
        ) : totals.views === 0 ? (
          <div className="card">
            <EmptyState title="No activity in the last 30 days.">
              <p className="muted small">
                {e.status === 'draft' ? 'This event has not been published yet.' : 'Registrations show here once people sign up.'}
              </p>
            </EmptyState>
          </div>
        ) : (
          <ChartCard
            title="Daily registrations and page views"
            description="Last 30 days. Registrations as bars on the left axis, page views as a line on the right."
            table={{
              headers: ['Date', 'Registrations', 'Page views', 'Revenue'],
              rows: series.data.map((d) => [formatShortDate(d.date), formatNumber(d.registrations), formatNumber(d.views), formatCurrency(d.revenueCents)]),
            }}
          >
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={series.data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="date" tickFormatter={formatShortDate} minTickGap={24} fontSize={12} />
                <YAxis yAxisId="reg" allowDecimals={false} fontSize={12} width={40} />
                <YAxis yAxisId="views" orientation="right" tickFormatter={(v: number) => formatNumber(v, { compact: true })} fontSize={12} width={48} />
                <Tooltip labelFormatter={(d) => formatShortDate(String(d))} formatter={(v, name) => [formatNumber(Number(v)), name]} />
                <Legend wrapperStyle={{ fontSize: 13 }} />
                <Bar yAxisId="reg" dataKey="registrations" name="Registrations" fill="var(--chart-1)" maxBarSize={14} />
                <Line yAxisId="views" type="monotone" dataKey="views" name="Page views" stroke="var(--chart-2)" strokeWidth={2} dot={false} strokeDasharray="5 3" />
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        <section className="card" aria-labelledby="details-title">
          <h2 id="details-title" className="card__title">Details</h2>
          <dl className="summary">
            <div><dt>When</dt><dd>{formatDate(e.startDate)}{e.endDate ? ` to ${formatDate(e.endDate)}` : ''}</dd></div>
            <div><dt>Where</dt><dd>{e.format === 'online' ? 'Online' : `${FORMAT_LABELS[e.format]}, ${e.city ?? ''}`}</dd></div>
            <div><dt>Capacity</dt><dd>{formatNumber(e.capacity)} people</dd></div>
            <div>
              <dt>Tickets</dt>
              <dd>{priceLabel(e)}{e.earlyBirdCents !== null ? `, early bird ${formatCurrency(e.earlyBirdCents)}` : ''}</dd>
            </div>
            <div><dt>Topics</dt><dd>{e.topics.map((t) => TOPIC_LABELS[t]).join(', ')}</dd></div>
          </dl>
        </section>
      </div>
    </>
  );
}
