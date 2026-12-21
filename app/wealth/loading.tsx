export default function WealthLoading() {
  return (
    <main className="shell sk-stack" aria-busy="true" aria-label="Loading wealth">
      <div className="sk-row">
        <div className="sk-title-group">
          <div className="skeleton-line" style={{ width: 120, height: 30 }} />
          <div className="skeleton-line" style={{ width: 260, height: 14 }} />
        </div>
        <div className="skeleton-block sk-pill" style={{ width: 136 }} />
      </div>

      <section className="sk-debt-summary">
        {Array.from({ length: 3 }).map((_, index) => (
          <div className="sk-panel sk-title-group" key={index}>
            <div className="skeleton-line" style={{ width: 110, height: 13 }} />
            <div className="skeleton-line" style={{ width: 170, height: 28 }} />
            <div className="skeleton-line" style={{ width: 145, height: 12 }} />
          </div>
        ))}
      </section>

      <section className="sk-report-split">
        <div className="sk-list-panel">
          <div className="skeleton-line" style={{ width: 110, height: 16, marginBottom: 6 }} />
          {Array.from({ length: 3 }).map((_, index) => (
            <div className="skeleton-block sk-table-row" style={{ height: 86 }} key={index} />
          ))}
        </div>

        <div className="sk-list-panel">
          <div className="sk-row" style={{ marginBottom: 6 }}>
            <div className="skeleton-line" style={{ width: 90, height: 16 }} />
            <div className="skeleton-block sk-pill" style={{ width: 180, height: 32 }} />
          </div>
          {Array.from({ length: 4 }).map((_, index) => (
            <div className="skeleton-block sk-table-row" style={{ height: 64 }} key={index} />
          ))}
        </div>
      </section>
    </main>
  );
}
