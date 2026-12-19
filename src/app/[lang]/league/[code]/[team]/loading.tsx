/** Shown while a team page that wasn't prerendered is fetched for the first time. */
export default function Loading() {
  return (
    <main className="container" aria-busy="true">
      <div className="page-head" style={{ gap: 16 }}>
        <div className="skeleton" style={{ width: 220, height: 18 }} />
        <div className="identity">
          <div className="skeleton" style={{ width: 72, height: 72, borderRadius: "50%" }} />
          <div className="skeleton" style={{ width: 260, height: 44 }} />
        </div>
      </div>
      <div className="bento">
        <div className="skeleton bento__hero" style={{ minHeight: 200, borderRadius: 20 }} />
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="skeleton" style={{ height: 92, borderRadius: 20 }} />
        ))}
      </div>
    </main>
  );
}
