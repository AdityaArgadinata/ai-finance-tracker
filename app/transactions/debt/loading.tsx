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

      <section
        className="sk-debt-summary"
        style={{ paddingBottom: 24, borderBottom: "1px solid #ececef" }}
      >
        {Array.from({ length: 3 }).map((_, i) => (
          <div className="sk-dash-kpi" key={i}>
            <i className="skeleton" style={{ width: 80, height: 13 }} />
            <i className="skeleton" style={{ width: 170, height: 32 }} />
            <i className="skeleton" style={{ width: 120, height: 12 }} />
          </div>
        ))}
      </section>

      <section className="sk-stack" style={{ gap: 16 }}>
        <div className="sk-row">
          <div className="sk-pills">
            <i className="skeleton sk-pill" style={{ width: 180 }} />
            <i className="skeleton sk-pill" style={{ width: 170 }} />
          </div>
          <i className="skeleton sk-pill" style={{ width: 220 }} />
        </div>
        <div className="sk-list-panel">
          {Array.from({ length: 4 }).map((_, i) => (
            <i className="skeleton sk-table-row" key={i} style={{ height: 78 }} />
          ))}
        </div>
      </section>

      <span className="sr-only">Loading debt…</span>
    </main>
  );
}
