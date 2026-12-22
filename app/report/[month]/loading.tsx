export default function ReportDetailLoading() {
  return (
    <main className="shell sk-stack" aria-busy="true" aria-label="Loading monthly report">
      <div className="sk-row" style={{ paddingTop: 10 }}>
        <div className="sk-title-group">
          <i className="skeleton" style={{ width: 90, height: 13 }} />
          <i className="skeleton" style={{ width: 210, height: 34 }} />
        </div>
        <div className="sk-pills">
          <i className="skeleton" style={{ width: 150, height: 16 }} />
          <i className="skeleton" style={{ width: 132, height: 42, borderRadius: 14 }} />
        </div>
      </div>

      <section
        className="sk-report-totals"
        style={{ paddingBottom: 24, borderBottom: "1px solid #ececef" }}
      >
        <div className="sk-dash-kpi">
          <i className="skeleton" style={{ width: 80, height: 13 }} />
          <i className="skeleton" style={{ width: 180, height: 32 }} />
          <i className="skeleton" style={{ width: 140, height: 12 }} />
        </div>
        <div className="sk-dash-kpi">
          <i className="skeleton" style={{ width: 80, height: 13 }} />
          <i className="skeleton" style={{ width: 180, height: 32 }} />
          <i className="skeleton" style={{ width: 120, height: 12 }} />
        </div>
      </section>

      <section className="sk-report-split">
        <div className="sk-stack" style={{ gap: 10 }}>
          <i className="skeleton" style={{ width: 150, height: 20 }} />
          <div className="sk-list-panel">
            {Array.from({ length: 4 }).map((_, i) => (
              <div className="sk-list-row" key={i} style={{ gridTemplateColumns: "40px minmax(0,1fr)" }}>
                <i className="skeleton sk-circle" style={{ width: 40, height: 40 }} />
                <div className="sk-title-group">
                  <i className="skeleton" style={{ width: "60%", height: 14 }} />
                  <i className="skeleton" style={{ width: "100%", height: 7, borderRadius: 999 }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="sk-stack" style={{ gap: 10 }}>
          <i className="skeleton" style={{ width: 120, height: 20 }} />
          <div className="sk-list-panel">
            {Array.from({ length: 4 }).map((_, i) => (
              <div className="sk-list-row" key={i}>
                <i className="skeleton sk-circle" />
                <div className="sk-title-group">
                  <i className="skeleton" style={{ width: "65%", height: 14 }} />
                  <i className="skeleton" style={{ width: "42%", height: 11 }} />
                </div>
                <i className="skeleton" style={{ width: 46, height: 14 }} />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="sk-table-card">
        {Array.from({ length: 5 }).map((_, i) => (
          <i className="skeleton sk-table-row" key={i} />
        ))}
      </section>

      <span className="sr-only">Loading monthly report…</span>
    </main>
  );
}
