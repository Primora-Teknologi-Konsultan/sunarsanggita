function SkeletonBlock({ className = '' }) {
  return <div className={`skeleton-block ${className}`} />
}

export function SkeletonTable({ columns = 5, rows = 6 }) {
  return <div className="skeleton-table" aria-hidden="true" style={{ '--skeleton-columns': columns }}>
    <div className="skeleton-table-heading"><SkeletonBlock /></div>
    <div className="skeleton-table-row skeleton-table-header">{Array.from({ length: columns }, (_, index) => <SkeletonBlock key={index} />)}</div>
    {Array.from({ length: rows }, (_, index) => <div className="skeleton-table-row" key={index}>{Array.from({ length: columns }, (_, column) => <SkeletonBlock key={column} />)}</div>)}
  </div>
}

export function SkeletonDashboard() {
  return <div aria-hidden="true"><div className="admin-stat-grid">{[0, 1, 2].map((key) => <SkeletonBlock key={key} className="skeleton-stat" />)}</div>
    <div className="admin-middle-grid"><SkeletonTable /><SkeletonBlock className="skeleton-widget" /></div>
    <div className="admin-bottom-grid">{[0, 1, 2].map((key) => <SkeletonBlock key={key} className="skeleton-widget" />)}</div>
  </div>
}

// Future request state is independent from data length: empty data is not loading.
export default function DataLoadingBoundary({ status = 'success', error, dashboard = false, columns = 5, rows = 6, statCount = 1, children }) {
  if (status === 'error') return <section className="data-load-error" role="alert"><h2>Data belum berhasil dimuat</h2><p>{error || 'Silakan coba kembali nanti.'}</p></section>
  if (status !== 'loading') return children
  return <section aria-busy="true"><p className="sr-only" role="status">Memuat data halaman...</p><div className="skeleton-page-heading" aria-hidden="true"><SkeletonBlock /><SkeletonBlock /></div>
    {dashboard ? <SkeletonDashboard /> : <><div className="skeleton-stat-grid" aria-hidden="true" style={{ '--skeleton-stats': statCount }}>{Array.from({ length: statCount }, (_, index) => <SkeletonBlock key={index} className="skeleton-stat" />)}</div><SkeletonTable columns={columns} rows={rows} /></>}
  </section>
}
