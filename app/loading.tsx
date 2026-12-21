export default function Loading() {
  return (
    <main className="shell sk-stack" aria-busy="true" aria-label="Loading dashboard">
      <div className="sk-row" style={{ paddingTop: 10 }}>
        <i className="skeleton" style={{ width: 200, height: 34 }} />
        <div className="sk-pills">
          <i className="skeleton sk-pill" style={{ width: 104 }} />
          <i className="skeleton sk-pill" style={{ width: 196 }} />
          <i className="skeleton sk-pill" style={{ width: 120 }} />
        </div>
      </div>

      <section className="sk-dash-grid">
        <div className="sk-dash-left">
          <div className="sk-dash-kpis">
            <div className="sk-dash-kpi">
              <i className="skeleton" style={{ width: 84, height: 14 }} />
              <i className="skeleton" style={{ width: 210, height: 38 }} />
              <i className="skeleton" style={{ width: 120, height: 13 }} />
            </div>
            <div className="sk-dash-kpi">
              <i className="skeleton" style={{ width: 96, height: 14 }} />
              <i className="skeleton" style={{ width: 220, height: 38 }} />
              <i className="skeleton" style={{ width: 150, height: 13 }} />
            </div>
          </div>

          <div className="sk-stack" style={{ gap: 12 }}>
            <div className="sk-title-group">
              <i className="skeleton" style={{ width: 110, height: 18 }} />
              <i className="skeleton" style={{ width: 160, height: 12 }} />
            </div>
            <div className="sk-cal-grid">
              {Array.from({ length: 35 }).map((_, i) => (
                <i className="skeleton sk-cal-cell" key={i} />
              ))}
            </div>
          </div>

          <i className="skeleton" style={{ width: "100%", height: 190, borderRadius: 20 }} />
          <i className="skeleton" style={{ width: "100%", height: 220, borderRadius: 24 }} />
        </div>

        <div className="sk-dash-right">
          <div className="sk-title-group" style={{ width: "100%" }}>
            <i className="skeleton" style={{ width: 170, height: 18 }} />
            <i className="skeleton" style={{ width: 140, height: 12 }} />
          </div>
          <i className="skeleton sk-donut" />
          <div className="sk-list-panel">
            {Array.from({ length: 5 }).map((_, i) => (
              <div className="sk-list-row" key={i}>
                <i className="skeleton sk-circle" />
                <div className="sk-title-group">
                  <i className="skeleton" style={{ width: "68%", height: 14 }} />
                  <i className="skeleton" style={{ width: "45%", height: 11 }} />
                </div>
                <i className="skeleton" style={{ width: 72, height: 14 }} />
              </div>
            ))}
          </div>
        </div>
      </section>

      <span className="sr-only">Loading dashboard…</span>
    </main>
  );
}
