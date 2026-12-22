export default function WealthLoading() {
  return (
    <main className="shell sk-stack" aria-busy="true" aria-label="Loading wealth">
      <div className="sk-row">
        <div className="sk-title-group">
          <div className="skeleton-line" style={{ width: 120, height: 30 }} />
          <div className="skeleton-line" style={{ width: 260, height: 14 }} />
        </div>
        <div className="sk-pills">
          <div className="skeleton-block sk-pill" style={{ width: 108 }} />
          <div className="skeleton-block sk-pill" style={{ width: 136 }} />
        </div>
      </div>

      <section
        className="sk-debt-summary"
        style={{ paddingBottom: 24, borderBottom: "1px solid #ececef" }}
      >
        {Array.from({ length: 3 }).map((_, index) => (
          <div className="sk-dash-kpi" key={index}>
            <div className="skeleton-line" style={{ width: 110, height: 13 }} />
            <div className="skeleton-line" style={{ width: 185, height: 32 }} />
            <div className="skeleton-line" style={{ width: 150, height: 12 }} />
          </div>
        ))}
      </section>

      <section className="sk-debt-cards">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            className="skeleton-block"
            style={{ width: "100%", maxWidth: 380, aspectRatio: "1.586 / 1", borderRadius: 22 }}
            key={index}
          />
        ))}
      </section>
    </main>
  );
}
