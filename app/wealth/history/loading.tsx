export default function WealthHistoryLoading() {
  return (
    <main className="shell sk-stack" aria-busy="true" aria-label="Loading wealth history">
      <div className="sk-row">
        <div className="sk-title-group">
          <div className="skeleton-line" style={{ width: 110, height: 14 }} />
          <div className="skeleton-line" style={{ width: 190, height: 30 }} />
          <div className="skeleton-line" style={{ width: 280, height: 14 }} />
        </div>
        <div className="skeleton-block sk-pill" style={{ width: 196, height: 38 }} />
      </div>

      <section className="sk-list-panel">
        {Array.from({ length: 5 }).map((_, index) => (
          <div className="skeleton-block sk-table-row" style={{ height: 64 }} key={index} />
        ))}
      </section>
    </main>
  );
}
