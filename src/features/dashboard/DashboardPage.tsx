import { Link, useSearchParams } from 'react-router-dom';
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useOverview } from '../../api/queries';
import { ChartCard } from '../../components/ChartCard';
import { KpiTile } from '../../components/KpiTile';
import { ErrorState, LoadingState, errorMessage } from '../../components/States';
import { formatCurrency, formatNumber, formatPercent, formatShortDate } from '../../lib/format';
import { cancellationRate, conversionRate, percentChange } from '../../lib/metrics';

export const RANGES = [7, 14, 30] as const;
type Range = (typeof RANGES)[number];

function parseRange(value: string | null): Range {
  const n = Number(value);
  return (RANGES as readonly number[]).includes(n) ? (n as Range) : 30;
}

export function DashboardPage() {
  const [params, setParams] = useSearchParams();
  const days = parseRange(params.get('range'));
  const { data, isPending, isError, error, refetch, isFetching } = useOverview(days);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Overview</h1>
          <p className="muted">Registrations and ticket sales across all events over the last {days} days.</p>
        </div>
        <div className="segmented" role="group" aria-label="Date range">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              className="segmented__btn"
              aria-pressed={r === days}
              onClick={() => setParams(r === 30 ? {} : { range: String(r) }, { replace: true })}
            >
              {r} days
            </button>
          ))}
        </div>
      </div>

      {isPending ? (
        <LoadingState label="Loading activity" />
      ) : isError ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      ) : (
        <div aria-busy={isFetching}>
          <dl className="kpi-grid">
            <KpiTile label="Registrations" value={formatNumber(data.totals.registrations)}
              change={percentChange(data.totals.registrations, data.previousTotals.registrations)} />
            <KpiTile label="Ticket revenue" value={formatCurrency(data.totals.revenueCents)}
              change={percentChange(data.totals.revenueCents, data.previousTotals.revenueCents)} />
            <KpiTile label="Page views" value={formatNumber(data.totals.views, { compact: true })}
              change={percentChange(data.totals.views, data.previousTotals.views)} />
            <KpiTile label="Conversion rate" value={formatPercent(conversionRate(data.totals))}
              change={percentChange(conversionRate(data.totals), conversionRate(data.previousTotals))} />
            <KpiTile label="Cancellations" value={formatNumber(data.totals.cancellations)} lowerIsBetter
              change={percentChange(data.totals.cancellations, data.previousTotals.cancellations)} />
            <KpiTile label="Cancellation rate" value={formatPercent(cancellationRate(data.totals))} lowerIsBetter
              change={percentChange(cancellationRate(data.totals), cancellationRate(data.previousTotals))} />
          </dl>

          <div className="chart-grid">
            <ChartCard
              title="Daily registrations and page views"
              description="Registrations (left axis) against page views (right axis), one point per day."
              table={{
                headers: ['Date', 'Registrations', 'Page views', 'Revenue'],
                rows: data.series.map((d) => [formatShortDate(d.date), formatNumber(d.registrations), formatNumber(d.views), formatCurrency(d.revenueCents)]),
              }}
            >
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={data.series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
                  <XAxis dataKey="date" tickFormatter={formatShortDate} minTickGap={24} fontSize={12} />
                  <YAxis yAxisId="reg" tickFormatter={(v: number) => formatNumber(v, { compact: true })} fontSize={12} width={48} />
                  <YAxis yAxisId="views" orientation="right" tickFormatter={(v: number) => formatNumber(v, { compact: true })} fontSize={12} width={48} />
                  <Tooltip labelFormatter={(d) => formatShortDate(String(d))} formatter={(value, name) => [formatNumber(Number(value)), name]} />
                  <Legend />
                  <Line yAxisId="reg" type="monotone" dataKey="registrations" name="Registrations" stroke="var(--chart-1)" strokeWidth={2} dot={false} />
                  <Line yAxisId="views" type="monotone" dataKey="views" name="Page views" stroke="var(--chart-2)" strokeWidth={2} dot={false} strokeDasharray="5 3" />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Most popular events"
              description={`The five events with the most registrations in the last ${days} days.`}
              table={{
                headers: ['Event', 'Registrations', 'Revenue'],
                rows: data.topEvents.map((e) => [e.name, formatNumber(e.registrations), formatCurrency(e.revenueCents)]),
              }}
            >
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={data.topEvents} layout="vertical" margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} fontSize={12} />
                  <YAxis type="category" dataKey="name" width={170} fontSize={12} />
                  <Tooltip formatter={(value) => [formatNumber(Number(value)), 'Registrations']} />
                  <Bar dataKey="registrations" name="Registrations" fill="var(--chart-1)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <p className="muted small">
            Want the numbers for each event? <Link to="/events">See all events</Link>.
          </p>
        </div>
      )}
    </>
  );
}
