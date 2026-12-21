export default function ReportLoading() {
  return (
    <main className="shell sk-stack" aria-busy="true" aria-label="Loading report">
      <div className="sk-row" style={{ paddingTop: 10 }}>
        <div className="sk-title-group">
          <i className="skeleton" style={{ width: 64, height: 13 }} />
          <i className="skeleton" style={{ width: 140, height: 34 }} />
        </div>
        <i className="skeleton" style={{ width: 170, height: 14 }} />
      </div>

      <section className="sk-table-card" style={{ gap: 12 }}>
        <div className="sk-title-group" style={{ padding: "4px 6px 8px" }}>
          <i className="skeleton" style={{ width: 100, height: 12 }} />
          <i className="skeleton" style={{ width: 230, height: 20 }} />
        </div>
        {Array.from({ length: 5 }).map((_, i) => (
          <i className="skeleton sk-table-row" key={i} />
        ))}
      </section>

      <span className="sr-only">Loading report…</span>
    </main>
  );
}
