export default function BudgetLoading() {
  return (
    <main className="shell sk-stack" aria-busy="true" aria-label="Loading budgets">
      <div className="sk-row" style={{ paddingTop: 10 }}>
        <div className="sk-title-group">
          <i className="skeleton" style={{ width: 140, height: 34 }} />
          <i className="skeleton" style={{ width: 220, height: 14 }} />
        </div>
        <div className="sk-pills">
          <i className="skeleton sk-pill" style={{ width: 132 }} />
          <i className="skeleton sk-pill" style={{ width: 142 }} />
        </div>
      </div>

      <section className="sk-budget-top">
        <div className="sk-title-group" style={{ gap: 12 }}>
          <i className="skeleton" style={{ width: 96, height: 13 }} />
          <i className="skeleton" style={{ width: 240, height: 42 }} />
          <i className="skeleton" style={{ width: 180, height: 14 }} />
          <i className="skeleton" style={{ width: "100%", height: 8, borderRadius: 999 }} />
          <i className="skeleton" style={{ width: 260, height: 13 }} />
        </div>

        <div className="sk-panel sk-title-group" style={{ gap: 12 }}>
          <i className="skeleton" style={{ width: 96, height: 16 }} />
          <i className="skeleton" style={{ width: "90%", height: 13 }} />
          <div className="sk-pills" style={{ flexWrap: "wrap", marginTop: 4 }}>
            <i className="skeleton sk-pill" style={{ width: 82, height: 34 }} />
            <i className="skeleton sk-pill" style={{ width: 94, height: 34 }} />
            <i className="skeleton sk-pill" style={{ width: 104, height: 34 }} />
          </div>
        </div>
      </section>

      <section className="sk-stack" style={{ gap: 14 }}>
        <div className="sk-title-group">
          <i className="skeleton" style={{ width: 124, height: 20 }} />
          <i className="skeleton" style={{ width: 240, height: 13 }} />
        </div>

        <div className="sk-budget-top">
          <div className="sk-list-panel">
            {Array.from({ length: 4 }).map((_, i) => (
              <div className="sk-list-row" key={i} style={{ gridTemplateColumns: "44px minmax(0,1fr)" }}>
                <i className="skeleton sk-circle" style={{ width: 44, height: 44 }} />
                <div className="sk-title-group">
                  <div className="sk-row">
                    <i className="skeleton" style={{ width: 120, height: 15 }} />
                    <i className="skeleton" style={{ width: 76, height: 14 }} />
                  </div>
                  <i className="skeleton" style={{ width: "100%", height: 7, borderRadius: 999 }} />
                  <i className="skeleton" style={{ width: 170, height: 12 }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <span className="sr-only">Loading budgets…</span>
    </main>
  );
}
