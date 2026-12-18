import { formatChange } from '../lib/format';

interface Props {
  label: string;
  value: string;
  change?: number | null;
  /** For things like cancellations, going down is the good direction. */
  lowerIsBetter?: boolean;
}

export function KpiTile({ label, value, change, lowerIsBetter = false }: Props) {
  const tone = change === null || change === undefined || change === 0 ? 'neutral' : change > 0 !== lowerIsBetter ? 'good' : 'bad';
  return (
    <div className="kpi">
      <dt className="kpi__label">{label}</dt>
      <dd className="kpi__value">{value}</dd>
      {change !== undefined && (
        <dd className={`kpi__change kpi__change--${tone}`}>
          {change === null ? (
            'No earlier data'
          ) : (
            <>
              <span aria-hidden="true">{change > 0 ? '▲ ' : change < 0 ? '▼ ' : ''}</span>
              {formatChange(change)} vs previous period
            </>
          )}
        </dd>
      )}
    </div>
  );
}
