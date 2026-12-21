export default function TransactionsLoading() {
  return (
    <main className="shell sk-stack" aria-busy="true" aria-label="Loading transactions">
      <div className="sk-row" style={{ paddingTop: 10 }}>
        <div className="sk-title-group">
          <i className="skeleton" style={{ width: 72, height: 13 }} />
          <i className="skeleton" style={{ width: 190, height: 34 }} />
        </div>
        <i className="skeleton" style={{ width: 162, height: 44, borderRadius: 14 }} />
      </div>

      <section className="sk-table-card">
        <div className="sk-row" style={{ padding: "4px 4px 10px" }}>
          <div className="sk-pills">
            <i className="skeleton" style={{ width: 92, height: 40, borderRadius: 14 }} />
            <i className="skeleton" style={{ width: 92, height: 40, borderRadius: 14 }} />
          </div>
          <i className="skeleton" style={{ width: 88, height: 40, borderRadius: 14 }} />
        </div>

        {Array.from({ length: 7 }).map((_, i) => (
          <i className="skeleton sk-table-row" key={i} />
        ))}
      </section>

      <span className="sr-only">Loading transactions…</span>
    </main>
  );
}
