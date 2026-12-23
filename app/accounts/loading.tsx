export default function AccountLoading() {
  return (
    <main className="shell sk-stack" aria-busy="true" aria-label="Loading account">
      <div className="sk-row" style={{ paddingTop: 10 }}>
        <div className="sk-title-group">
          <i className="skeleton" style={{ width: 64, height: 13 }} />
          <i className="skeleton" style={{ width: 140, height: 34 }} />
        </div>
        <i className="skeleton" style={{ width: 220, height: 14 }} />
      </div>

      <section
        className="sk-row"
        style={{ paddingBottom: 24, borderBottom: "1px solid #ececef" }}
      >
        <div className="sk-pills" style={{ gap: 14 }}>
          <i className="skeleton sk-circle" style={{ width: 60, height: 60 }} />
          <div className="sk-title-group">
            <i className="skeleton" style={{ width: 160, height: 22 }} />
            <i className="skeleton" style={{ width: 200, height: 13 }} />
          </div>
        </div>
        <div className="sk-pills">
          <i className="skeleton sk-pill" style={{ width: 76, height: 28 }} />
          <i className="skeleton sk-pill" style={{ width: 88, height: 28 }} />
        </div>
      </section>

      <section className="sk-stack" style={{ gap: 12 }}>
        <i className="skeleton" style={{ width: 150, height: 20 }} />
        <div className="sk-list-panel">
          {Array.from({ length: 4 }).map((_, i) => (
            <i className="skeleton sk-table-row" key={i} style={{ height: 48 }} />
          ))}
        </div>
      </section>

      <section className="sk-stack" style={{ gap: 12 }}>
        <div className="sk-row">
          <i className="skeleton" style={{ width: 130, height: 20 }} />
          <i className="skeleton sk-pill" style={{ width: 96, height: 36 }} />
        </div>
        <div className="sk-list-panel">
          <i className="skeleton sk-table-row" style={{ height: 84 }} />
          <i className="skeleton sk-table-row" style={{ height: 84 }} />
        </div>
      </section>

      <span className="sr-only">Loading account…</span>
    </main>
  );
}
