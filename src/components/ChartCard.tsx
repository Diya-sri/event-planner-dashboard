import type { ReactNode } from 'react';

interface Props {
  title: string;
  description: string;
  children: ReactNode;
  /** The same numbers as a table, for screen readers and anyone who wants exact values. */
  table: { headers: string[]; rows: (string | number)[][] };
}

export function ChartCard({ title, description, children, table }: Props) {
  return (
    <section className="card chart-card" aria-label={title}>
      <h2 className="card__title">{title}</h2>
      <p className="card__subtitle">{description}</p>
      <div className="chart-card__chart" aria-hidden="true">
        {children}
      </div>
      <details className="chart-card__table">
        <summary>Show data as a table</summary>
        <div className="table-scroll">
          <table className="table table--compact">
            <caption className="visually-hidden">{title}</caption>
            <thead>
              <tr>
                {table.headers.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (j === 0 ? <th key={j} scope="row">{cell}</th> : <td key={j}>{cell}</td>))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
