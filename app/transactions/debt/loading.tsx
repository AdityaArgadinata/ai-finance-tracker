export default function DebtLoading() {
  return (
    <main className="shell sk-stack" aria-busy="true" aria-label="Loading debt">
      <div className="sk-row" style={{ paddingTop: 10 }}>
        <div className="sk-title-group">
          <i className="skeleton" style={{ width: 72, height: 13 }} />
          <i className="skeleton" style={{ width: 110, height: 34 }} />
        </div>
        <i className="skeleton" style={{ width: 130, height: 44, borderRadius: 14 }} />
      </div>

      <section className="sk-debt-summary">
        {Array.from({ length: 3 }).map((_, i) => (
          <div className="sk-panel sk-title-group" key={i} style={{ gap: 12 }}>
            <i className="skeleton" style={{ width: 80, height: 13 }} />
            <i className="skeleton" style={{ width: 150, height: 28 }} />
            <i className="skeleton" style={{ width: 110, height: 12 }} />
          </div>
        ))}
      </section>

      <section className="sk-table-card" style={{ gap: 16 }}>
        <div className="sk-row">
          <div className="sk-pills">
            <i className="skeleton sk-pill" style={{ width: 180 }} />
            <i className="skeleton sk-pill" style={{ width: 170 }} />
          </div>
          <i className="skeleton sk-pill" style={{ width: 220 }} />
        </div>
        <div className="sk-debt-cards">
          {Array.from({ length: 4 }).map((_, i) => (
            <i className="skeleton" key={i} style={{ height: 138, borderRadius: 18 }} />
          ))}
        </div>
      </section>

      <span className="sr-only">Loading debt…</span>
    </main>
  );
}
