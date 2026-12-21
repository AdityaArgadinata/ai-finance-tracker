export default function AccountsLoading() {
  return (
    <main className="shell sk-stack" aria-busy="true" aria-label="Loading account">
      <div className="sk-row" style={{ paddingTop: 10 }}>
        <div className="sk-title-group">
          <i className="skeleton" style={{ width: 64, height: 13 }} />
          <i className="skeleton" style={{ width: 140, height: 34 }} />
        </div>
        <i className="skeleton" style={{ width: 180, height: 14 }} />
      </div>

      <section className="sk-account-top">
        <i className="skeleton" style={{ height: 360, borderRadius: 24 }} />
        <i className="skeleton" style={{ height: 360, borderRadius: 24 }} />
      </section>

      <i className="skeleton" style={{ width: "100%", height: 200, borderRadius: 24 }} />
      <i className="skeleton" style={{ width: "100%", height: 120, borderRadius: 24 }} />

      <span className="sr-only">Loading account…</span>
    </main>
  );
}
