/** Grey placeholder shapes that match the layout of what is loading, so the page doesn't jump when data arrives. */
function Bone({ className }: { className: string }) {
  return <span className={`skeleton ${className}`} aria-hidden="true" />;
}

export function DashboardSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite">
      <span className="visually-hidden">{label}…</span>
      <div className="kpi-grid" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <div className="kpi" key={i}>
            <Bone className="skeleton--text" />
            <Bone className="skeleton--value" />
          </div>
        ))}
      </div>
      <div className="chart-grid" aria-hidden="true">
        {[0, 1].map((i) => (
          <div className="card" key={i}>
            <Bone className="skeleton--text" />
            <Bone className="skeleton--chart" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function TableSkeleton({ label, rows = 8 }: { label: string; rows?: number }) {
  return (
    <div role="status" aria-live="polite">
      <span className="visually-hidden">{label}…</span>
      <div aria-hidden="true">
        {Array.from({ length: rows }, (_, i) => (
          <div className="skeleton-row" key={i}>
            <Bone className="skeleton--text" />
            <Bone className="skeleton--text" />
            <Bone className="skeleton--text" />
            <Bone className="skeleton--text" />
            <Bone className="skeleton--text" />
          </div>
        ))}
      </div>
    </div>
  );
}
