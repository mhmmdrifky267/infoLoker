export default function LoadingJobs() {
  return (
    <main className="jobs-page">
      <div className="shell jobs-page__header">
        <div className="skeleton skeleton--title" />
        <div className="skeleton skeleton--text" />
      </div>
      <div className="shell jobs-layout">
        <aside className="jobs-filter skeleton skeleton--filters" />
        <div className="jobs-results">
          {[1, 2, 3].map((item) => (
            <div className="skeleton skeleton--card" key={item} />
          ))}
        </div>
      </div>
    </main>
  );
}
