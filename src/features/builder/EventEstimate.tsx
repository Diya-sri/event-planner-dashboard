import { useMemo } from 'react';
import { useWatch, type Control } from 'react-hook-form';
import { estimateEvent } from '../../lib/estimate';
import { formatCurrency, formatNumber } from '../../lib/format';
import type { EventFormValues } from './schema';

/** Live turnout and revenue estimate that updates as the form changes. */
export function EventEstimate({ control }: { control: Control<EventFormValues> }) {
  const [capacity, ticketType, price, earlyBirdPrice] = useWatch({
    control,
    name: ['capacity', 'ticketType', 'price', 'earlyBirdPrice'],
  });
  const estimate = useMemo(
    () =>
      estimateEvent({
        capacity: Number(capacity),
        ticketType: ticketType ?? 'paid',
        price: Number(price),
        earlyBirdPrice: earlyBirdPrice === undefined ? undefined : Number(earlyBirdPrice),
      }),
    [capacity, ticketType, price, earlyBirdPrice],
  );
  const range = (lo: number, hi: number) => (lo === hi ? formatNumber(lo) : `${formatNumber(lo)} to ${formatNumber(hi)}`);

  return (
    <aside className="card estimate" aria-labelledby="estimate-title">
      <h2 id="estimate-title" className="card__title">Planning estimate</h2>
      <dl className="estimate__list">
        <div>
          <dt>Registrations</dt>
          <dd>{range(estimate.registrationsLow, estimate.registrationsHigh)}</dd>
        </div>
        <div>
          <dt>Expected to attend</dt>
          <dd>{range(estimate.attendanceLow, estimate.attendanceHigh)}</dd>
        </div>
        <div>
          <dt>Ticket revenue</dt>
          <dd>
            {ticketType === 'free'
              ? 'Free event'
              : `${formatCurrency(estimate.revenueLowCents, { compact: true })} to ${formatCurrency(estimate.revenueHighCents, { compact: true })}`}
          </dd>
        </div>
      </dl>
      {ticketType === 'free' && <p className="small warn">Free events usually get more no-shows, so plan for fewer people than register.</p>}
      <p className="muted small">Based on simple demo assumptions, not real data.</p>
    </aside>
  );
}
