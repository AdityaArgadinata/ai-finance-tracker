export default function TutorialLoading() {
  return (
    <main className="shell sk-stack" aria-busy="true" aria-label="Loading tutorial">
      <div className="sk-row" style={{ paddingTop: 10 }}>
        <div className="sk-title-group">
          <i className="skeleton" style={{ width: 96, height: 13 }} />
          <i className="skeleton" style={{ width: 150, height: 34 }} />
        </div>
        <i className="skeleton" style={{ width: 240, height: 14 }} />
      </div>

      <section className="sk-stack" style={{ gap: 12 }}>
        {Array.from({ length: 5 }).map((_, i) => (
          <i className="skeleton" key={i} style={{ width: "100%", height: 102, borderRadius: 22 }} />
        ))}
      </section>

      <i className="skeleton" style={{ width: "100%", height: 160, borderRadius: 24 }} />

      <span className="sr-only">Loading tutorial…</span>
    </main>
  );
}
